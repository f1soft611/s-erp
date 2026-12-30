import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261230/todo-widget/screenshots');
await mkdir(directory, { recursive: true });

const pad = (value) => String(value).padStart(2, '0');
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const row = (scheduleId, scopeCode, title, startTime, endTime, extra = {}) => ({
  scheduleId, scopeCode, title, scheduleDate: today, startTime, endTime, place: null, content: null,
  createdByName: '홍길동', editable: true, shares: [], ...extra,
});
const add = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const todo = (todoId, title, extra = {}) => ({ todoId, parentTodoId: null, listId: null, title, description: null, dueDate: null,
  priority: 4, sortNo: todoId, doneAt: null, labelIds: [], ...extra });
const board = {
  todos: [
    todo(1, '견적서 회신', { dueDate: today, priority: 1, listId: 1, description: '단가표 https://example.com/price 확인 후 회신' }),
    todo(2, '단가 확인', { parentTodoId: 1, listId: 1, doneAt: `${today}T09:00:00` }),
    todo(3, '납기 확인', { parentTodoId: 1, listId: 1 }),
    todo(4, '월말 재고 확인 — 제목이 아주 길면 말줄임으로 보이는지 확인하는 할 일입니다', { dueDate: add(-2), priority: 2, listId: 2 }),
    todo(5, '교육자료 정리'), todo(6, '거래처 방문 준비', { dueDate: add(1), labelIds: [1] }),
    todo(7, '아침 점검', { dueDate: today, doneAt: `${today}T08:00:00` }),
  ],
  lists: [{ listId: 1, name: '영업', color: '#1e88e5' }, { listId: 2, name: '생산', color: '#43a047' }],
  labels: [{ labelId: 1, name: '전화' }],
};
const overview = {
  asOfDate: today, fetchedAt: `${today}T09:00:00+09:00`, canReadApprovals: false, canReadNotices: false, canReadSales: false,
  approvalStatus: 'forbidden', noticeStatus: 'forbidden', approvalPath: null, approval: null, notices: [],
};

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [1280, 768, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 860 } });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'TEST', userId: 'test', accessToken: 'test-token', refreshToken: '',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    })));
    const cors = { 'access-control-allow-origin': 'http://127.0.0.1:4173', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-allow-credentials': 'true' };
    const json = (body) => ({ headers: cors, contentType: 'application/json', body: JSON.stringify({ result: body }) });
    await page.route('**/api/v1/**', (route) => {
      const url = route.request().url();
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (url.includes('/dashboard/overview')) return route.fulfill(json({ item: overview }));
      if (url.includes('/dashboard/widgets')) return route.fulfill(json({ item: { widgets: [] } }));
      if (url.includes('/groupware/schedules')) return route.fulfill(json({ item: { canManageCompany: false, schedules: [] } }));
      if (url.includes('/groupware/todos')) return route.fulfill(json({ item: board }));
      return route.fulfill(json({ item: {}, resultList: [] }));
    });
    await page.route('**/__todo-widget', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root" style="height:100vh;display:flex"></div></body></html>',
    }));
    await page.goto('http://127.0.0.1:4173/__todo-widget');
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material_styles.js');
      // 화면이 불러오는 것과 같은 주소(?v=)를 써야 라우터 컨텍스트가 하나가 된다.
      const source = await (await fetch('/src/pages/groupware/OverviewPage.tsx')).text();
      const { MemoryRouter } = await import(source.match(/"(\/node_modules\/\.vite\/deps\/react-router-dom\.js[^"]*)"/)[1]);
      const { createAppTheme } = await import('/src/theme/theme.ts');
      const { OverviewPage } = await import('/src/pages/groupware/OverviewPage.tsx');
      ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(ThemeProvider, { theme: createAppTheme() },
        React.createElement(MemoryRouter, null, React.createElement(OverviewPage, {
          selectedModule: { id: 'groupware', name: '그룹웨어', icon: null, tree: [], menus: [] },
          currentMenuName: '나의 담당업무', content: { title: '나의 담당업무', description: '', cards: [], items: [] },
        }))));
    });
    const widget = page.getByRole('region', { name: '내 할 일' });
    await widget.getByText('견적서 회신').waitFor();
    await widget.scrollIntoViewIfNeeded();
    const input = widget.getByRole('textbox', { name: '할 일 입력' });
    await input.fill('회신 내일 #영업 @긴급 p1');
    await widget.screenshot({ path: path.join(directory, `01-widget-${width}.png`) });
    assert.equal(await widget.evaluate((node) => node.scrollWidth > node.clientWidth), false, `${width}px 위젯 가로 넘침`);
    await input.fill('');
    await widget.getByRole('button', { name: '전체 보기' }).click();
    const dialog = page.getByRole('dialog', { name: '내 할 일' });
    await dialog.getByTestId('todo-list').waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(directory, `02-dialog-${width}.png`) });
    await dialog.getByTestId('todo-list').getByRole('button', { name: /^견적서 회신/ }).click();
    await dialog.getByRole('region', { name: '할 일 상세' }).waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(directory, `03-detail-${width}.png`) });
    assert.equal(await dialog.evaluate((node) => node.scrollWidth > node.clientWidth), false, `${width}px 창 가로 넘침`);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}

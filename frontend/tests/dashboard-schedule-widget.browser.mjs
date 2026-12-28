import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261228/dashboard-schedule-widget/screenshots');
await mkdir(directory, { recursive: true });

const pad = (value) => String(value).padStart(2, '0');
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const row = (scheduleId, scopeCode, title, startTime, endTime, extra = {}) => ({
  scheduleId, scopeCode, title, scheduleDate: today, startTime, endTime, place: null, content: null,
  createdByName: '홍길동', editable: true, shares: [], ...extra,
});
const schedules = [
  row(1, 'PERSONAL', '주간 업무 정리', '09:00', '10:00'),
  row(2, 'COMPANY', '[6층 회의실] 스마트공장 구축 화상회의 — 제목이 길면 말줄임으로 보입니다', '13:10', '14:10', { editable: false }),
  row(3, 'SHARED', '납품 일정 협의', '16:00', '17:00', { shares: [{ userId: 10, userNm: '이서연', departmentNm: '영업팀' }] }),
];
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
      if (url.includes('/groupware/schedules')) return route.fulfill(json({ item: { canManageCompany: false, schedules } }));
      return route.fulfill(json({ item: {}, resultList: [] }));
    });
    await page.route('**/__schedule-widget', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root" style="height:100vh;display:flex"></div></body></html>',
    }));
    await page.goto('http://127.0.0.1:4173/__schedule-widget');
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
    const widget = page.getByRole('region', { name: '내 일정' });
    await widget.getByText('주간 업무 정리').waitFor();
    await widget.scrollIntoViewIfNeeded();
    await widget.screenshot({ path: path.join(directory, `01-widget-${width}.png`) });
    const size = await widget.evaluate((node) => ({ overflow: node.scrollWidth > node.clientWidth, height: node.clientHeight,
      inner: [...node.children].map((child) => [child.scrollHeight, child.clientHeight]) }));
    assert.equal(size.overflow, false, `${width}px 가로 넘침`);
    console.log(width, JSON.stringify(size));
    await widget.getByRole('button', { name: '일정 등록' }).click();
    const dialog = page.getByRole('dialog', { name: '일정 등록' });
    await dialog.getByRole('button', { name: '공유일정' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(directory, `02-form-${width}.png`) });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}

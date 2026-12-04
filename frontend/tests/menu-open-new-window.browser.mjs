import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const screenshotDirectory = path.resolve(
  scriptDirectory,
  '../../docs/result/20261204/menu-open-new-window/screenshots',
);
await mkdir(screenshotDirectory, { recursive: true });

const BASE = 'http://127.0.0.1:4173';
const authSession = JSON.stringify({
  tenantCode: 'TEST',
  userId: 'test',
  accessToken: 'test-token',
  refreshToken: '',
  expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
});
const stubHtml = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div></body></html>';

const mountTree = async (page) => {
  await page.goto(`${BASE}/__menu-new-window-test`);
  await page.evaluate(async () => {
    const { default: RefreshRuntime } = await import('/@react-refresh');
    RefreshRuntime.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => (type) => type;
    window.__vite_plugin_react_preamble_installed__ = true;
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const { DashboardMenuTree } = await import('/src/pages/dashboard/components/DashboardMenuTree.tsx');
    const root = ReactDOM.createRoot(document.getElementById('root'));
    window.__menuSelected = 0;
    root.render(React.createElement(DashboardMenuTree, {
      selectedModule: {
        id: 'groupware', name: '그룹웨어', icon: null,
        tree: [{
          id: 'notice', menuId: 210, name: '공지사항', path: '/groupware/notice',
          permissions: { read: true, create: false, update: false, delete: false },
        }],
        menus: [],
      },
      expandedItemIds: [], selectedMenuId: '',
      favorites: { folders: [], favorites: [] },
      onFavoritesRefresh: async () => {},
      onMenuSelect: () => { window.__menuSelected += 1; },
    }));
  });
  await page.getByText('공지사항').waitFor();
};

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 700 } });
    await context.addInitScript((session) => localStorage.setItem('s-erp-auth', session), authSession);
    await context.route('**/api/**', (route) => route.fulfill({
      contentType: 'application/json', body: JSON.stringify({ resultCode: '200', result: { item: { folders: [], favorites: [] } } }),
    }));
    await context.route('**/__menu-new-window-test', (route) => route.fulfill({ contentType: 'text/html', body: stubHtml }));
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await mountTree(page);

    const button = page.getByRole('button', { name: '새 창으로 열기: 공지사항' });
    const opacityOf = () => button.evaluate((el) => getComputedStyle(el).opacity);
    assert.equal(await opacityOf(), '0', `${width}px: 평소에는 새 창 버튼이 숨겨져야 합니다`);
    await page.getByText('공지사항').hover();
    assert.equal(await opacityOf(), '1', `${width}px: 호버하면 새 창 버튼이 보여야 합니다`);
    await page.screenshot({ path: path.join(screenshotDirectory, `hover-${width}.png`) });

    const expectNewWindow = async (label, action) => {
      const [popup] = await Promise.all([context.waitForEvent('page'), action()]);
      assert.equal(new URL(popup.url()).pathname, '/groupware/notice', `${width}px ${label}`);
      await popup.close();
    };
    await expectNewWindow('아이콘 버튼', () => button.click());
    await expectNewWindow('Ctrl+클릭', () => page.getByText('공지사항').click({ modifiers: ['Control'] }));
    await expectNewWindow('휠 클릭', () => page.getByText('공지사항').click({ button: 'middle' }));
    await page.getByText('공지사항').click({ button: 'right' });
    await expectNewWindow('우클릭 메뉴', () => page.getByRole('menuitem', { name: '새 창으로 열기' }).click());
    assert.equal(await page.evaluate(() => window.__menuSelected), 0, `${width}px: 새 창 열기는 현재 화면을 바꾸면 안 됩니다`);

    await page.getByText('공지사항').click();
    assert.equal(await page.evaluate(() => window.__menuSelected), 1, `${width}px: 일반 클릭은 기존처럼 이동`);
    await context.close();
  }

  // 창 간 로그아웃 동기화: A 창 로그아웃 → B 창이 로그인 화면으로 이동
  const context = await browser.newContext({ viewport: { width: 1280, height: 700 } });
  await context.addInitScript((session) => {
    if (!sessionStorage.getItem('__seeded') && !localStorage.getItem('s-erp-auth-removed')) {
      localStorage.setItem('s-erp-auth', session);
    }
    sessionStorage.setItem('__seeded', '1');
  }, authSession);
  await context.route('**/api/**', (route) => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ resultCode: '200', result: {} }),
  }));
  const pageA = await context.newPage();
  const pageB = await context.newPage();
  await pageA.goto(`${BASE}/groupware/notice`);
  await pageB.goto(`${BASE}/groupware/notice`);
  await pageB.waitForTimeout(1500);
  assert.notEqual(new URL(pageB.url()).pathname, '/login', 'B 창은 로그인 상태로 시작해야 합니다');
  await pageA.evaluate(() => {
    localStorage.setItem('s-erp-auth-removed', '1');
    localStorage.removeItem('s-erp-auth');
  });
  await pageB.waitForURL('**/login', { timeout: 10000 });
  await pageB.screenshot({ path: path.join(screenshotDirectory, 'logout-sync-1280.png') });
  await context.close();
  console.log('menu-open-new-window browser check passed');
} finally {
  await browser.close();
}

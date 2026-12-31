import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const screenshotDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261231/unified-search-related-docs/screenshots',
);
await mkdir(screenshotDirectory, { recursive: true });

const document = (id, docType, label, title, description) => ({
  id, type: 'DOCUMENT', title, description, path: '/sales/order/status', docTypeLabel: label,
  target: { docType, id },
});
const order = document(10, 'SALES_ORDER', '수주', 'SO-20261201-0001', '2026-12-01 · 테스트 거래처 주식회사 · 긴 비고가 좁은 화면에서도 넘치지 않아야 합니다');
const room = {
  id: 8, type: 'DOCUMENT', title: '검색 협업방', description: '2026-12-10', path: '/groupware/community/workspace',
  docTypeLabel: 'Works 협업방', target: { docType: 'WORKSPACE_ROOM', id: 8 },
};
const related = {
  upstream: [{ depth: 1, item: document(1, 'SALES_QUOTATION', '견적', 'QT-20261120-0001', '2026-11-20 · 테스트 거래처 주식회사') }],
  downstream: [
    { depth: 1, item: document(15, 'SALES_DELIVERY_PLAN', '출하계획', 'DP-20261202-0001', '2026-12-02') },
    { depth: 2, item: document(20, 'SALES_DELIVERY', '출하등록', 'DN-20261203-0001', '2026-12-03 · 테스트 거래처 주식회사') },
    { depth: 3, item: document(30, 'SALES_STATEMENT', '거래명세서', 'ST-20261204-0001', '2026-12-04') },
    { depth: 1, item: document(40, 'PRODUCTION_PACKAGE', '포장계획', 'PK-20261202-0001', '2026-12-02') },
    { depth: 2, item: document(50, 'PRODUCTION_BATCH', '배합계획', 'BT-20261202-0001', '2026-12-02') },
  ],
  truncated: false,
};

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('s-erp-auth', JSON.stringify({
        tenantCode: 'TEST', userId: 'test', accessToken: 'test-token', refreshToken: '',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      }));
    });
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      let result = { resultList: [], item: null, hasNext: false, nextBeforeNotificationId: null };
      if (url.pathname === '/api/v1/search') {
        result = { item: { groups: [{ type: 'DOCUMENT', offset: 0, limit: 5, totalCount: 2, items: [order, room] }] } };
      } else if (url.pathname === '/api/v1/search/related') {
        result = { item: related };
      } else if (url.pathname === '/api/v1/menus/my') {
        result = {
          user: { userId: 'test', name: '테스트', roles: [] },
          menus: [{
            menuId: 1, name: '영업관리', path: '/sales', icon: 'Apps', children: [
              { menuId: 2, name: '수주현황', path: '/sales/order/status', children: [], permissions: { read: true } },
            ],
          }],
        };
      } else if (url.pathname.includes('favorites')) {
        result = { item: { folders: [], favorites: [] } };
      } else if (url.pathname.endsWith('/summary')) {
        result = { unreadCount: 0 };
      }
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ resultCode: '200', resultMessage: 'OK', result }),
      });
    });

    await page.goto('http://127.0.0.1:4173/search?keyword=SO-2026&type=ALL&page=1');
    const toggle = page.getByRole('button', { name: 'SO-20261201-0001 연관 문서', exact: true });
    await toggle.click();
    await page.getByText('하위 문서', { exact: true }).waitFor();
    await page.getByText('상위 문서', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /연관 문서$/ }).count(), 1);
    assert.equal(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= innerWidth), true);
    const results = page.getByRole('region', { name: '통합검색', exact: true });
    assert.equal(await results.evaluate((element) => element.scrollWidth <= element.clientWidth), true);
    await page.screenshot({ path: path.join(screenshotDirectory, `related-documents-${width}px.png`), fullPage: true });

    // 뒤로 가기: 펼친 연관 문서와 스크롤 위치가 그대로여야 한다. 화면을 낮춰 스크롤이 생기게 한다.
    await page.setViewportSize({ width, height: 500 });
    const target = page.getByRole('button', { name: /BT-20261202-0001/ });
    await target.scrollIntoViewIfNeeded();
    const scrollPosition = () => page.evaluate(() => ({
      section: globalThis.document.querySelector('[aria-label="통합검색"]').scrollTop,
      window: scrollY,
    }));
    const before = await scrollPosition();
    assert.ok(before.section + before.window > 0);
    await target.click();
    await page.waitForURL('**/pr/order/status**');
    await page.goBack();
    await page.getByRole('button', { name: /BT-20261202-0001/ }).waitFor();
    await page.waitForTimeout(500);
    assert.deepEqual(await scrollPosition(), before);

    await page.getByRole('button', { name: /DN-20261203-0001/ }).click();
    await page.waitForURL('**/sales/delivery/delivery-status');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('Unified search related document checks passed at 375px, 768px and 1280px.');

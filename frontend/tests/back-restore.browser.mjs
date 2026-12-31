import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const screenshotDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261231/back-navigation-restore/screenshots',
);
await mkdir(screenshotDirectory, { recursive: true });

const notification = (id) => ({
  notificationId: id, eventType: 'APPROVAL_WORKFLOW', sourceType: 'APPROVAL_STATUS_EVENT', sourceId: id, targetId: id,
  title: `알림 ${id}`, summary: '결재 요청', createdAt: '2026-12-30T09:30:00', readAt: '2026-12-30T09:32:00',
});

const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 600 } });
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
      if (url.pathname === '/api/v1/groupware/notifications') {
        const before = url.searchParams.get('beforeNotificationId');
        const first = before ? Number(before) - 1 : 40;
        result = {
          resultList: Array.from({ length: 20 }, (_, index) => notification(first - index)),
          hasNext: !before, nextBeforeNotificationId: before ? null : 21,
        };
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

    await page.goto('http://127.0.0.1:4173/groupware/notifications');
    await page.getByRole('button', { name: '더 보기', exact: true }).click();
    const target = page.getByRole('button', { name: /알림 5(?!\d)/ }).first();
    await page.getByRole('button', { name: '더 보기', exact: true }).waitFor({ state: 'detached' });
    await target.scrollIntoViewIfNeeded();
    const position = async () => Math.round((await target.boundingBox()).y);
    const before = await position();
    await target.click();
    await page.waitForURL((url) => !url.pathname.endsWith('/groupware/notifications'));
    await page.goBack();
    await target.waitFor();
    await page.waitForTimeout(700);
    assert.ok(Math.abs(await position() - before) <= 2, `scroll ${before} -> ${await position()}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: path.join(screenshotDirectory, `inbox-back-${width}px.png`) });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('Back navigation restore checks passed at 375px, 768px and 1280px.');

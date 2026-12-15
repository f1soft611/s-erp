import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const output = path.resolve(import.meta.dirname, '../../docs/result/20261215/groupware-notification-my-activity/screenshots');
await mkdir(output, { recursive: true });

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const json = (route, body) => (route.request().method() === 'OPTIONS'
  ? route.fulfill({ status: 204, headers: cors })
  : route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ resultCode: '200', result: body }) }));
const activity = (id, patch = {}) => ({
  kind: 'CHANGE', sourceId: id, actionCd: 'UPDATE', moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeLabel: '수주',
  docId: 31, docNo: 'SO-20261215-0001', excerpt: null, occurredAt: '2026-12-15T01:00:00.000+00:00', canOpen: true, ...patch,
});

const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined });
try {
  for (const width of [375, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR' });
    await context.addInitScript(() => {
      window.localStorage.setItem('s-erp-auth', JSON.stringify({ accessToken: 'test', refreshToken: 'test', expiresAt: '2099-01-01T00:00:00Z', refreshExpiresAt: '2099-01-01T00:00:00Z' }));
    });
    const page = await context.newPage();
    const errors = []; const consoleMsgs = []; page.on('console', (m) => consoleMsgs.push(m.text().slice(0, 200))); page.on('requestfailed', (r) => consoleMsgs.unshift('FAILED ' + r.url() + ' ' + r.failure()?.errorText)); page.on('response', (r) => r.url().includes('/api/') && consoleMsgs.unshift('RESP ' + r.status() + ' ' + r.url()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route(/\/api\/v1\/groupware\/notifications\/summary/, (route) => json(route, { unreadCount: 1 }));
    await page.route(/\/api\/v1\/groupware\/notifications\?/, (route) => json(route, {
      resultList: [{ notificationId: 1, eventType: 'APPROVAL_WORKFLOW', sourceType: 'APPROVAL_STATUS_EVENT', sourceId: 5, targetId: 9,
        title: '결재 요청', summary: '기안 요청', createdAt: '2026-12-15T10:00:00', readAt: null }],
      hasNext: false, nextBeforeNotificationId: null,
    }));
    await page.route(/\/api\/v1\/groupware\/my-activities/, (route) => json(route, {
      resultList: [
        activity(1),
        activity(2, { kind: 'COMMENT', actionCd: 'CREATE', docType: 'NOTICE', docTypeLabel: '공지사항', docNo: null, moduleCd: 'GROUPWARE', excerpt: '긴 댓글 내용 '.repeat(8).trim() }),
        activity(3, { kind: 'CHANGE', actionCd: 'DELETE', canOpen: false }),
        activity(4, { kind: 'APPROVAL', actionCd: 'APPROVED', docType: 'APPROVAL_DOCUMENT', docTypeLabel: '전자결재 문서', moduleCd: 'GROUPWARE' }),
        activity(5, { kind: 'REACTION', actionCd: 'LIKE', docType: 'WORKSPACE_POST', docTypeLabel: '협업공간 글', moduleCd: 'GROUPWARE' }),
      ],
      hasNext: true, nextBefore: '2026-12-15T01:00:00.000001|1|1',
    }));
    await page.route(/\/api\/v1\/common\/reactions\/bookmarks/, (route) => json(route, {
      resultList: [
        { reactionId: 3, targetType: 'NOTICE', targetId: 3, title: '매우 긴 공지사항 제목입니다 '.repeat(5), available: true, createdAt: '2026-12-15T01:00:00.000+00:00' },
        { reactionId: 2, targetType: 'DOCUMENT', targetId: 5, title: null, available: false, createdAt: '2026-12-14T01:00:00.000+00:00' },
      ],
      hasNext: false, nextBeforeReactionId: null,
    }));
    await page.route('**/__inbox-tabs-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
    }));
    await page.goto(`${baseUrl}/__inbox-tabs-test`);
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js?v=5aaf9158')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js?v=5aaf9158')).default;
      const { MemoryRouter } = await import('/node_modules/.vite/deps/react-router-dom.js?v=5aaf9158');
      const { ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material_styles.js?v=5aaf9158');
      const { createAppTheme } = await import('/src/theme/theme.ts');
      const { NotificationProvider } = await import('/src/shared/context/NotificationContext.tsx');
      const { NotificationInboxPage } = await import('/src/pages/groupware/notifications/NotificationInboxPage.tsx');
      ReactDOM.createRoot(document.getElementById('root')).render(
        React.createElement(ThemeProvider, { theme: createAppTheme('light') },
          React.createElement(NotificationProvider, null,
            React.createElement(MemoryRouter, null, React.createElement(NotificationInboxPage)))),
      );
    });

    const overflow = () => page.evaluate(() => ({ viewport: window.innerWidth, doc: document.documentElement.scrollWidth }));
    await page.getByText('결재 요청').first().waitFor({ timeout: 8000 }).catch(async (e) => { console.log('NET:', JSON.stringify(consoleMsgs.filter((m) => /^(RESP|FAILED)/.test(m)))); throw e; });
    assert.deepEqual(await page.getByRole('tab').allTextContents(), ['알림', '내 활동', '북마크']);
    let m = await overflow();
    assert.ok(m.doc <= m.viewport + 1, `alerts overflow ${JSON.stringify(m)}`);
    await page.screenshot({ path: path.join(output, `inbox-alerts-${width}px.png`), fullPage: true, animations: 'disabled' });

    await page.getByRole('tab', { name: '내 활동' }).click();
    await page.getByText('수주을(를) 수정했습니다.').first().waitFor();
    // 서버가 UTC(01:00Z)로 보낸 값이 한국 시간 10:00으로 보여야 한다.
    const body = await page.locator('body').innerText();
    assert.ok(/오전 10:00/.test(body), `time should be shown as KST 10:00: ${body.slice(0, 400)}`);
    assert.ok(!/오전 01:00/.test(body), 'UTC time must not be shown as-is');
    assert.ok(await page.getByText('이동할 수 없는 기록입니다.').first().isVisible());
    await page.getByRole('button', { name: '더 보기' }).waitFor();
    m = await overflow();
    assert.ok(m.doc <= m.viewport + 1, `activity overflow ${JSON.stringify(m)}`);
    await page.screenshot({ path: path.join(output, `inbox-my-activity-${width}px.png`), fullPage: true, animations: 'disabled' });

    await page.getByRole('tab', { name: '북마크' }).click();
    await page.getByText('접근할 수 없거나 삭제된 문서입니다.').first().waitFor();
    assert.ok(await page.getByRole('button', { name: /^북마크 해제/ }).first().isVisible());
    m = await overflow();
    assert.ok(m.doc <= m.viewport + 1, `bookmarks overflow ${JSON.stringify(m)}`);
    await page.screenshot({ path: path.join(output, `inbox-bookmarks-${width}px.png`), fullPage: true, animations: 'disabled' });

    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('inbox tabs browser check passed (375/768/1280)');
} finally {
  await browser.close();
}

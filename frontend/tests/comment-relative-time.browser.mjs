import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

for (const width of [375, 768, 1280]) {
  test(`comment thread shows relative time at ${width}px`, async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 520 } });
    page.setDefaultTimeout(15000);
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    try {
      await page.route('**/__comment-relative-time-test', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>',
        }),
      );
      await page.goto('http://127.0.0.1:4173/__comment-relative-time-test');
      await page.evaluate(async () => {
        const { default: RefreshRuntime } = await import('/@react-refresh');
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
        const React = (await import('/node_modules/.vite/deps/react.js')).default;
        const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
        const { CommentThread } = await import('/src/shared/components/feed/CommentThread.tsx');
        const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
        const item = (id, author, minutes, extra = {}) => ({
          id, author, time: '원래 문자열', createdAt: ago(minutes), content: extra.isSystemEvent ? '출하일자가 변경되었습니다.' : `<p>${minutes}분 지난 댓글</p>`, ...extra,
        });
        ReactDOM.createRoot(document.getElementById('root')).render(
          React.createElement(CommentThread, {
            comments: [
              item(1, '홍길동', 0),
              item(2, '김영업', 5),
              item(3, '시스템 처리자', 120, {
                isSystemEvent: true,
                systemEventBadge: { label: '수정', color: 'warning', variant: 'filled' },
              }),
              item(4, '이서연', 60 * 24 * 2),
              item(5, '박서준', 60 * 24 * 30),
            ],
          }),
        );
      });

      for (const label of ['방금 전', '5분 전', '2시간 전', '2일 전']) {
        await page.getByText(label, { exact: true }).waitFor();
      }
      const times = page.locator('time');
      assert.equal(await times.count(), 5);
      assert.match(await times.nth(1).getAttribute('title'), /^\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}$/);
      assert.match(await times.nth(4).innerText(), /^\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}$/);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true,
      );
      const screenshotDir = process.env.COMMENT_TIME_SCREENSHOT_DIR;
      if (screenshotDir) {
        await mkdir(screenshotDir, { recursive: true });
        await page.screenshot({ path: path.join(screenshotDir, `comments-${width}.png`) });
      }
      assert.deepEqual(pageErrors, []);
    } finally {
      await browser.close();
    }
  });
}

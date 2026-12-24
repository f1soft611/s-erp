import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

for (const width of [375, 768, 1280]) {
  test(`comment composer removes a selected file at ${width}px`, async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 420 } });
    page.setDefaultTimeout(8000);
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    try {
      await page.route('**/__comment-attachment-test', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>',
        }),
      );
      await page.goto('http://127.0.0.1:4173/__comment-attachment-test');
      await page.evaluate(async () => {
        const { default: RefreshRuntime } = await import('/@react-refresh');
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
        const React = (await import('/node_modules/.vite/deps/react.js')).default;
        const ReactDOM = (
          await import('/node_modules/.vite/deps/react-dom_client.js')
        ).default;
        const { CommentThread } = await import(
          '/src/shared/components/feed/CommentThread.tsx'
        );
        window.submittedFiles = null;
        ReactDOM.createRoot(document.getElementById('root')).render(
          React.createElement(CommentThread, {
            onSubmitComment: (_content, files) => {
              window.submittedFiles = files.map((file) => file.name);
            },
          }),
        );
      });

      const editor = page.getByRole('textbox', { name: '댓글 입력' });
      await editor.waitFor();
      await page.getByLabel('댓글 첨부파일 선택', { exact: true }).setInputFiles(
        ['keep.pdf', `잘못-선택한-${'긴파일명-'.repeat(12)}.xlsx`].map((name) => ({
          name,
          mimeType: 'application/octet-stream',
          buffer: Buffer.from('test'),
        })),
      );

      const removeWrong = page.getByRole('button', { name: /^잘못-선택한-.*선택 삭제$/ });
      const box = await removeWrong.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width, '삭제 버튼이 화면 안에 있어야 한다');
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true,
      );
      const screenshotDir = process.env.COMMENT_ATTACHMENT_SCREENSHOT_DIR;
      if (screenshotDir) {
        await mkdir(screenshotDir, { recursive: true });
        await page.screenshot({ path: path.join(screenshotDir, `selected-${width}.png`) });
      }

      await removeWrong.click();
      assert.equal(await removeWrong.count(), 0);
      if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, `removed-${width}.png`) });
      }

      await editor.click();
      await page.keyboard.type('첨부 확인');
      await page.getByRole('button', { name: '등록', exact: true }).click();
      assert.deepEqual(await page.evaluate(() => window.submittedFiles), ['keep.pdf']);
      assert.deepEqual(pageErrors, []);
    } finally {
      await browser.close();
    }
  });
}

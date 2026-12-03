import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const output = path.resolve(import.meta.dirname, '../../docs/result/20261203/sales-document-history/screenshots');
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
await mkdir(output, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined,
});

try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__sales-history-layout-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
    }));
    await page.goto(`${baseUrl}/__sales-history-layout-test`);
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { CommonDialog } = await import('/src/shared/components/CommonDialog.tsx');
      const { ChangeDiffView } = await import('/src/shared/components/change-history/ChangeDiffView.tsx');
      ReactDOM.createRoot(document.getElementById('root')).render(
        React.createElement(CommonDialog, {
          open: true,
          onClose: () => {},
          title: '변경 이력',
          description: '계획번호: DP-TEST',
          size: 'lg',
          fullScreenOnMobile: true,
        }, React.createElement(ChangeDiffView, {
          docType: 'SALES_DELIVERY_PLAN',
          before: {
            createdByProfileImage: 'before-image',
            details: [{ lineNo: 1 }, { lineNo: 2, remainingQty: 60 }],
          },
          after: {
            createdByProfileImage: 'after-image',
            details: [{ lineNo: 1 }, { lineNo: 2, remainingQty: 50 }],
          },
        })),
      );
    });

    const table = page.getByRole('table', { name: '변경 내용 비교' });
    await table.waitFor();
    assert.equal(await page.getByText('출하계획 품목 2행 · 출하잔량').count(), 1);
    assert.equal(await page.getByText('createdByProfileImage').count(), 0);
    const metrics = await page.evaluate(() => {
      const tableElement = document.querySelector('[aria-label="변경 내용 비교"]');
      const container = tableElement.closest('.MuiTableContainer-root');
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        tableWidth: tableElement.getBoundingClientRect().width,
        labelColumnWidth: tableElement.querySelector('thead th:nth-child(2)').getBoundingClientRect().width,
        containerWidth: container.clientWidth,
        containerScrollWidth: container.scrollWidth,
      };
    });
    assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, JSON.stringify(metrics));
    assert.ok(metrics.tableWidth >= 680, JSON.stringify(metrics));
    assert.ok(metrics.labelColumnWidth >= 150, JSON.stringify(metrics));
    if (width < 680) assert.ok(metrics.containerScrollWidth > metrics.containerWidth, JSON.stringify(metrics));
    await page.screenshot({
      path: path.join(output, `history-diff-${width}px.png`),
      fullPage: true,
      animations: 'disabled',
    });
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px: Korean labels, hidden profile image, readable table columns`);
    await page.close();
  }
} finally {
  await browser.close();
}

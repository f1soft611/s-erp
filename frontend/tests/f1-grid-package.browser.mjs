import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

for (const width of [375, 768, 1280]) {
  test(`installed grid runs its query worker at ${width}px`, async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 720 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.route('**/__f1-grid-package-test', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{margin:0;width:100%}*{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
        }),
      );
      await page.goto('http://127.0.0.1:4173/__f1-grid-package-test');
      await page.evaluate(async () => {
        const { default: RefreshRuntime } = await import('/@react-refresh');
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
        const React = (await import('/node_modules/.vite/deps/react.js')).default;
        const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
        const { F1Grid } = await import('/packages/f1-grid/dist/index.js');
        const NativeWorker = window.Worker;
        window.workerMessages = [];
        window.Worker = class extends NativeWorker {
          constructor(...args) {
            super(...args);
            this.addEventListener('message', (event) => window.workerMessages.push(event.data));
          }
        };
        const rows = Array.from({ length: 100 }, (_, index) => ({
          id: index,
          name: `Name-${String(99 - index).padStart(3, '0')}`,
        }));
        ReactDOM.createRoot(document.getElementById('root')).render(
          React.createElement(F1Grid, {
            rows,
            columns: [{ field: 'name', headerName: 'Name', width: 180 }],
            rowKey: 'id',
            showCheckbox: false,
            queryWorkerThreshold: 1,
            height: 480,
          }),
        );
      });

      await page.getByRole('button', { name: 'Name 컬럼 메뉴' }).click();
      await page.getByRole('menuitem', { name: '오름차순 정렬' }).click();
      await page.waitForFunction(() => window.workerMessages.length > 0);
      assert.equal(await page.getByRole('gridcell').first().textContent(), 'Name-000');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      assert.deepEqual(errors, []);

      if (process.env.F1_GRID_SCREENSHOT_DIR) {
        await mkdir(process.env.F1_GRID_SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({
          path: path.join(process.env.F1_GRID_SCREENSHOT_DIR, `package-worker-${width}.png`),
          fullPage: true,
        });
      }
    } finally {
      await browser.close();
    }
  });
}

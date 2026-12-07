import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const output = path.resolve(import.meta.dirname, '../../docs/result/20261207/change-history-long-values/screenshots');
const longText = '작업표준서 공정절차 변경 내용이 매우 길어 두 줄을 초과하는 경우 말줄임표로 표시되고 마우스 호버 시 전체 내용을 확인할 수 있어야 합니다. '.repeat(3);
const imageData = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="blue"/></svg>').toString('base64')}`;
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
    await page.route('**/__change-history-long-values-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
    }));
    await page.goto(`${baseUrl}/__change-history-long-values-test`);
    await page.evaluate(async ({ longText, imageData }) => {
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
          description: '작업표준서번호: WS-TEST',
          size: 'lg',
          fullScreenOnMobile: true,
        }, React.createElement(ChangeDiffView, {
          docType: 'WORK_STANDARD',
          before: {
            remark: longText,
            processImage: imageData,
          },
          after: { remark: '단축 변경 내용', processImage: null },
        })),
      );
    }, { longText, imageData });

    const table = page.getByRole('table', { name: '변경 내용 비교' });
    await table.waitFor();
    const longTextNode = page.getByText(/작업표준서 공정절차 변경 내용이 매우 길어/).first();
    await longTextNode.waitFor();
    const textStyle = await longTextNode.evaluate((element) => {
      const style = getComputedStyle(element);
      return { lineClamp: style.webkitLineClamp, overflow: style.overflow, tabIndex: element.tabIndex };
    });
    assert.deepEqual(textStyle, { lineClamp: '2', overflow: 'hidden', tabIndex: 0 });
    for (let i = 0; i < 20 && !(await longTextNode.evaluate((element) => element === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    assert.ok(await longTextNode.evaluate((element) => element === document.activeElement), 'long text must be keyboard reachable');
    const tooltip = page.getByRole('tooltip');
    await tooltip.waitFor();
    assert.equal(await tooltip.textContent(), longText);
    await page.keyboard.press('Escape');
    await longTextNode.hover();
    await tooltip.waitFor();
    assert.equal(await tooltip.textContent(), longText);
    const image = page.getByRole('img', { name: '변경 전 이미지 미리보기' });
    await image.waitFor();
    await image.evaluate((element) => element.decode());
    const imageMetrics = await image.evaluate((element) => ({
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      complete: element.complete,
    }));
    assert.equal(imageMetrics.complete, true, JSON.stringify(imageMetrics));
    assert.equal(imageMetrics.naturalWidth, 320, JSON.stringify(imageMetrics));
    assert.equal(imageMetrics.naturalHeight, 240, JSON.stringify(imageMetrics));
    assert.ok(imageMetrics.width > 0 && imageMetrics.width <= 160, JSON.stringify(imageMetrics));
    assert.ok(imageMetrics.height > 0 && imageMetrics.height <= 120, JSON.stringify(imageMetrics));
    const metrics = await page.evaluate(() => {
      const tableElement = document.querySelector('[aria-label="변경 내용 비교"]');
      const container = tableElement?.closest('.MuiTableContainer-root');
      const tableRect = tableElement?.getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        tableWidth: tableRect?.width ?? 0,
        containerWidth: container?.clientWidth ?? 0,
        containerScrollWidth: container?.scrollWidth ?? 0,
      };
    });
    assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, JSON.stringify(metrics));
    assert.ok(metrics.tableWidth >= 680, JSON.stringify(metrics));
    if (width < 680) assert.ok(metrics.containerScrollWidth > metrics.containerWidth, JSON.stringify(metrics));
    await page.screenshot({
      path: path.join(output, `change-history-long-values-${width}px.png`),
      fullPage: true,
      animations: 'disabled',
    });
    assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`);
    console.log(`PASS ${width}px: 2-line tooltip and image preview verified`);
    await page.close();
  }
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { deliveryPlanItem, installSalesDeliveryBrowserMocks } from './fixtures/sales-delivery.browser-fixtures.mjs';

const screenshotDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  process.env.SALES_DELIVERY_PLAN_EDIT_DIRTY_SCREENSHOT_DIRECTORY
    || '../../docs/result/20261203/shipment-edit-dirty-save/screenshots',
);
const baseUrl = process.env.SALES_DELIVERY_PLAN_EDIT_DIRTY_BASE_URL || 'http://127.0.0.1:4173';
await mkdir(screenshotDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
const pageErrors = [];

try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(15000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.route('**/__sales-plan-edit-dirty-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
    }));
    await installSalesDeliveryBrowserMocks(page);
    await page.route('**/api/v1/system/policies/grid-decimals', (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ resultCode: 200, result: { item: { SALES: {
        number: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
        decimal: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
        currency: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
      } } } }),
    }));
    await page.goto(`${baseUrl}/__sales-plan-edit-dirty-test`);
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { NotificationProvider } = await import('/src/shared/context/NotificationContext.tsx');
      const { GridDecimalModuleProvider } = await import('/src/shared/components/f1-grid/core/GridDecimalPolicy.tsx');
      const { SalesDeliveryPlanStatusPage } = await import('/src/pages/sales/shipment/deliveryplan/status/SalesDeliveryPlanStatusPage.tsx');
      const routerUrl = performance.getEntriesByType('resource').map((entry) => entry.name)
        .find((url) => url.includes('/node_modules/.vite/deps/react-router-dom.js?v='));
      if (!routerUrl) throw new Error('Vite React Router module not found');
      const { createMemoryRouter, RouterProvider } = await import(routerUrl);
      const props = {
        selectedModule: { id: 'sales', tree: [] },
        currentMenuName: '출하계획', content: { title: '출하계획', description: '', cards: [], items: [] },
        breadcrumbItems: ['영업관리', '출하계획'],
        selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: false },
      };
      const router = createMemoryRouter([{ path: '/', element: React.createElement(SalesDeliveryPlanStatusPage, props) }]);
      window.__salesPlanEditDirtyRoot?.unmount();
      window.__salesPlanEditDirtyRoot = ReactDOM.createRoot(document.getElementById('root'));
      window.__salesPlanEditDirtyRoot.render(React.createElement(NotificationProvider, null,
        React.createElement(GridDecimalModuleProvider, { moduleCode: 'SALES' },
          React.createElement(RouterProvider, { router }))));
    });

    await page.getByRole('button', { name: `${deliveryPlanItem.planNo} 상세 보기` }).dispatchEvent('click');
    await page.getByRole('group', { name: '출하계획 정보' }).waitFor();
    await page.getByRole('button', { name: '출하계획 더보기' }).click();
    await page.getByRole('menuitem', { name: '수정', exact: true }).click();
    await page.getByRole('menu').waitFor({ state: 'hidden' });
    const dialog = page.getByRole('dialog', { name: '출하계획 수정', exact: true });
    const save = dialog.getByRole('button', { name: '저장', exact: true });
    await assertDisabled(save, 'Save must start disabled without changes.');
    await dialog.getByRole('grid', { name: '출하계획 상세 목록' }).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      `Unexpected page-level horizontal overflow at ${width}px.`,
    );
    await dialog.screenshot({
      path: path.join(screenshotDirectory, `plan-edit-unchanged-${width}px.png`),
    });
    assert.equal(await save.isDisabled(), true);
    await page.close();
    console.log(`Plan edit dirty-state browser check passed at ${width}px.`);
  }
  assert.deepEqual(pageErrors, [], 'Browser rendering should not produce uncaught page errors.');
} finally {
  await browser.close();
}

async function assertDisabled(locator, message) {
  assert.equal(await locator.isDisabled(), true, message);
}

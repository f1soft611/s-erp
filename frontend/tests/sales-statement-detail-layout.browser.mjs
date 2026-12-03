import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const output = path.resolve(import.meta.dirname, '../../docs/result/20261203/statement-detail-parity/screenshots');
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined,
});

await mkdir(output, { recursive: true });

try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/api/v1/system/policies/grid-decimals*', (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ item: { SALES: {
        number: { places: 0, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
        decimal: { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
        currency: { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
      } } }),
    }));
    await page.route('**/src/shared/components/feed/OwnerCommentsSection.tsx*', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: `import React from '/node_modules/.vite/deps/react.js';
        const { useEffect } = React;
        export function OwnerCommentsSection({ ownerId, onSettled }) {
          useEffect(() => { onSettled?.(ownerId); }, [ownerId, onSettled]);
          return React.createElement('div', { 'data-testid': 'owner-comments' });
        }`,
    }));
    await page.route('**/__sales-statement-detail-layout-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div></body></html>',
    }));
    await page.goto(`${baseUrl}/__sales-statement-detail-layout-test`);
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const { default: ReactDOM } = await import('/node_modules/.vite/deps/react-dom_client.js');
      const { GridDecimalModuleProvider } = await import('/src/shared/components/f1-grid/core/GridDecimalPolicy.tsx');
      const { StatementDetailPanel } = await import('/src/pages/sales/shipment/statement/status/components/StatementDetailPanel.tsx');
      const item = {
        salesStatementId: 3, salesDeliveryId: 1, customerId: 5, customerCode: 'C5',
        customerName: '거래처 상세 글자 크기 확인용', statementNo: 'TS-1',
        statementDt: '2026-11-09', deliveryNo: 'SD-1', deliveryDt: '2026-11-09',
        deliveryType: 'DIRECT', orderNo: null, supplierName: '공급자', totalAmt: 220,
        supplierBusinessNo: '123-45-67890', supplierPresidentName: '홍길동',
        supplierBusinessType: '제조업', supplierBusinessCategory: '전자부품',
        supplierPostCode: '12345', supplierAddress: '서울시', supplierTelephoneNo: '02-111-2222',
        supplierFacsimileNo: '02-111-3333', customerPostCode: '54321',
        customerBusinessNo: '111-22-33333', customerPresidentName: '김거래처',
        customerBusinessType: '도소매', customerBusinessCategory: '부품',
        customerAddress: '부산시', customerTelephoneNo: '051-111-2222',
        customerFacsimileNo: '051-111-3333', customerEmailAddress: null, remark: '',
        createdBy: 'user01', createdByName: '작성자', createdAt: '2026-12-03 10:00',
        details: [{
          salesStatementDetailId: 30, salesDeliveryDetailId: 2, sourceDeliveryNo: 'SD-1',
          sourceDeliveryDt: '2026-11-09', lineNo: 1, materialCode: 'M-1',
          materialName: '품목 이름이 길어도 상세 표에서 잘리는지 확인합니다',
          materialSpec: '규격', unit: 'EA', deliveryQty: 2, unitPrice: 100,
          supplyAmt: 200, vatAmt: 20, totalAmt: 220,
        }],
      };
      const panel = React.createElement(StatementDetailPanel, {
        item, loading: false, loadError: null, onRetry: () => {}, canEdit: false,
        onClose: () => {}, onView: () => {}, onEdit: () => {}, onPrint: () => {},
      });
      ReactDOM.createRoot(document.getElementById('root')).render(
        React.createElement(GridDecimalModuleProvider, { moduleCode: 'SALES' }, panel),
      );
    });

    const table = page.getByRole('table', { name: '거래명세서 품목 목록' });
    await table.waitFor();
    await page.getByTestId('owner-comments').waitFor({ state: 'attached' });
    const metrics = await page.evaluate(() => {
      const panel = document.querySelector('[aria-label="거래명세서 상세"]');
      const tableElement = document.querySelector('[aria-label="거래명세서 품목 목록"]');
      const container = tableElement.closest('.MuiTableContainer-root');
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        panelWidth: panel.getBoundingClientRect().width,
        tableWidth: tableElement.getBoundingClientRect().width,
        containerWidth: container.clientWidth,
        containerScrollWidth: container.scrollWidth,
        customerFontSize: getComputedStyle(panel.querySelector('[aria-label="거래명세서 요약"] .MuiTypography-h6')).fontSize,
        materialNameFontSize: getComputedStyle(tableElement.querySelector('.MuiTypography-body2')).fontSize,
      };
    });
    assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, JSON.stringify(metrics));
    assert.ok(metrics.panelWidth > 0, JSON.stringify(metrics));
    assert.ok(metrics.materialNameFontSize, JSON.stringify(metrics));
    if (width < 560) assert.ok(metrics.containerScrollWidth > metrics.containerWidth, JSON.stringify(metrics));
    await page.screenshot({
      path: path.join(output, `statement-detail-${width}px.png`),
      fullPage: true,
      animations: 'disabled',
    });
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px: detail typography, statement item table, internal overflow`);
    await page.close();
  }
} finally {
  await browser.close();
}

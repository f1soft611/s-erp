import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261201/statement-preview-margin/screenshots');
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

try {
  await page.goto('http://127.0.0.1:4173');
  await page.evaluate(async () => {
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const { StatementPrint } = await import('/src/pages/sales/shipment/statement/components/StatementPrint.tsx');
    const item = {
      salesStatementId: 1, salesDeliveryId: 1, statementNo: 'TS-TEST-1', statementDt: '2026-12-01',
      deliveryNo: 'SD-TEST-1', deliveryDt: '2026-12-01', deliveryType: 'DIRECT', orderNo: null,
      supplierName: '검증 공급자', customerName: '검증 거래처', totalAmt: 110,
      details: [{
        salesStatementDetailId: 1, lineNo: 1, materialCode: 'TEST', materialName: '검증 품목',
        materialSpec: '규격', unit: 'EA', deliveryQty: 1, unitPrice: 100, supplyAmt: 100, vatAmt: 10, totalAmt: 110,
      }],
    };
    const root = document.createElement('div');
    document.body.appendChild(root);
    ReactDOM.createRoot(root).render(React.createElement(StatementPrint, { item, onClose: () => {} }));
  });
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const preview = page.getByRole('dialog', { name: '거래명세표 미리보기' });
    await preview.waitFor();
    const margins = await preview.locator('.statement-print-page').first().evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
    });
    assert.ok(margins[0] > 0 && margins.every((margin) => Math.abs(margin - margins[0]) < 0.01),
      `Preview page padding must be equal on all sides at ${width}px: ${margins.join(', ')}.`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.screenshot({ path: path.join(screenshotDir, `statement-preview-${width}.png`) });
  }
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.body.classList.add('statement-printing'));
  const host = page.locator('body > .statement-print-host');
  assert.equal(await host.evaluate((element) => getComputedStyle(element).display), 'block');
  const printPadding = await host.locator('.statement-print-page').first().evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
  });
  assert.ok(printPadding[0] > 0 && printPadding[1] === 0 && printPadding[3] === 0);
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, 1);
  console.log('Statement preview padding and print isolation passed at 375, 768, and 1280px.');
} finally {
  await browser.close();
}

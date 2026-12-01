import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261201/shared-statement-preview-margin/screenshots');
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const details = Array.from({ length: 13 }, (_, index) => ({
  salesStatementDetailId: index + 1, lineNo: index + 1, materialCode: 'TEST', materialName: '검증 품목',
  materialSpec: '규격', unit: 'EA', deliveryQty: 1, unitPrice: 100, supplyAmt: 100, vatAmt: 10, totalAmt: 110,
}));
const item = {
  salesStatementId: 1, salesDeliveryId: 1, statementNo: 'TS-TEST-1', statementDt: '2026-12-01',
  deliveryNo: 'SD-TEST-1', deliveryDt: '2026-12-01', deliveryType: 'DIRECT', orderNo: null,
  supplierName: '검증 공급자', customerName: '검증 거래처', totalAmt: 1430, details,
};
const rule = { places: 0, rounding: 'HALF_UP', trailingZeros: 'AUTO' };
const rules = { quantityRule: rule, priceRule: rule, amountRule: rule, supplyRule: rule, vatRule: rule };

try {
  await page.route('**/api/public/shares/synthetic-share**', async (route) => {
    const result = route.request().method() === 'POST'
      ? { payload: { item, rules } }
      : { available: true, docType: 'SALES_STATEMENT', docTitle: '검증 거래명세서' };
    await route.fulfill({ json: { result } });
  });
  await page.goto('http://127.0.0.1:4173/share/synthetic-share');
  await page.getByLabel('접근 코드').fill('TEST2345');
  await page.getByRole('button', { name: '확인' }).click();
  const pages = page.locator('.statement-print-preview .statement-print-page');
  await pages.first().waitFor();
  assert.equal(await pages.count(), 2);

  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const sheet of await pages.all()) {
      const padding = await sheet.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
      });
      assert.ok(padding[0] > 0 && padding.every((value) => Math.abs(value - padding[0]) < 0.01),
        `Shared preview padding must be equal on all sides at ${width}px: ${padding.join(', ')}.`);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    if (width === 375) {
      assert.equal(await pages.first().evaluate((element) => {
        const scrollContainer = element.closest('.statement-print-preview').parentElement;
        return scrollContainer.scrollWidth > scrollContainer.clientWidth;
      }), true);
    }
    await page.mouse.move(width / 2, 450);
    await page.mouse.wheel(0, 10000);
    await page.waitForFunction(() => {
      const sheets = document.querySelectorAll('.statement-print-preview .statement-print-page');
      return sheets[sheets.length - 1].getBoundingClientRect().bottom <= window.innerHeight + 1;
    }, null, { timeout: 5000 });
    await page.screenshot({ path: path.join(screenshotDir, `shared-scroll-bottom-${width}.png`) });
    await page.mouse.wheel(0, -10000);
    await page.waitForFunction(() => {
      const button = Array.from(document.querySelectorAll('button')).find((element) => element.textContent.includes('인쇄'));
      return button && button.getBoundingClientRect().top >= 0;
    }, null, { timeout: 5000 });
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
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, 2);

  item.details = details.slice(0, 2);
  item.totalAmt = 220;
  await page.emulateMedia({ media: 'screen' });
  await page.reload();
  await page.getByLabel('접근 코드').fill('TEST2345');
  await page.getByRole('button', { name: '확인' }).click();
  await pages.first().waitFor();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: path.join(screenshotDir, `shared-preview-${width}.png`) });
  }
  console.log('Shared statement preview and print isolation passed at 375, 768, and 1280px.');
} finally {
  await browser.close();
}

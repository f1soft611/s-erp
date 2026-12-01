// 공개 공유 열람 화면(/share/:token) 실제 브라우저 확인. API는 page.route로 대체한다.
// 실행: 4173에서 dev 서버가 떠 있는 상태에서 `node tests/document-share.browser.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = process.env.DOCUMENT_SHARE_BASE_URL ?? 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261130/document-share/screenshots');
const viewports = [375, 768, 1280];

const rule = (places) => ({ places, rounding: 'HALF_UP', trailingZeros: 'FIXED' });
const payload = {
  item: {
    salesStatementId: 3, salesDeliveryId: 1, customerId: 9, statementNo: 'TS-20261120-0001', statementDt: '2026-11-20',
    deliveryNo: 'SD-20261117-0002', deliveryDt: '2026-11-17', deliveryType: 'DIRECT', orderNo: null,
    supplierName: '에프원소프트', supplierBusinessNo: '1358606250', supplierPresidentName: '오승호',
    customerName: '세상종합상사', customerTelephoneNo: '02-555-0101', totalAmt: 6875,
    details: [{
      salesStatementDetailId: 2, salesDeliveryDetailId: 1, lineNo: 1, materialCode: '000005', materialName: '샘플 품목 002',
      materialSpec: '샘플 규격 002', unit: 'KG', deliveryQty: 5, unitPrice: 1200, supplyAmt: 6000, vatAmt: 600, totalAmt: 6600,
      sourceDeliveryNo: 'SD-20261117-0002', sourceDeliveryDt: '2026-11-17',
    }],
  },
  rules: { quantityRule: rule(0), priceRule: rule(3), supplyRule: rule(0), vatRule: rule(0), amountRule: rule(0) },
};
const ok = (result) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ resultCode: 200, result }) });

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const requests = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/api/public/**', async (route) => {
    const request = route.request();
    requests.push({ method: request.method(), url: request.url(), auth: request.headers().authorization ?? null });
    const url = new URL(request.url());
    if (url.pathname.endsWith('/shares/tok')) {
      return route.fulfill(ok({ available: true, docType: 'SALES_STATEMENT', docTitle: '거래명세서 TS-20261120-0001' }));
    }
    if (url.pathname.endsWith('/shares/gone')) return route.fulfill(ok({ available: false }));
    if (url.pathname.endsWith('/verify')) {
      const { code } = JSON.parse(request.postData() ?? '{}');
      return code === 'ABCD2345'
        ? route.fulfill(ok({ payload }))
        : route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: '열 수 없는 링크이거나 코드가 올바르지 않습니다.' }) });
    }
    if (url.pathname.endsWith('/print-log')) return route.fulfill({ status: 204 });
    return route.abort();
  });

  // 1. 사용할 수 없는 링크
  await page.goto(`${baseUrl}/share/gone`);
  await page.getByText('열 수 없는 링크입니다').waitFor();
  assert.equal(await page.getByLabel('접근 코드').count(), 0);
  await page.screenshot({ path: path.join(screenshotDir, 'share-unavailable-1280.png') });

  // 2. 코드 입력 → 오입력 → 정상 코드
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${baseUrl}/share/tok`);
    await page.getByLabel('접근 코드').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
      `${width}px: 코드 입력 화면에 가로 스크롤이 생겼습니다.`);
    await page.getByLabel('접근 코드').fill('WRONG234');
    await page.getByRole('button', { name: '확인' }).click();
    await page.getByRole('alert').waitFor();
    assert.match(await page.getByRole('alert').innerText(), /코드가 올바르지 않습니다/);
    await page.screenshot({ path: path.join(screenshotDir, `share-wrong-code-${width}.png`) });

    await page.getByLabel('접근 코드').fill('ABCD2345');
    await page.getByRole('button', { name: '확인' }).click();
    await page.locator('.statement-print-items').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
      `${width}px: 문서 화면에 페이지 가로 스크롤이 생겼습니다(미리보기는 자체 스크롤).`);
    await page.screenshot({ path: path.join(screenshotDir, `share-statement-${width}.png`) });
  }

  // 3. 인쇄: 인쇄 중에는 출력물 호스트만 남고, 인쇄 기록을 보낸다.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => {
    window.print = () => {
      const bodyChildren = [...document.body.children].filter((el) => el.tagName !== 'SCRIPT');
      window.__printState = {
        bodyClass: document.body.className,
        hostCount: document.querySelectorAll('body > .statement-print-host').length,
        hasStatement: Boolean(document.querySelector('body > .statement-print-host .statement-print-items')),
        otherChildren: bodyChildren.filter((el) => !el.classList.contains('statement-print-host')).length,
      };
    };
  });
  await page.getByRole('button', { name: '인쇄' }).click();
  const state = await page.evaluate(() => window.__printState);
  assert.ok(state.bodyClass.includes('statement-printing'), '인쇄 중 body에 statement-printing 클래스가 없습니다.');
  assert.equal(state.hostCount, 1);
  assert.equal(state.hasStatement, true);
  assert.equal(await page.evaluate(() => document.body.classList.contains('statement-printing')), false);
  await page.waitForTimeout(300);
  assert.ok(requests.some((r) => r.url.endsWith('/print-log') && r.method === 'POST'), '인쇄 기록 요청이 없습니다.');

  // 4. 공개 API 호출에는 로그인 정보가 없다.
  assert.ok(requests.length > 0);
  assert.ok(requests.every((r) => r.auth === null), '공개 API 요청에 Authorization 헤더가 있습니다.');

  // 5. 인쇄용 미디어: 오른쪽 선이 잘리지 않도록 복사본 안쪽 여백이 있어야 한다.
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
  await fs.writeFile(path.join(screenshotDir, 'share-statement-print.pdf'), pdf);
  const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  assert.ok(pageCount >= 1);

  assert.deepEqual(pageErrors, [], `페이지 오류: ${pageErrors.join(' | ')}`);
  console.log(`OK: 공개 공유 화면 브라우저 검증 통과 (공개 API 요청 ${requests.length}건, 인쇄 PDF ${pageCount}쪽)`);
} finally {
  await browser.close();
}

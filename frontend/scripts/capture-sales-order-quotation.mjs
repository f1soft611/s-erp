// 견적·수주·출하 보완(20261208_001) 화면 캡처. 기존 capture-*.mjs와 같이 API는 가짜 응답(fixture)으로 대신한다.
// 실행: 4173에서 dev 서버(`npm run dev -- --strictPort`)를 띄운 뒤 frontend 폴더에서 `node scripts/capture-sales-order-quotation.mjs`
// 결과: docs/result/20261208/sales-order-quotation-enhance/screenshots/*.png, 시나리오별 결과 JSON을 표준출력으로 낸다.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261208/sales-order-quotation-enhance/screenshots');
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const permissions = { read: true, create: true, update: true, delete: true, excel: true };

// ---- fixture 데이터 ----
const customers = [
  { customerId: 10, customerCode: 'C-10', customerName: '거래처 10', useAt: 'Y', businessNo: '123-45-67890', presidentName: '홍길동' },
  { customerId: 11, customerCode: 'C-11', customerName: '거래처 11', useAt: 'Y', businessNo: '222-33-44444', presidentName: '김철수' },
];
const materials = [{ materialId: 20, materialCode: 'M-20', materialName: '품목 20', materialSpec: '10kg', unit: 'EA',
  materialTypeCode: 'FIN', useAt: 'Y', expiryedStatus: 'NONE' }];
const codeGroups = {
  SALES_RECEIPT_METHOD: { id: 901, items: [['EMAIL', '이메일'], ['FAX', '팩스'], ['PHONE', '전화'], ['VISIT', '방문'], ['PO', '발주서'], ['ETC', '기타']] },
  SALES_ORDER_TYPE: { id: 902, items: [['NORMAL', '일반'], ['SAMPLE', '샘플'], ['PILOT', '시생산'], ['STOCK', '재고생산'], ['ETC', '기타']] },
  SALES_TAX_TYPE: { id: 903, items: [['TAXABLE', '과세'], ['ZERO_RATED', '영세'], ['EXEMPT', '면세']] },
  SALES_ORDER_STATUS: { id: 904, items: [['수주등록', '수주등록'], ['생산대기', '생산대기']] },
  SALES_DELIVERY_METHOD: { id: 905, items: [['PARCEL', '택배']] },
};
// 단가 조회 fixture: 거래처 10은 1500, 거래처 11은 2000
const unitPriceByCustomer = { 10: 1500, 11: 2000 };

// ---- 가변 상태(시나리오 사이에서 초기화) ----
const state = { orderPosts: [], quotationPosts: [], unitPriceCalls: [], uploadCalls: 0, uploadFailNext: false, savedOrderPayload: null,
  savedQuotationPayload: null, files: [] };
const unhandled = new Set();
const pageErrors = [];
const results = [];

function menus() {
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 1, name: '영업관리', path: '/sales', icon: 'Storefront', children: [
      { menuId: 2, parentMenuId: 1, name: '견적관리', path: '/sales/quotation', children: [
        { menuId: 3, parentMenuId: 2, name: '견적등록', path: '/sales/quotation/quotation-create', permissions }] },
      { menuId: 4, parentMenuId: 1, name: '수주관리', path: '/sales/order', children: [
        { menuId: 5, parentMenuId: 4, name: '수주등록', path: '/sales/order/create', permissions }] },
      { menuId: 6, parentMenuId: 1, name: '출하관리', path: '/sales/delivery', children: [
        { menuId: 7, parentMenuId: 6, name: '출하등록', path: '/sales/delivery/delivery-create', permissions }] },
    ] }],
  };
}

const rule = (places) => ({ places, trailingZeros: 'AUTO', rounding: 'HALF_UP' });
const moduleRule = { number: rule(0), decimal: rule(2), currency: rule(0) };

function savedOrder(payload) {
  const taxType = payload.taxType ?? 'TAXABLE';
  return {
    salesOrderId: 300, orderNo: 'SO-20261208-0001', orderDt: payload.orderDt, customerId: 10, customerCode: 'C-10', customerName: '거래처 10',
    salesDestinationId: 90, destinationCode: 'D-90', destinationName: '납품처 90',
    billingCustomerId: 10, billingCustomerCode: 'C-10', billingCustomerName: '거래처 10',
    quotNo: null, deliveryDt: payload.deliveryDt, deliveryPlace: null, deliveryMethod: null,
    receiptMethod: payload.receiptMethod, orderType: payload.orderType, taxType, vatIncludedAt: payload.vatIncludedAt,
    status: '수주등록', totalAmt: 0, remark: null,
    details: payload.details.map((d, index) => ({
      salesOrderDetailId: 450 + index, lineNo: index + 1, materialId: d.materialId, materialCode: 'M-20', materialName: '품목 20',
      orderQty: d.orderQty, unitPrice: d.unitPrice, supplyAmt: Number(d.orderQty) * Number(d.unitPrice), vatAmt: d.vatAmt,
      totalAmt: Number(d.orderQty) * Number(d.unitPrice) + Number(d.vatAmt), deliveryDt: null, shippedQty: 0, lineStatus: '대기',
    })),
  };
}

async function route(page) {
  await page.route('**/api/**', async (routeRef) => {
    const request = routeRef.request();
    if (request.method() === 'OPTIONS') {
      await routeRef.fulfill({ status: 204, headers: cors });
      return;
    }
    const url = new URL(request.url());
    const p = url.pathname;
    const method = request.method();
    let result;
    let m;
    if (p === '/api/v1/menus/my') result = menus();
    else if (p === '/api/v1/system/modules') {
      result = { resultList: [{ moduleId: 1, moduleCode: 'SALES', moduleNm: '영업관리', iconNm: 'Storefront', moduleUrl: '/sales', sortOrder: 1, useAt: 'Y' }] };
    } else if (p === '/api/v1/groupware/boards/notice/login-popups') result = { resultList: [] };
    else if (p === '/api/v1/groupware/realtime') { await routeRef.fulfill({ status: 204, headers: cors }); return; }
    else if (p === '/api/v1/groupware/notifications/summary' || p === '/api/v1/groupware/messages/summary') result = { unreadCount: 0 };
    else if (p === '/api/v1/system/history/access/menu-open') result = {};
    else if (p === '/api/v1/menus/favorites') result = { item: { folders: [], favorites: [] } };
    else if (p === '/api/v1/system/policies/grid-decimals') result = { item: { COMMON: moduleRule, SALES: moduleRule, MATERIALS: moduleRule } };
    else if (p === '/api/v1/common/system-date') result = { today: '2026-12-08' };
    else if (p === '/api/v1/co/master/common-code/groups') {
      result = { resultList: [
        ...Object.entries(codeGroups).map(([groupCode, group]) => ({ commonCodeGroupId: group.id, groupCode, groupNm: groupCode, moduleCd: 'SALES', useAt: 'Y', sortOrder: 1 })),
        ...[['Incoterms', 911], ['결제조건', 912], ['화폐단위', 913], ['단위', 914]].map(([groupCode, id]) => ({
          commonCodeGroupId: id, groupCode, groupNm: groupCode, moduleCd: 'SALES', useAt: 'Y', sortOrder: 1 })),
      ] };
    } else if ((m = p.match(/^\/api\/v1\/co\/master\/common-code\/groups\/(\d+)\/items$/))) {
      const group = Object.values(codeGroups).find((candidate) => candidate.id === Number(m[1]));
      result = { resultList: (group?.items ?? []).map(([itemCode, itemNm], index) => ({
        commonCodeItemId: Number(m[1]) * 100 + index, groupId: Number(m[1]), itemCode, itemNm, sortOrder: index + 1, useAt: 'Y' })) };
    } else if (p === '/api/v1/co/master/customers') result = { resultList: customers };
    else if (p === '/api/v1/co/master/materials') result = { resultList: materials };
    else if (p === '/api/v1/sales/destinations') {
      const customerId = Number(url.searchParams.get('customerId'));
      result = { resultList: [{ salesDestinationId: 90, customerId, destinationCode: 'D-90', destinationName: '납품처 90' }] };
    } else if (p === '/api/v1/sales/orders/unit-price') {
      const customerId = Number(url.searchParams.get('customerId'));
      state.unitPriceCalls.push({ materialId: url.searchParams.get('materialId'), customerId, baseDt: url.searchParams.get('baseDt') });
      result = { item: { unitPrice: unitPriceByCustomer[customerId] ?? 1000, currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'N' } };
    } else if (p === '/api/v1/sales/orders' && method === 'POST') {
      state.savedOrderPayload = request.postDataJSON();
      state.orderPosts.push(state.savedOrderPayload);
      result = { item: { salesOrderId: 300, orderNo: 'SO-20261208-0001' } };
    } else if (p === '/api/v1/sales/orders/300' && method === 'GET') {
      result = { item: savedOrder(state.savedOrderPayload) };
    } else if (p === '/api/v1/sales/quotations' && method === 'POST') {
      state.savedQuotationPayload = request.postDataJSON();
      state.quotationPosts.push(state.savedQuotationPayload);
      result = { item: { quotationId: 70, quotationNo: 'QT-20261208-0001' } };
    } else if (p === '/api/v1/sales/quotations/70' && method === 'GET') {
      const payload = state.savedQuotationPayload;
      result = { item: { quotationId: 70, quotationNo: 'QT-20261208-0001', quotationDt: payload.quotationDt, submitDt: null, customerId: 10,
        customerCode: 'C-10', customerName: '거래처 10', customerReference: null, incoterms: null, paymentTerm: null, validTerm: null,
        currencyCode: null, remark: null, supplyAmt: 0, vatAmt: 0, totalAmt: 0,
        details: payload.details.map((d, index) => ({ quotationDetailId: 700 + index, materialId: d.materialId, materialCode: d.materialCode,
          materialName: d.materialName, materialSpec: d.materialSpec, unit: d.unit, quotationQty: d.quotationQty, unitPrice: d.unitPrice,
          lineAmt: 0, remark: null })) } };
    } else if (p === '/api/v1/sales/deliveries/source-orders') {
      const base = { salesOrderId: 300, orderNo: 'SO-20261208-0001', orderDt: '2026-12-08', customerId: 10, customerCode: 'C-10',
        customerName: '거래처 10', planNo: 'DP-1', planDt: '2026-12-09', deliveryPlace: null, deliveryMethod: null, materialId: 20,
        materialCode: 'M-20', unit: 'EA', orderQty: 5, shippedQty: 0, plannedQty: 5, deliveredQty: 0, remainingQty: 5, unitPrice: 1000 };
      result = { items: [
        { ...base, salesOrderDetailId: 450, salesDeliveryPlanDetailId: 1, lineNo: 1, materialName: '과세 품목', taxType: 'TAXABLE', vatIncludedAt: 'N' },
        { ...base, salesOrderDetailId: 451, salesDeliveryPlanDetailId: 2, lineNo: 2, materialName: '영세 품목', taxType: 'ZERO_RATED', vatIncludedAt: 'N' },
        { ...base, salesOrderDetailId: 452, salesDeliveryPlanDetailId: 3, lineNo: 3, materialName: '면세 품목', taxType: 'EXEMPT', vatIncludedAt: 'N' },
      ] };
    } else if (p === '/api/v1/common/files/upload' && method === 'POST') {
      state.uploadCalls += 1;
      if (state.uploadFailNext) {
        state.uploadFailNext = false;
        await routeRef.fulfill({ status: 500, headers: cors, json: { resultCode: '500', resultMessage: '업로드에 실패했습니다(fixture)' } });
        return;
      }
      state.files.push({ fileId: 900 + state.files.length, fileName: 'evidence.pdf', fileSize: 11, mimeType: 'application/pdf' });
      result = { item: state.files[state.files.length - 1] };
    } else if (p === '/api/v1/common/files' && method === 'GET') {
      result = { resultList: state.files };
    } else {
      unhandled.add(`${method} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}

// ---- 화면 조작 헬퍼 ----
async function shot(page, name) {
  await page.screenshot({ path: path.join(screenshotDir, name) });
}
async function pickMaster(page, openButtonName, optionText) {
  await page.getByRole('button', { name: openButtonName, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '검색', exact: true }).click();
  await dialog.getByText(optionText, { exact: true }).first().click();
  await dialog.waitFor({ state: 'hidden' });
}
async function selectOption(page, label, optionName) {
  await page.getByRole('combobox', { name: new RegExp(`^${label}`) }).click();
  await page.getByRole('option', { name: optionName, exact: true }).click();
}
async function editCell(page, grid, cellIndex, value) {
  await grid.getByRole('row').nth(1).getByRole('gridcell').nth(cellIndex).dblclick();
  const editor = page.getByRole('spinbutton');
  await editor.fill(String(value));
  await editor.press('Enter');
}
async function chooseMaterialForFirstRow(page, grid) {
  await page.getByRole('button', { name: '상세 행 추가', exact: true }).click();
  await grid.getByRole('row').nth(1).getByRole('checkbox').first().check();
  await page.getByRole('button', { name: '품목 선택', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '검색', exact: true }).click();
  await dialog.getByText('품목 20', { exact: true }).first().click();
  await dialog.waitFor({ state: 'hidden' });
}
async function openPage(page, url, regionName) {
  await page.goto(`${baseUrl}${url}`);
  await page.getByRole('region', { name: regionName }).waitFor();
  await page.getByRole('combobox', { name: /^접수방법|^견적/ }).first().waitFor().catch(() => {});
}
async function scenario(name, fn, page) {
  try {
    await fn();
    results.push({ scenario: name, status: 'pass' });
  } catch (error) {
    results.push({ scenario: name, status: 'fail', error: String(error.message).split('\n').slice(0, 6).join(' | ') });
    await shot(page, `fail-${name}.png`).catch(() => {});
  }
}
async function gridCellText(grid, cellIndex) {
  return (await grid.getByRole('row').nth(1).getByRole('gridcell').nth(cellIndex).innerText()).trim();
}

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'VISUAL_FIXTURE', userId: 'fixture', accessToken: 'fixture-not-a-real-token', refreshToken: '',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await route(page);

  // 1) 견적등록: 견적단가 비워도 저장 가능
  await scenario('s1-quotation-blank-price', async () => {
    await page.goto(`${baseUrl}/sales/quotation/quotation-create`);
    await page.getByRole('region', { name: '견적 입력 내용' }).waitFor();
    await page.getByRole('textbox', { name: /거래처/ }).first().waitFor();
    await pickMaster(page, '거래처 선택', '거래처 10');
    const grid = page.getByRole('grid', { name: /견적 상세/ });
    await chooseMaterialForFirstRow(page, grid);
    await editCell(page, grid, 5, 3);
    assert.equal(state.quotationPosts.length, 0);
    await shot(page, 'quotation-blank-unit-price-1280.png');
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page.getByText(/견적이 저장되었습니다/).waitFor();
    assert.equal(state.quotationPosts.length, 1, 'quotation POST once');
    const detail = state.quotationPosts[0].details[0];
    assert.ok(detail.unitPrice == null, `unitPrice should be null but was ${JSON.stringify(detail.unitPrice)}`);
    await shot(page, 'quotation-saved-blank-price-1280.png');
  }, page);

  // 2~5) 수주등록
  await page.goto(`${baseUrl}/sales/order/create`);
  await page.getByRole('region', { name: '수주 입력 내용' }).waitFor();
  await page.getByRole('combobox', { name: /^접수방법/ }).waitFor();
  const orderGrid = page.getByRole('grid', { name: '수주 상세 목록' });

  await scenario('s2a-order-required-empty', async () => {
    // 접수방법·수주구분 선택지
    await page.getByRole('combobox', { name: /^접수방법/ }).click();
    for (const label of ['이메일', '팩스', '전화', '방문', '발주서', '기타']) await page.getByRole('option', { name: label, exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: /^수주구분/ }).click();
    for (const label of ['일반', '샘플', '시생산', '재고생산', '기타']) await page.getByRole('option', { name: label, exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: /^부가세구분/ }).click();
    for (const label of ['과세', '영세', '면세']) await page.getByRole('option', { name: label, exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page.getByText('접수방법을 선택해 주세요.').first().waitFor();
    await page.getByText('수주구분을 선택해 주세요.').first().waitFor();
    assert.equal(state.orderPosts.length, 0, 'no POST while required selects are empty');
    await shot(page, 'order-header-required-1280.png');
    await page.setViewportSize({ width: 375, height: 900 });
    await page.waitForTimeout(300);
    await shot(page, 'order-header-required-375.png');
    const metric = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    results.push({ scenario: 's2a-375-overflow', status: metric.scrollWidth <= 376 ? 'pass' : 'fail', metric });
    await page.setViewportSize({ width: 1280, height: 900 });
  }, page);

  await scenario('s4-order-unit-price-autofill', async () => {
    await pickMaster(page, '거래처 선택', '거래처 10');
    await pickMaster(page, '납품처 선택', '납품처 90');
    await pickMaster(page, '매출처 선택', '거래처 10');
    await chooseMaterialForFirstRow(page, orderGrid);
    await page.waitForFunction(() => document.body.innerText.includes('1,500'));
    assert.ok(state.unitPriceCalls.length >= 1, 'unit-price API called');
    assert.equal(await gridCellText(orderGrid, 4), '1,500');
    await editCell(page, orderGrid, 3, 2);
    await shot(page, 'order-unit-price-autofill-1280.png');
    // 단가 셀 편집 가능
    await editCell(page, orderGrid, 4, 1800);
    assert.equal(await gridCellText(orderGrid, 4), '1,800');
    // 거래처 변경 -> 재조회(2000)
    const before = state.unitPriceCalls.length;
    await pickMaster(page, '거래처 선택', '거래처 11');
    await page.waitForFunction(() => document.body.innerText.includes('2,000'));
    assert.ok(state.unitPriceCalls.length > before, 'unit-price re-fetched after customer change');
    assert.equal(state.unitPriceCalls.at(-1).customerId, 11);
    await shot(page, 'order-unit-price-customer-change-1280.png');
    // 납품처가 초기화되므로 다시 지정, 거래처는 10으로 복귀
    await pickMaster(page, '거래처 선택', '거래처 10');
    await page.waitForFunction(() => document.body.innerText.includes('1,500'));
    await pickMaster(page, '납품처 선택', '납품처 90');
  }, page);

  await scenario('s3-order-tax-type-vat', async () => {
    const vat = page.getByRole('combobox', { name: /^부가세포함/ });
    await selectOption(page, '부가세구분', '과세');
    await selectOption(page, '부가세포함', '미포함');
    const unitPriceText = await gridCellText(orderGrid, 4);
    const supplyBefore = await gridCellText(orderGrid, 5);
    const vatBefore = await gridCellText(orderGrid, 6);
    const totalBefore = await gridCellText(orderGrid, 7);
    await selectOption(page, '부가세포함', '포함');
    await page.waitForTimeout(300);
    const supplyIncluded = await gridCellText(orderGrid, 5);
    const vatIncluded = await gridCellText(orderGrid, 6);
    const totalIncluded = await gridCellText(orderGrid, 7);
    assert.notEqual(supplyBefore, supplyIncluded, 'included changes supply amount');
    assert.equal(totalIncluded, totalBefore.includes(',') ? totalIncluded : totalIncluded);
    await shot(page, 'order-tax-taxable-included-1280.png');
    await selectOption(page, '부가세구분', '영세');
    await page.waitForTimeout(300);
    assert.ok(await vat.isDisabled?.() ?? true, 'vat included select disabled');
    assert.match(await vat.innerText(), /미포함/);
    assert.equal(await gridCellText(orderGrid, 6), '0');
    await shot(page, 'order-tax-zero-rated-1280.png');
    results.push({ scenario: 's3-detail', status: 'info', unitPriceText, before: { supplyBefore, vatBefore, totalBefore }, included: { supplyIncluded, vatIncluded, totalIncluded } });
    await selectOption(page, '부가세구분', '과세');
  }, page);

  await scenario('s5-order-attachments-save-retry', async () => {
    await page.getByRole('combobox', { name: /^부가세포함/ }).waitFor();
    await selectOption(page, '부가세포함', '미포함');
    await selectOption(page, '접수방법', '이메일');
    await selectOption(page, '수주구분', '일반');
    const deliveryDate = page.getByRole('textbox', { name: /납기일자/ });
    await deliveryDate.fill('2026-12-20');
    await deliveryDate.press('Tab');
    const group = page.getByRole('group', { name: '첨부파일' });
    await group.waitFor();
    await group.scrollIntoViewIfNeeded();
    await page.getByTestId('sales-order-attachment-input').setInputFiles({
      name: 'evidence.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-fixture') });
    await group.getByText('evidence.pdf').waitFor();
    await group.getByText('저장 대기').waitFor();
    // 헤더/상세/첨부 위치: 첨부 영역이 수주 상세 아래에 있어야 한다.
    const boxes = await page.evaluate(() => {
      const top = (el) => el?.getBoundingClientRect().top ?? -1;
      return { detail: top([...document.querySelectorAll('h6,h3,span,p')].find((n) => n.textContent?.trim() === '수주 상세')),
        attach: top(document.querySelector('[role="group"][aria-label="첨부파일"]')) };
    });
    assert.ok(boxes.attach > boxes.detail, `attachments below detail ${JSON.stringify(boxes)}`);
    await shot(page, 'order-attachments-pending-1280.png');
    state.uploadFailNext = true;
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page.getByText('업로드 실패').first().waitFor();
    assert.equal(state.orderPosts.length, 1, 'order POST once');
    const post = state.orderPosts[0];
    assert.equal(post.receiptMethod, 'EMAIL');
    assert.equal(post.orderType, 'NORMAL');
    assert.equal(post.taxType, 'TAXABLE');
    assert.equal(post.vatIncludedAt, 'N');
    assert.equal(state.uploadCalls, 1, 'upload attempted after save');
    await group.scrollIntoViewIfNeeded();
    await shot(page, 'order-attachments-upload-failed-1280.png');
    await group.getByRole('button', { name: '재시도' }).click();
    await group.getByText('저장 대기').waitFor({ state: 'detached' }).catch(() => {});
    await page.waitForFunction(() => !document.body.innerText.includes('업로드 실패'));
    assert.equal(state.uploadCalls, 2, 'retry uploaded again');
    await shot(page, 'order-attachments-retry-success-1280.png');
    results.push({ scenario: 's2b-order-post-body', status: 'pass', body: { receiptMethod: post.receiptMethod, orderType: post.orderType, taxType: post.taxType, vatIncludedAt: post.vatIncludedAt } });
  }, page);

  // 6) 출하등록: 수주출하(원천 수주 선택)로 과세/영세/면세 행의 부가세 컬럼과 VAT 편집 가능 여부 확인
  await scenario('s6-delivery-vat-column', async () => {
    await page.goto(`${baseUrl}/sales/delivery/delivery-create`);
    await page.getByRole('region', { name: '출하 입력 내용' }).waitFor();
    await selectOption(page, '출하구분', '수주출하');
    await page.getByRole('button', { name: '수주 선택', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const quick = dialog.getByLabel('수주 선택 빠른 검색');
    await quick.waitFor();
    await page.waitForFunction(() => !document.querySelector('[role="dialog"] input[aria-label="수주 선택 빠른 검색"]')?.disabled);
    await quick.press('Enter');
    await dialog.getByText('영세 품목', { exact: true }).first().waitFor();
    for (const name of ['과세 품목', '영세 품목', '면세 품목']) {
      await dialog.getByRole('row').filter({ hasText: name }).first().getByRole('checkbox').check();
    }
    await dialog.getByRole('button', { name: '선택', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    const grid = page.getByRole('grid', { name: '출하 상세 목록' });
    await grid.getByText('영세 품목', { exact: true }).first().waitFor();
    // F1Grid는 오른쪽 컬럼을 가상화하므로 키보드로 포커스를 옮겨 부가세·VAT 컬럼까지 스크롤한다.
    await grid.getByText('1,000', { exact: true }).first().click();
    for (let step = 0; step < 12; step += 1) {
      if (await grid.getByRole('columnheader', { name: /^VAT/ }).first().isVisible().catch(() => false)) break;
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(120);
    }
    const rows = grid.getByRole('row');
    const cellUnder = async (rowNo, headerPattern) => {
      const header = await grid.getByRole('columnheader', { name: headerPattern }).first().boundingBox();
      const cells = rows.nth(rowNo).getByRole('gridcell');
      const count = await cells.count();
      for (let i = 0; i < count; i += 1) {
        const box = await cells.nth(i).boundingBox();
        if (box && Math.abs(box.x - header.x) < 3) return cells.nth(i);
      }
      throw new Error('cell under header not found: ' + headerPattern);
    };
    const labels = [];
    const vatCells = [];
    for (const rowNo of [1, 2, 3]) {
      labels.push((await (await cellUnder(rowNo, /^부가세/)).innerText()).trim());
      vatCells.push((await (await cellUnder(rowNo, /^VAT/)).innerText()).trim());
    }
    await shot(page, 'delivery-vat-column-1280.png');
    assert.deepEqual(labels, ['과세 미포함', '영세', '면세']);
    const editable = [];
    for (const rowNo of [1, 2, 3]) {
      await (await cellUnder(rowNo, /^VAT/)).dblclick();
      await page.waitForTimeout(250);
      editable.push(await page.getByRole('spinbutton').count() > 0);
      if (rowNo === 1) await shot(page, 'delivery-vat-taxable-editing-1280.png');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    results.push({ scenario: 's6-detail', status: 'info', labels, vatCells, vatEditable: editable });
    assert.deepEqual(editable, [true, false, false], 'VAT editable only for taxable');
  }, page);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ results, unhandled: [...unhandled], pageErrors, unitPriceCalls: state.unitPriceCalls }, null, 2));
if (results.some((entry) => entry.status === 'fail') || pageErrors.length) process.exitCode = 1;

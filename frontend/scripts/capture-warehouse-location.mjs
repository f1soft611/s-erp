// 창고 Location 화면 캡처(20261204_014). 기존 capture-*.js와 같이 API는 가짜 응답(fixture)으로 대신한다.
// 실행: 4173에서 이 워크트리 dev 서버(`npm run dev -- --strictPort`)를 띄운 뒤 `node scripts/capture-warehouse-location.mjs`
// 결과: docs/result/20261204/warehouse-location/screenshots/*.png
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261204/warehouse-location/screenshots');
const PROBE = process.argv.includes('--probe');
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const allPermissions = { read: true, create: true, update: true, delete: true, excel: true };

// ---- fixture 데이터 ----
const warehouseFlags = { deleteLockAt: 'N', disuseAt: 'N', useAt: 'Y', stockQtyDispAt: 'Y', stockIoAt: 'Y',
  safetyStockAlertAt: 'N', stockDefaultAt: 'Y' };
const warehouses = [
  { warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', warehouseType: 'MATERIALS', ...warehouseFlags },
  { warehouseId: 3, warehouseCode: '003', warehouseName: '제품창고', warehouseType: 'PRODUCTS', ...warehouseFlags },
];
const zoneName = (code) => `${code[0]}구역 ${code.slice(2)}번 랙`;
const locationCodes = ['A-01', 'A-02', 'A-03', 'A-04', 'A-05', 'B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'C-01', 'C-02'];
const locations = [
  { locationId: 4, warehouseId: 1, locationCode: '', locationName: '미지정', systemAt: 'Y', useAt: 'Y', sortOrder: 0, remark: null, materialCount: 0, stockQty: 0, updatedAt: null },
  ...locationCodes.map((code, index) => ({
    locationId: 100 + index, warehouseId: 1, locationCode: code, locationName: zoneName(code), systemAt: 'N',
    useAt: code === 'B-05' ? 'N' : 'Y', sortOrder: (index + 1) * 10, remark: code === 'B-05' ? '보수 중' : null,
    materialCount: index % 3 === 0 ? 3 : 1, stockQty: index * 12, updatedAt: '2026-12-04T10:00:00',
  })),
];
const assigned = [
  { locationMaterialId: 1, materialId: 12, materialCode: '000012', materialName: '원재료 L', materialSpec: '25kg', unit: 'KG', defaultAt: 'Y', otherLocations: 'C-01' },
  { locationMaterialId: 2, materialId: 24, materialCode: '000024', materialName: '원재료 X', materialSpec: '10kg', unit: 'KG', defaultAt: 'Y', otherLocations: '' },
  { locationMaterialId: 3, materialId: 36, materialCode: '000036', materialName: '원재료 AJ', materialSpec: '1EA', unit: 'EA', defaultAt: 'N', otherLocations: 'A-04' },
];
const pickerRows = [
  { locationCode: 'A-01', locationName: zoneName('A-01'), assignedAt: 'Y', defaultAt: 'Y' },
  { locationCode: 'C-01', locationName: zoneName('C-01'), assignedAt: 'Y', defaultAt: 'N' },
  ...['A-02', 'A-03', 'A-04', 'A-05', 'B-01', 'B-02', 'B-03', 'B-04'].map((code) => ({
    locationCode: code, locationName: zoneName(code), assignedAt: 'N', defaultAt: 'N',
  })),
];

// 입고 후보: 가입고 행에 저장된 Location이 초기값이 된다(A-01, B-02, 미지정)
const receiptCandidate = (id, materialId, code, name, locationCode) => ({
  qualityInspectionDetailId: id, qualityInspectionId: 950, inspectionNo: 'QI-20261204-0001', inspectionDt: '2026-12-04',
  purchaseArrivalDetailId: id - 10, arrivalNo: 'MP-20261204-0001', supplierId: 4, supplierCode: 'S4',
  supplierName: '한빛소재', currencyCode: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'N',
  purchaseOrderDetailId: id - 20, orderNo: 'PO-20261203-0002', materialId, materialCode: code, materialName: name,
  materialSpec: '25kg', unit: 'KG', passQty: 10, receivedQty: 0, receivableQty: 10, unitPrice: 1000,
  warehouseId: 1, warehouseName: '자재창고', manufactureDt: null, expireDt: null, lotManagementAt: 'Y',
  locationCode, locationName: locationCode ? zoneName(locationCode) : '미지정',
});
const receiptCandidates = [
  receiptCandidate(31, 112, '000012', '원재료 L', 'A-01'),
  receiptCandidate(32, 124, '000024', '원재료 X', 'B-02'),
  receiptCandidate(33, 136, '000036', '원재료 AJ', ''),
];

// 가입고 후보(발주 행): 기본 위치 조회로 A-01·B-02가 자동으로 채워지고, 기본 위치가 없는 품목은 미지정
const arrivalCandidate = (detailId, materialId, code, name) => ({
  purchaseOrderDetailId: detailId, orderNo: 'PO-20261203-0002', orderDt: '2026-12-03', taxType: 'TAXABLE',
  vatIncludedAt: 'N', supplierId: 4, supplierCode: 'S4', supplierName: '한빛소재', materialId, materialCode: code,
  materialName: name, materialSpec: '25kg', unit: 'KG', materialTypeCode: 'RAW', inspectAt: 'N', orderQty: 10,
  arrivedQty: 0, remainQty: 10, deliveryDt: '2026-12-05', warehouseId: 1, warehouseName: '자재창고', unitPrice: 1000,
  currencyCode: 'KRW', orderTypeName: '원자재', useTypeName: '생산', remark: null,
});
const arrivalCandidates = [
  arrivalCandidate(51, 112, '000012', '원재료 L'),
  arrivalCandidate(52, 124, '000024', '원재료 X'),
  arrivalCandidate(53, 136, '000036', '원재료 AJ'),
];

const unhandled = new Set();
const errors = [];

function menusFor(name, pagePath) {
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 1, name: '기준정보', path: '/co', icon: 'Settings', children: [
      { menuId: 2, parentMenuId: 1, name: '기준정보 관리', path: '/co/master', children: [
        { menuId: 3, parentMenuId: 2, name: 'Location관리', path: '/co/master/location', permissions: allPermissions },
      ] },
    ] }, { menuId: 10, name: '구매자재', path: '/materials', icon: 'Inventory', children: [
      { menuId: 11, parentMenuId: 10, name: '가입고관리', path: '/materials/arrival', children: [
        { menuId: 12, parentMenuId: 11, name: '가입고등록', path: '/materials/arrival/arrival-create', permissions: allPermissions },
      ] },
      { menuId: 13, parentMenuId: 10, name: '입고관리', path: '/materials/receipt', children: [
        { menuId: 14, parentMenuId: 13, name: '입고등록', path: '/materials/receipt/receipt-create', permissions: allPermissions },
      ] },
    ] }],
    current: { name, pagePath },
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
    let result;
    if (p === '/api/v1/menus/my') {
      result = menusFor();
    } else if (p === '/api/v1/system/modules') {
      result = { resultList: [
        { moduleId: 1, moduleCode: 'CO', moduleNm: '기준정보', iconNm: 'Settings', moduleUrl: '/co', sortOrder: 1, useAt: 'Y' },
        { moduleId: 2, moduleCode: 'MATERIALS', moduleNm: '구매자재', iconNm: 'Inventory', moduleUrl: '/materials', sortOrder: 2, useAt: 'Y' },
      ] };
    } else if (p === '/api/v1/groupware/boards/notice/login-popups') {
      result = { resultList: [] };
    } else if (p === '/api/v1/groupware/realtime') {
      await routeRef.fulfill({ status: 204, headers: cors });
      return;
    } else if (p === '/api/v1/groupware/notifications/summary' || p === '/api/v1/groupware/messages/summary') {
      result = { unreadCount: 0 };
    } else if (p === '/api/v1/system/history/access/menu-open') {
      result = {};
    } else if (p === '/api/v1/menus/favorites') {
      result = { item: { folders: [], favorites: [] } };
    } else if (p === '/api/v1/system/policies/grid-decimals') {
      const rule = (places) => ({ places, trailingZeros: 'AUTO', rounding: 'HALF_UP' });
      const module = { number: rule(0), decimal: rule(2), currency: rule(0) };
      result = { item: { COMMON: module, MATERIALS: module, QUALITY: module } };
    } else if (p === '/api/v1/co/master/warehouses') {
      result = { resultList: warehouses };
    } else if (p === '/api/v1/co/master/locations') {
      const keyword = url.searchParams.get('keyword') ?? '';
      result = { resultList: locations.filter((row) => !keyword || row.systemAt === 'Y'
        || row.locationCode.includes(keyword) || row.locationName.includes(keyword)) };
    } else if (/^\/api\/v1\/co\/master\/locations\/\d+\/materials$/.test(p)) {
      result = { resultList: assigned };
    } else if (p === '/api/v1/co/master/locations/picker') {
      result = { resultList: pickerRows };
    } else if (p === '/api/v1/co/master/locations/defaults') {
      result = { wmsEnabled: true, defaults: [
        { warehouseId: 1, materialId: 112, locationCode: 'A-01', locationName: zoneName('A-01') },
        { warehouseId: 1, materialId: 124, locationCode: 'B-02', locationName: zoneName('B-02') },
      ] };
    } else if (p === '/api/v1/materials/purchase-arrivals/candidates') {
      result = { resultList: arrivalCandidates };
    } else if (p === '/api/v1/materials/purchase-receipts/candidates') {
      result = { resultList: receiptCandidates, total: receiptCandidates.length };
    } else {
      unhandled.add(`${request.method()} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}

/**
 * F1Grid는 오른쪽 컬럼을 가상화하므로, 첫 행의 가입고번호 셀을 클릭한 뒤 오른쪽 방향키로 포커스를 옮겨
 * 그리드가 원하는 셀까지 스크롤되게 한다(사용자 키보드 이동과 같음).
 */
async function scrollGridTo(page, text, anchorText) {
  if (await page.getByText(text).first().isVisible().catch(() => false)) return;
  await page.getByText(anchorText, { exact: true }).first().click();
  for (let step = 0; step < 30; step += 1) {
    if (await page.getByText(text).first().isVisible().catch(() => false)) return;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(120);
  }
  const size = page.viewportSize();
  await page.screenshot({ path: path.join(screenshotDir, `_probe-scroll-${size?.width ?? 0}.png`) });
  await page.getByText(text).first().waitFor({ timeout: 2000 });
}

async function measure(page, width, label) {
  const metric = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  assert.ok(metric.scrollWidth <= width + 1, `${label}: page overflow at ${width}px (${metric.scrollWidth})`);
  return metric;
}

await fs.mkdir(screenshotDir, { recursive: true });
// Playwright 전용 브라우저가 없으면 설치된 Chrome을 쓴다(PW_CHANNEL로 바꿀 수 있음: chrome, msedge).
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
const metrics = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  if (PROBE) {
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') console.log(`console.${message.type()}:`, message.text());
    });
    page.on('response', (response) => {
      if (response.url().includes('/api/') && response.status() >= 400) console.log('http', response.status(), response.url());
    });
  }
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'VISUAL_FIXTURE', userId: 'fixture',
      accessToken: 'fixture-not-a-real-token', refreshToken: '',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await route(page);

  // 1) Location관리
  await page.goto(`${baseUrl}/co/master/location`);
  try {
    await page.getByText('A구역 01번 랙', { exact: true }).first().waitFor();
  } catch (error) {
    if (PROBE) {
      await page.screenshot({ path: path.join(screenshotDir, '_probe-location.png') });
      console.log('PROBE unhandled:', [...unhandled], 'errors:', errors, 'url:', page.url());
    }
    throw error;
  }
  await page.getByText('A구역 01번 랙', { exact: true }).first().click();
  await page.getByText('원재료 L', { exact: true }).first().waitFor();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(screenshotDir, `location-management-${width}.png`), fullPage: width < 1280 });
    metrics.push({ screen: 'location-management', ...(await measure(page, width, 'Location관리')) });
  }

  // 2) 입고등록: 수입검사 불러오기 → Location 칸 → 위치 선택 도움창
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${baseUrl}/materials/receipt/receipt-create`);
  try {
    await page.getByRole('button', { name: '수입검사 불러오기' }).click();
    const picker = page.getByRole('dialog');
    await picker.getByText('원재료 L', { exact: true }).first().waitFor();
    for (const name of ['원재료 L', '원재료 X', '원재료 AJ']) {
      await picker.getByRole('row').filter({ hasText: name }).first().getByRole('checkbox').check();
    }
    await picker.getByRole('button', { name: /선택 불러오기/ }).click();
    await page.getByText('원재료 AJ', { exact: true }).first().waitFor();
    await scrollGridTo(page, 'A-01 A구역 01번 랙', 'MP-20261204-0001');
  } catch (error) {
    if (PROBE) {
      await page.screenshot({ path: path.join(screenshotDir, '_probe-receipt.png') });
      console.log('PROBE receipt unhandled:', [...unhandled], 'errors:', errors);
    }
    throw error;
  }
  if (PROBE) {
    const info = await page.evaluate(() => {
      const headers = [...document.querySelectorAll('[role="columnheader"]')].map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.textContent?.trim()}@${Math.round(r.x)}w${Math.round(r.width)}`;
      });
      const hits = [...document.querySelectorAll('*')].filter((el) => el.childElementCount === 0
        && el.textContent?.includes('A-01 A구역 01번 랙')).map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.tagName}.${el.className}@${Math.round(r.x)},${Math.round(r.y)} w${Math.round(r.width)}`;
      });
      return { headers, hits };
    });
    console.log('PROBE grid', JSON.stringify(info));
  }
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    await scrollGridTo(page, 'A-01 A구역 01번 랙', 'MP-20261204-0001');
    await page.getByRole('columnheader', { name: /Location/ }).first().waitFor();
    await page.screenshot({ path: path.join(screenshotDir, `receipt-create-location-${width}.png`), fullPage: width < 1280 });
    metrics.push({ screen: 'receipt-create', ...(await measure(page, width, '입고등록')) });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(300);
  await scrollGridTo(page, 'A-01 A구역 01번 랙', 'MP-20261204-0001');
  // 셀 더블클릭 → 편집기의 [코드 선택] → 위치 선택 도움창(구매자재 셀 도움창과 같은 방식)
  await page.getByText('A-01 A구역 01번 랙').first().dblclick();
  await page.getByRole('button', { name: '코드 선택' }).first().click();
  const locationDialog = page.getByRole('dialog');
  await locationDialog.getByText('C구역 01번 랙', { exact: true }).first().waitFor();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(screenshotDir, `location-picker-${width}.png`) });
    metrics.push({ screen: 'location-picker', ...(await measure(page, width, '위치 선택 도움창')) });
  }

  // 3) 가입고등록: 발주 불러오기 → 기본 위치 자동(A-01·B-02), 기본 위치가 없는 품목은 미지정
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${baseUrl}/materials/arrival/arrival-create`);
  try {
    await page.getByRole('button', { name: '발주 불러오기' }).click();
    const orderPicker = page.getByRole('dialog');
    await orderPicker.getByText('원재료 L', { exact: true }).first().waitFor();
    for (const name of ['원재료 L', '원재료 X', '원재료 AJ']) {
      await orderPicker.getByRole('row').filter({ hasText: name }).first().getByRole('checkbox').check();
    }
    await orderPicker.getByRole('button', { name: /선택 불러오기/ }).click();
    await page.getByText('원재료 AJ', { exact: true }).first().waitFor();
  } catch (error) {
    if (PROBE) {
      await page.screenshot({ path: path.join(screenshotDir, '_probe-arrival.png') });
      console.log('PROBE arrival unhandled:', [...unhandled], 'errors:', errors);
    }
    throw error;
  }
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    await scrollGridTo(page, 'A-01 A구역 01번 랙', 'PO-20261203-0002');
    await page.getByRole('columnheader', { name: /Location/ }).first().waitFor();
    await page.screenshot({ path: path.join(screenshotDir, `arrival-create-location-${width}.png`), fullPage: width < 1280 });
    metrics.push({ screen: 'arrival-create', ...(await measure(page, width, '가입고등록')) });
  }

  if (PROBE) {
    console.log('PROBE unhandled:', [...unhandled]);
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ metrics, unhandled: [...unhandled], errors }, null, 2));
if (errors.length) process.exitCode = 1;

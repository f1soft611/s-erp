import { mkdir, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// 11/30 공통 규칙(성공 토스트·메시지 단일 표시·서버 연결 실패 화면·창 안 오류)을 합성 데이터로 375/768/1280px에서 확인한다.
// 실제 DB를 쓰지 않는다. 출고의뢰등록·출고등록·출고의뢰별출고현황으로 구매자재 공통 구조를 대표해 확인한다.
const origin = 'http://127.0.0.1:4173';
const output = new URL('../../docs/result/20261130/purchase-messages-load-rules/screenshots/', import.meta.url);
const all = { read: true, create: true, update: true, delete: true };
const menus = [{
  menuId: 200, parentMenuId: null, name: '구매자재', path: '/materials',
  children: [{
    menuId: 201, parentMenuId: 200, name: '출고관리', path: '/materials/outbound',
    children: [
      { menuId: 202, parentMenuId: 201, name: '출고의뢰등록', path: '/materials/outbound/outbound-request-create', permissions: all },
      { menuId: 203, parentMenuId: 201, name: '출고등록', path: '/materials/outbound/outbound-create', permissions: all },
      { menuId: 204, parentMenuId: 201, name: '출고의뢰별출고현황', path: '/materials/outbound/outbound-request-status', permissions: { read: true, excel: true } },
    ],
  }],
}];

const candidate = (id, name, requestQty, outboundQty) => ({
  purchaseOutboundRequestDetailId: id, requestNo: 'MQ-20261124-0001', requestDt: '2026-11-24', requesterName: '구매 담당',
  requestDeptName: '생산지원팀', lineNo: id - 50, materialId: id + 100, materialCode: `M${id}`, materialName: name,
  materialSpec: '규격 A', unit: 'KG', requestQty, outboundQty, remainQty: requestQty - outboundQty,
  outRequestDt: '2026-11-25', warehouseId: 1, warehouseName: '자재창고', useTypeName: '생산', requestRemark: null,
});
const candidates = [candidate(51, '원재료 품목', 10, 4), candidate(52, '부재료 품목', 6, 0)];

const requestItem = {
  purchaseOutboundRequestId: 300, requestNo: 'MQ-20261124-0001', requestDt: '2026-11-24', requesterName: '구매 담당',
  requestDeptName: '생산지원팀', remark: '11월 4주차 불출', createdByName: '구매 담당', createdAt: '2026-11-24 09:00',
  updatedByName: null, updatedAt: null,
  details: [
    { purchaseOutboundRequestDetailId: 51, lineNo: 1, materialId: 151, materialCode: 'M51', materialName: '원재료 품목', materialSpec: '규격 A',
      unit: 'KG', requestQty: 10, outRequestDt: '2026-11-25', warehouseId: 1, warehouseName: '자재창고', useType: 'PRODUCTION',
      useTypeName: '생산', requestRemark: null, closeAt: 'N', outboundQty: 4 },
    { purchaseOutboundRequestDetailId: 52, lineNo: 2, materialId: 152, materialCode: 'M52', materialName: '부재료 품목', materialSpec: '규격 A',
      unit: 'KG', requestQty: 6, outRequestDt: '2026-11-25', warehouseId: 1, warehouseName: '자재창고', useType: 'PRODUCTION',
      useTypeName: '생산', requestRemark: null, closeAt: 'N', outboundQty: 0 },
  ],
};
const outboundItem = {
  purchaseOutboundId: 200, outboundNo: 'MO-20261125-0001', outboundDt: '2026-11-25', outbounderName: '구매 담당', useAt: 'Y',
  remark: null, createdByName: '구매 담당', createdAt: '2026-11-25 08:38', updatedByName: null, updatedAt: null,
  details: [{
    purchaseOutboundDetailId: 500, lineNo: 1, purchaseOutboundRequestDetailId: 51, requestNo: 'MQ-20261124-0001', requestLineNo: 1,
    materialId: 151, materialCode: 'M51', materialName: '원재료 품목', materialSpec: '규격 A', unit: 'KG', requestQty: 10,
    otherOutboundQty: 0, remainQty: 10, outboundQty: 4, outRequestDt: '2026-11-25', warehouseId: 1, warehouseName: '자재창고',
    useTypeName: '생산', closeAt: 'N', remark: null,
  }],
};
const statusRow = (detail, progress, outboundQty) => ({
  purchaseOutboundRequestId: 300, purchaseOutboundRequestDetailId: detail.purchaseOutboundRequestDetailId, requestNo: requestItem.requestNo,
  requestDt: requestItem.requestDt, requesterName: requestItem.requesterName, requestDeptName: requestItem.requestDeptName, status: 'ACTIVE',
  lineNo: detail.lineNo, materialCode: detail.materialCode, materialName: detail.materialName, materialSpec: detail.materialSpec,
  unit: 'KG', requestQty: detail.requestQty, outboundQty, remainQty: detail.requestQty - outboundQty, progress,
  outRequestDt: detail.outRequestDt, useType: 'PRODUCTION', useTypeName: '생산', closeAt: 'N', requestRemark: null,
});
const statusRows = [statusRow(requestItem.details[0], 'PARTIAL', 4), statusRow(requestItem.details[1], 'NONE', 0)];
const history = [{
  purchaseOutboundId: 200, outboundNo: 'MO-20261125-0001', outboundDt: '2026-11-25', outbounderName: '구매 담당', status: 'ACTIVE',
  requestLineNo: 1, materialCode: 'M51', materialName: '원재료 품목', outboundQty: 4, warehouseName: '자재창고', remark: null,
}];
const groups = [[11, 'PURCHASE_USE_TYPE', '사용용도']];
const items = { 11: [['PRODUCTION', '생산'], ['MAINTENANCE', '정비']] };

const policyRule = (places) => ({ places, trailingZeros: 'FIXED', rounding: 'HALF_UP' });
function apiResult(path, method) {
  if (path === '/api/v1/system/policies/grid-decimals') {
    return { item: { MATERIALS: { number: policyRule(0), decimal: policyRule(2), currency: policyRule(2) } } };
  }
  if (path === '/api/v1/menus/my') return { user: { userId: '1', name: '테스트 사용자', roles: [], roleName: 'USER' }, menus };
  if (path === '/api/v1/system/modules') {
    return { resultList: [{ moduleId: 5, moduleCode: 'MATERIALS', moduleNm: '구매자재', moduleUrl: '/materials', iconNm: 'ShoppingCart', useAt: 'Y' }] };
  }
  if (path === '/api/v1/menus/favorites') return { item: { folders: [], favorites: [] } };
  if (path === '/api/v1/common/system-date') return { today: '2026-11-25' };
  if (path.endsWith('/summary')) return { unreadCount: 0 };
  if (path === '/api/v1/co/master/warehouses') {
    return { resultList: [{ warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', deleteLockAt: 'N', disuseAt: 'N', useAt: 'Y',
      stockQtyDispAt: 'Y', stockIoAt: 'Y', safetyStockAlertAt: 'N', stockDefaultAt: 'N' }] };
  }
  if (path === '/api/v1/co/master/common-code/groups') {
    return { resultList: groups.map(([id, groupCode, groupNm], index) => ({ commonCodeGroupId: id, groupCode, groupNm, sortOrder: 100 + index, useAt: 'Y' })) };
  }
  const itemMatch = path.match(/^\/api\/v1\/co\/master\/common-code\/groups\/(\d+)\/items$/);
  if (itemMatch) {
    return { resultList: (items[Number(itemMatch[1])] ?? []).map(([itemCode, itemNm], index) => ({
      commonCodeItemId: index + 1, groupId: Number(itemMatch[1]), itemCode, itemNm, sortOrder: (index + 1) * 10, useAt: 'Y' })) };
  }
  if (path === '/api/v1/materials/outbound-candidates') return { resultList: candidates };
  if (path === '/api/v1/materials/outbounds' && method === 'POST') return { item: { ...outboundItem, outboundNo: 'MO-20261125-0002' } };
  if (path === '/api/v1/materials/outbounds/200') return { item: outboundItem };
  if (path === '/api/v1/materials/outbound-requests/300') return { item: requestItem };
  if (path === '/api/v1/materials/outbound-request-status') return { resultList: statusRows, resultCnt: statusRows.length };
  if (path === '/api/v1/materials/outbound-request-status/300/history') return { resultList: history, resultCnt: history.length };
  return { resultList: [] };
}


// failures: 경로 접두사 → 'abort'(서버 연결 실패) | 'error'(500 처리 오류)
let failures = {};
await mkdir(output, { recursive: true });
for (const name of await readdir(output)) {
  if (name.endsWith('.png')) await unlink(new URL(name, output));
}
const browser = await chromium.launch({ headless: true });
const results = [];
const check = (label, ok, detail = '') => { results.push([label, ok, detail]); };
try {
  for (const width of [375, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'test', userId: '1', accessToken: 'browser-test-only',
        refreshToken: 'browser-test-only', expiresAt: new Date(Date.now() + 3600000).toISOString() }));
    });
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const failure = Object.entries(failures).find(([prefix]) => path.startsWith(prefix))?.[1];
      if (failure === 'abort') { await route.abort('connectionrefused'); return; }
      if (failure === 'error') {
        await route.fulfill({ status: 500, contentType: 'application/json',
          body: JSON.stringify({ resultCode: '500', resultMessage: '서버 처리 오류가 발생했습니다.' }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ resultCode: '200', resultMessage: '성공', result: apiResult(path, request.method()) }) });
    });
    const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}.png`, output)), animations: 'disabled' });
    const tag = (label) => `[${width}px] ${label}`;
    const pageAlerts = () => page.locator('[role="region"][aria-label$="등록 내용"] [role="alert"]');
    const region = page.getByRole('region', { name: '자재출고 등록 내용' });
    const picker = page.getByRole('dialog', { name: '출고 대상 의뢰 품목 선택' });
    const pickerGrid = picker.getByRole('grid', { name: '출고 대상 의뢰 품목 목록' });
    const loadOneRow = async () => {
      await page.getByRole('button', { name: '의뢰 불러오기' }).click();
      await pickerGrid.getByLabel('51 행 선택').waitFor();
      await pickerGrid.getByLabel('51 행 선택').click();
      await picker.getByRole('button', { name: '선택 불러오기 (1)' }).click();
      await picker.waitFor({ state: 'hidden' });
      await page.getByRole('grid', { name: '자재출고 상세 목록' }).waitFor();
    };

    // ---- A. 여백 16px, 불러오기 후 저장 성공 -> 토스트 ----
    failures = {};
    await page.goto(`${origin}/materials/outbound/outbound-create`);
    await region.waitFor();
    const padding = await region.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.paddingLeft, s.paddingRight, s.paddingTop, s.paddingBottom];
    });
    check(tag('등록 화면 본문 여백 16px'), padding.every((v) => v === '16px'), padding.join('/'));
    await page.getByText(/의뢰 불러오기로 출고할 의뢰 품목을 담으세요/).waitFor();
    check(tag('빈 화면 안내 1개만 표시'), (await pageAlerts().count()) === 1);
    await loadOneRow();
    await page.getByRole('button', { name: '저장' }).click();
    const toast = page.locator('.MuiSnackbar-root').filter({ hasText: /자재출고를 등록했습니다/ });
    await toast.waitFor();
    const tb = await toast.boundingBox();
    check(tag('성공 토스트가 우측 하단에 표시'), tb.x + tb.width > width - 40 && tb.y + tb.height > 900 - 60 && tb.x >= 0,
      `x=${Math.round(tb.x)} y=${Math.round(tb.y)} w=${Math.round(tb.width)} h=${Math.round(tb.height)}`);
    check(tag('화면 안에 성공 Alert이 남지 않음'), (await region.getByText(/자재출고를 등록했습니다/).count()) === 0);
    await shot('A-success-toast');

    // ---- B. 저장 실패 -> 처리 오류 1개만, 토스트 없음 ----
    failures = {};
    await page.goto(`${origin}/materials/outbound/outbound-create`);
    await region.waitFor();
    await loadOneRow();
    failures = { '/api/v1/materials/outbounds': 'error' };
    await page.getByRole('button', { name: '저장' }).click();
    await region.getByText('서버 처리 오류가 발생했습니다.').waitFor();
    check(tag('저장 실패는 화면 안 메시지 1개만, 토스트 없음'),
      (await pageAlerts().count()) === 1 && (await page.locator('.MuiSnackbar-root').count()) === 0);
    await shot('B-save-error');

    // ---- C. 서버 연결 실패(첫 조회) -> 본문 오류 화면, 다른 메시지 없음 -> 다시 시도 ----
    failures = { '/api/v1/co/master/warehouses': 'abort', '/api/v1/common/system-date': 'abort' };
    await page.goto(`${origin}/materials/outbound/outbound-create`);
    const retry = page.getByRole('button', { name: '출고 등록 다시 불러오기' });
    await retry.waitFor();
    check(tag('연결 실패: 오류 화면 안내 문구 표시'), (await page.getByText(/서버에 연결하지 못했습니다/).count()) >= 1);
    // 헤더(제목·버튼)는 유지되고 본문(입력 영역)만 오류 화면으로 바뀐다.
    check(tag('연결 실패: 본문 입력 영역이 보이지 않고 헤더는 유지'), (await region.count()) === 0 && (await page.getByRole('button', { name: '저장' }).count()) >= 1);
    await shot('C-network-failure');
    failures = {};
    await retry.click();
    await page.getByRole('button', { name: '의뢰 불러오기' }).waitFor();
    check(tag('다시 시도 성공 후 이전 연결 실패 문구가 남지 않음'), (await page.getByText(/서버에 연결하지 못했습니다/).count()) === 0);

    // ---- D. 선택창 조회 실패 -> 창 안 Alert, 그리드와 좌우 경계 일치, 뒤 화면과 공유 안 함 ----
    failures = { '/api/v1/materials/outbound-candidates': 'error' };
    await page.getByRole('button', { name: '의뢰 불러오기' }).click();
    const dialogAlert = picker.locator('[role="alert"]').first();
    await dialogAlert.waitFor();
    const alertBox = await dialogAlert.boundingBox();
    const gridBox = await pickerGrid.boundingBox();
    check(tag('선택창 오류가 창 안에 표시되고 그리드와 좌우 경계가 같음'),
      Math.abs(alertBox.x - gridBox.x) <= 2 && Math.abs((alertBox.x + alertBox.width) - (gridBox.x + gridBox.width)) <= 2,
      `alert ${Math.round(alertBox.x)}~${Math.round(alertBox.x + alertBox.width)} grid ${Math.round(gridBox.x)}~${Math.round(gridBox.x + gridBox.width)}`);
    check(tag('선택창 오류가 뒤쪽 화면 메시지와 공유되지 않음'), (await region.getByText('서버 처리 오류가 발생했습니다.').count()) === 0);
    await shot('D-picker-error');
    await page.keyboard.press('Escape');
    failures = {};

    // ---- E. 현황: 첫 조회 성공 뒤 재조회 실패 -> 데이터 유지 + 상단 메시지 1개, 검색 결과 건수 안내 없음 ----
    failures = {};
    await page.goto(`${origin}/materials/outbound/outbound-request-status`);
    await page.getByText(/조회 결과 총 \d+건입니다/).waitFor();
    check(tag('현황 정상 조회 시 건수 안내 표시'), true);
    await shot('E-status-ok');
    failures = { '/api/v1/materials/outbound-request-status': 'error' };
    await page.getByRole('button', { name: '조회' }).first().click();
    await page.getByText('서버 처리 오류가 발생했습니다.').first().waitFor();
    check(tag('재조회 실패: 건수 안내가 사라지고 오류 1개만 표시'),
      (await page.getByText(/조회 결과/).count()) === 0 && (await page.locator('[role="alert"]').count()) === 1);
    check(tag('재조회 실패: 보던 목록은 유지'), (await page.getByRole('grid', { name: '출고의뢰별출고현황 목록' }).getByText('MQ-20261124-0001').count()) >= 1);
    await shot('E-status-requery-error');
    failures = {};

    // ---- F. 현황 첫 조회 연결 실패 -> 본문 오류 화면 ----
    failures = { '/api/v1/materials/outbound-request-status': 'abort' };
    await page.goto(`${origin}/materials/outbound/outbound-request-status`);
    await page.getByRole('button', { name: /다시 불러오기/ }).first().waitFor();
    check(tag('현황 첫 조회 연결 실패: 오류 화면'), (await page.getByText(/서버에 연결하지 못했습니다/).count()) >= 1);
    await shot('F-status-network-failure');
    failures = {};

    check(tag('페이지 오류 없음'), pageErrors.length === 0, pageErrors.join(' | '));
    await context.close();
  }
} finally {
  await browser.close();
}
let failed = 0;
for (const [label, ok, detail] of results) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed += 1;
}
process.exit(failed ? 1 : 0);

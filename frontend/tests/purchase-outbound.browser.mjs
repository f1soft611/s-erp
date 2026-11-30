import assert from 'node:assert/strict';
import { mkdir, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// 합성 데이터로 출고의뢰등록·출고등록(의뢰 불러오기, 저장)·출고의뢰별출고현황(목록, 상세 패널, 편집 다이얼로그)을
// 375/768/1280px에서 확인한다. 실제 DB를 쓰지 않는다.
const origin = 'http://127.0.0.1:4173';
const output = new URL('../../docs/result/20261124/purchase-outbound/screenshots/', import.meta.url);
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

function apiResult(path, method) {
  if (path === '/api/v1/menus/my') return { user: { userId: '1', name: '테스트 사용자', roles: [], roleName: 'USER' }, menus };
  if (path === '/api/v1/system/modules') {
    return { resultList: [{ moduleId: 5, moduleCode: 'MATERIALS', moduleNm: '구매자재', moduleUrl: '/materials', iconNm: 'ShoppingCart', useAt: 'Y' }] };
  }
  if (path === '/api/v1/menus/favorites') return { item: { folders: [], favorites: [] } };
  if (path === '/api/v1/common/system-date') return { today: '2026-11-25' };
  if (path.endsWith('/summary')) return { unreadCount: 0 };
  if (path === '/api/v1/co/master/warehouses') {
    return { resultList: [{ warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', deleteLockAt: 'N', disuseAt: 'N',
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

await mkdir(output, { recursive: true });
// 다시 찍을 때는 기존 PNG를 지우고 최종본만 남긴다.
for (const name of await readdir(output)) {
  if (name.endsWith('.png')) await unlink(new URL(name, output));
}
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [375, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    const posts = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'test', userId: '1', accessToken: 'browser-test-only',
        refreshToken: 'browser-test-only', expiresAt: new Date(Date.now() + 3600000).toISOString() }));
    });
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === 'POST') posts.push({ path, body: request.postDataJSON() });
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ resultCode: '200', resultMessage: '성공', result: apiResult(path, request.method()) }) });
    });
    const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}.png`, output)), animations: 'disabled' });
    const noHorizontalScroll = async (label) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 1, `${label}: horizontal overflow ${overflow}px at ${width}`);
    };

    // ---- 출고의뢰등록 ----
    await page.goto(`${origin}/materials/outbound/outbound-request-create`);
    await page.getByRole('button', { name: '저장' }).waitFor();
    await noHorizontalScroll('request-create');
    await shot('request-create');

    // ---- 출고등록 ----
    await page.goto(`${origin}/materials/outbound/outbound-create`);
    await page.getByText(/의뢰 불러오기로 출고할 의뢰 품목을 담으세요/).waitFor();
    await shot('outbound-empty');
    await page.getByRole('button', { name: '의뢰 불러오기' }).click();
    const picker = page.getByRole('dialog', { name: '출고 대상 의뢰 품목 선택' });
    const pickerGrid = picker.getByRole('grid', { name: '출고 대상 의뢰 품목 목록' });
    // 좁은 화면에서는 품목명 컬럼이 가로 가상화로 화면 밖이므로 항상 그려지는 행 선택 체크박스를 기다린다.
    await pickerGrid.getByLabel('51 행 선택').waitFor();
    await shot('outbound-picker');
    await pickerGrid.getByLabel('51 행 선택').click();
    await pickerGrid.getByLabel('52 행 선택').click();
    await picker.getByRole('button', { name: '선택 불러오기 (2)' }).click();
    await picker.waitFor({ state: 'hidden' });
    await page.getByRole('grid', { name: '자재출고 상세 목록' }).waitFor();
    await noHorizontalScroll('outbound-loaded');
    await shot('outbound-loaded');
    await page.getByRole('button', { name: '저장' }).click();
    await page.getByText(/출고번호: MO-20261125-0002/).waitFor();
    assert.equal(posts.length, 1);
    assert.equal(posts[0].path, '/api/v1/materials/outbounds');
    // 기본 출고량은 잔량(10-4=6, 6-0=6), 창고는 의뢰 창고(1)다.
    assert.deepEqual(posts[0].body.details.map((line) => [line.purchaseOutboundRequestDetailId, line.outboundQty, line.warehouseId]),
      [[51, 6, 1], [52, 6, 1]]);
    await shot('outbound-saved');

    // ---- 출고의뢰별출고현황 ----
    await page.goto(`${origin}/materials/outbound/outbound-request-status`);
    const grid = page.getByRole('grid', { name: '출고의뢰별출고현황 목록' });
    await grid.getByText('MQ-20261124-0001').first().waitFor();
    await noHorizontalScroll('status-list');
    await shot('status-list');

    // 병합 셀 위의 링크는 Playwright 클릭 가능성 검사에 걸리므로 사용자와 같은 좌표 클릭으로 연다.
    const linkBox = await grid.getByRole('button', { name: 'MQ-20261124-0001 상세 보기' }).first().boundingBox();
    await page.mouse.click(linkBox.x + linkBox.width / 2, linkBox.y + linkBox.height / 2);
    await page.getByText('의뢰번호: MQ-20261124-0001').waitFor();
    const historyTable = page.getByRole('table', { name: '출고 이력 목록' });
    await historyTable.waitFor();
    assert.match(await historyTable.innerText(), /MO-20261125-0001/);
    await shot('status-detail-panel');

    await historyTable.getByRole('button', { name: 'MO-20261125-0001 출고 보기' }).click();
    const outboundDialog = page.getByRole('dialog', { name: '자재출고 수정' });
    await outboundDialog.getByLabel('출고번호').waitFor();
    assert.equal(await outboundDialog.getByLabel('출고번호').inputValue(), 'MO-20261125-0001');
    assert.equal(await outboundDialog.getByRole('button', { name: '출고 취소' }).count(), 1);
    await shot('status-outbound-dialog');
    await outboundDialog.getByRole('button', { name: '취소', exact: true }).click();
    await outboundDialog.waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: '출고의뢰 더보기' }).click();
    await page.getByRole('menuitem', { name: '자세히보기' }).click();
    const requestDialog = page.getByRole('dialog', { name: '출고의뢰 상세보기' });
    await requestDialog.getByLabel('의뢰번호').waitFor();
    assert.equal(await requestDialog.getByLabel('의뢰번호').inputValue(), 'MQ-20261124-0001');
    await shot('status-request-dialog');

    assert.deepEqual(pageErrors, [], `page errors at ${width}`);
    await context.close();
  }
} finally {
  await browser.close();
}

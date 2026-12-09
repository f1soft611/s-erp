// 기초재고 화면 캡처(20261205_001). capture-warehouse-location.mjs와 같이 API는 가짜 응답(fixture)으로 대신한다.
// 실행: 4173에서 이 워크트리 dev 서버(`npm run dev -- --strictPort`)를 띄운 뒤 `node scripts/capture-stock-opening.mjs [--probe]`
// 상세만 확인할 때는 `--detail-only`와 `SCREENSHOT_DIR`로 범위·출력 경로를 지정한다.
// 결과: docs/result/20261205/opening-stock/screenshots/*.png, 표준출력에 치수·넘침 측정 JSON
import fs from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const openingShareCode = 'A'.repeat(22);
const openingShareHref = `${baseUrl}/s/${openingShareCode}`;
const screenshotDir = process.env.SCREENSHOT_DIR
  ? path.resolve(process.env.SCREENSHOT_DIR)
  : path.resolve(import.meta.dirname, '../../docs/result/20261205/opening-stock/screenshots');
const PROBE = process.argv.includes('--probe');
const DETAIL_ONLY = process.argv.includes('--detail-only');
const WIDTHS = [375, 768, 1280];
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const allPermissions = { read: true, create: true, update: true, delete: true, excel: true };

// ---- fixture 데이터(사양서 8절 계약) ----
const state = { wmsEnabled: true, saveMode: 'ok' };
const warehouseFlags = { deleteLockAt: 'N', disuseAt: 'N', useAt: 'Y', stockQtyDispAt: 'Y', stockIoAt: 'Y',
  safetyStockAlertAt: 'N', stockDefaultAt: 'Y' };
const warehouses = [
  { warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', warehouseType: 'MATERIALS', ...warehouseFlags },
  { warehouseId: 3, warehouseCode: '003', warehouseName: '제품창고', warehouseType: 'PRODUCTS', ...warehouseFlags },
];
const materials = {
  '000012': { materialId: 112, materialCode: '000012', materialName: '원재료 L', materialSpec: '25kg', unit: 'KG' },
  '000024': { materialId: 124, materialCode: '000024', materialName: '원재료 X', materialSpec: '10kg', unit: 'KG' },
  '000036': { materialId: 136, materialCode: '000036', materialName: '원재료 AJ', materialSpec: '1EA', unit: 'EA' },
};
const materialById = Object.fromEntries(Object.values(materials).map((m) => [m.materialId, m]));
const warehouseById = Object.fromEntries(warehouses.map((w) => [w.warehouseId, w]));
const zoneName = (code) => `${code[0]}구역 ${code.slice(2)}번 랙`;
const defaultLocation = { '1:112': 'A-01', '1:124': 'B-02' };

const detail = (id, openingId, lineNo, materialCode, warehouseId, locationCode, qty, mfg, exp, lot, remark = null) => ({
  stockOpeningDetailId: id, stockOpeningId: openingId, lineNo, materialId: materials[materialCode].materialId,
  materialCode, materialName: materials[materialCode].materialName, materialSpec: materials[materialCode].materialSpec,
  unit: materials[materialCode].unit, lotManagementAt: 'Y', warehouseId, warehouseName: warehouseById[warehouseId].warehouseName,
  locationCode, locationName: locationCode ? zoneName(locationCode) : '', openingQty: qty, manufactureDt: mfg,
  expireDt: exp, lotId: id + 9000, lotNo: lot, remark,
});
const openings = {
  701: { stockOpeningId: 701, openingNo: 'SB-20261205-0001', openingDt: '2026-12-05', useAt: 'Y', remark: '도입 시점 실사 재고',
    createdByName: '화면 검증',
    createdByProfileImage: "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2040%2040'%3E%3Crect%20width='40'%20height='40'%20rx='20'%20fill='%234f46e5'/%3E%3Ccircle%20cx='20'%20cy='15'%20r='7'%20fill='white'/%3E%3Cpath%20d='M7%2039c0-8%206-14%2013-14s13%206%2013%2014'%20fill='white'/%3E%3C/svg%3E",
    createdAt: '2026-12-05 09:10:11', updatedByName: null, updatedAt: null,
    details: [
      detail(7011, 701, 1, '000012', 1, 'A-01', 120, '2026-10-01', '2027-10-01', 'L-20261205-0001'),
      detail(7012, 701, 2, '000024', 1, 'B-02', 50.5, null, null, 'XT000024', '실사'),
    ] },
  702: { stockOpeningId: 702, openingNo: 'SB-20261205-0002', openingDt: '2026-12-01', useAt: 'Y', remark: null,
    createdByName: '화면 검증', createdAt: '2026-12-05 09:30:00', updatedByName: null, updatedAt: null,
    details: [detail(7021, 702, 1, '000036', 3, '', 300, '2026-11-20', '2027-11-20', 'L-20261205-0002')] },
  703: { stockOpeningId: 703, openingNo: 'SB-20261201-0001', openingDt: '2026-12-01', useAt: 'N', remark: '잘못 입력하여 취소',
    createdByName: '화면 검증', createdAt: '2026-12-01 10:00:00', updatedByName: null, updatedAt: null,
    details: [detail(7031, 703, 1, '000012', 1, 'A-01', 10, null, null, 'L-20261201-0001')] },
};
const statusRows = (opening) => opening.details.map((d) => ({
  stockOpeningId: opening.stockOpeningId, stockOpeningDetailId: d.stockOpeningDetailId, openingNo: opening.openingNo,
  openingDt: opening.openingDt, useAt: opening.useAt, lineNo: d.lineNo, warehouseName: d.warehouseName,
  locationCode: d.locationCode, locationName: d.locationName, materialCode: d.materialCode, materialName: d.materialName,
  materialSpec: d.materialSpec, unit: d.unit, lotNo: d.lotNo, manufactureDt: d.manufactureDt, expireDt: d.expireDt,
  openingQty: d.openingQty, remark: d.remark, createdByName: opening.createdByName, createdAt: opening.createdAt,
}));

const unhandled = new Set();
const errors = [];
const requests = [];

function menusFor() {
  const leaf = (id, parent, name, p) => ({ menuId: id, parentMenuId: parent, name, path: p, permissions: allPermissions });
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 10, name: '재고관리', path: '/stock', icon: 'Inventory', children: [
      { menuId: 13, parentMenuId: 10, name: '입고관리', path: '/materials/receipt', children: [
        leaf(14, 13, '입고등록', '/materials/receipt/receipt-create'),
        leaf(15, 13, '입고현황', '/materials/receipt/receipt-status'),
      ] },
      { menuId: 20, parentMenuId: 10, name: '출고관리', path: '/materials/outbound', children: [
        leaf(21, 20, '출고등록', '/materials/outbound/outbound-create'),
        leaf(22, 20, '출고현황', '/materials/outbound/outbound-request-status'),
      ] },
      { menuId: 30, parentMenuId: 10, name: '재고관리', path: '/stock/stock', children: [
        leaf(31, 30, '기초재고등록', '/stock/opening-create'),
        leaf(32, 30, '기초재고현황', '/stock/opening-status'),
      ] },
    ] }],
  };
}

function validateImportRow(row) {
  const rowErrors = [];
  const warehouse = warehouses.find((w) => w.warehouseCode === row.warehouseCode);
  const material = materials[row.materialCode];
  if (!warehouse) rowErrors.push(`창고코드를 찾을 수 없습니다: ${row.warehouseCode}`);
  if (!material) rowErrors.push(`품목코드를 찾을 수 없습니다: ${row.materialCode}`);
  const wanted = (row.locationCode || '').trim();
  let locationCode = '';
  if (state.wmsEnabled && warehouse && material) {
    locationCode = wanted || defaultLocation[`${warehouse.warehouseId}:${material.materialId}`] || '';
  }
  return {
    sourceRowNumber: row.sourceRowNumber, materialId: material?.materialId ?? null, materialCode: material?.materialCode ?? '',
    materialName: material?.materialName ?? '', materialSpec: material?.materialSpec ?? '', unit: material?.unit ?? '',
    lotManagementAt: 'Y', warehouseId: warehouse?.warehouseId ?? null, warehouseCode: warehouse?.warehouseCode ?? '',
    warehouseName: warehouse?.warehouseName ?? '', locationCode, errors: rowErrors,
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
    if (p.startsWith('/api/v1/stock/openings')) requests.push(`${method} ${p}${url.search}`);
    if (p === '/api/v1/menus/my') {
      result = menusFor();
    } else if (p === '/api/v1/system/modules') {
      result = { resultList: [
        { moduleId: 2, moduleCode: 'STOCK', moduleNm: '재고관리', iconNm: 'Inventory', moduleUrl: '/stock', sortOrder: 2, useAt: 'Y' },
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
    } else if (p === '/api/v1/common/system-date') {
      result = { today: '2026-12-05' };
    } else if (p === '/api/v1/system/policies/grid-decimals') {
      const rule = (places) => ({ places, trailingZeros: 'AUTO', rounding: 'HALF_UP' });
      const module = { number: rule(3), decimal: rule(2), currency: rule(0) };
      result = { item: { COMMON: module, MATERIALS: module, QUALITY: module } };
    } else if (p === '/api/v1/co/master/warehouses') {
      result = { resultList: warehouses };
    } else if (p === '/api/v1/co/master/locations/defaults') {
      result = { wmsEnabled: state.wmsEnabled, defaults: state.wmsEnabled ? [
        { warehouseId: 1, materialId: 112, locationCode: 'A-01', locationName: zoneName('A-01') },
        { warehouseId: 1, materialId: 124, locationCode: 'B-02', locationName: zoneName('B-02') },
      ] : [] };
    } else if (p === '/api/v1/stock/openings/validate-import' && method === 'POST') {
      result = { resultList: JSON.parse(request.postData() || '[]').map(validateImportRow) };
    } else if (p === '/api/v1/stock/openings' && method === 'POST') {
      if (state.saveMode === 'conflict') {
        await routeRef.fulfill({ status: 409, headers: cors,
          json: { resultCode: '409', resultMessage: 'LOT 약어가 설정되지 않은 품목입니다. 품목 LOT 설정을 확인해 주세요: 000012' } });
        return;
      }
      const payload = JSON.parse(request.postData() || '{}');
      const item = { stockOpeningId: 704, openingNo: 'SB-20261205-0003', openingDt: payload.openingDt, useAt: 'Y',
        remark: payload.remark, createdByName: '화면 검증', createdAt: '2026-12-05 10:00:00',
        details: payload.details.map((d, index) => {
          const m = materialById[d.materialId];
          const code = d.locationCode;
          return { stockOpeningDetailId: 7040 + index, stockOpeningId: 704, lineNo: index + 1, materialId: d.materialId,
            materialCode: m.materialCode, materialName: m.materialName, materialSpec: m.materialSpec, unit: m.unit,
            warehouseId: d.warehouseId, warehouseName: warehouseById[d.warehouseId].warehouseName, locationCode: code,
            locationName: code ? zoneName(code) : '', openingQty: d.openingQty, manufactureDt: d.manufactureDt,
            expireDt: d.manufactureDt ? '2027-10-01' : null, lotNo: d.manufactureDt ? `L-20261205-010${index}` : `XT${m.materialCode}`,
            remark: d.remark };
        }) };
      result = { item };
    } else if (p === '/api/v1/stock/openings' && method === 'GET') {
      const status = url.searchParams.get('status') || 'ACTIVE';
      const list = Object.values(openings).filter((o) => status === 'ALL' || (status === 'CANCELED' ? o.useAt === 'N' : o.useAt === 'Y'));
      result = { resultList: list.flatMap(statusRows) };
    } else if (/^\/api\/v1\/stock\/openings\/\d+$/.test(p) && method === 'GET') {
      result = { item: openings[Number(p.split('/').pop())] };
    } else if (p === `/api/v1/common/short-links/${openingShareCode}`) {
      result = { item: {
        contentType: 'STOCK_OPENING',
        contentId: 701,
        destination: '/stock/opening-status?openingId=701',
      } };
    } else if (p === '/api/v1/common/comments') {
      const ownerType = url.searchParams.get('ownerType');
      const beforeCommentId = Number(url.searchParams.get('beforeCommentId'));
      if (ownerType === 'STOCK_OPENING') {
        commentRequests.push(url.search);
        const openingComments = [
          { commentId: 704, content: '<p>최근 댓글 3</p>', writerName: '화면 검증', createdAt: '2026-12-05 09:23:00' },
          { commentId: 703, content: '<p>최근 댓글 2</p>', writerName: '화면 검증', createdAt: '2026-12-05 09:22:00' },
          { commentId: 702, content: '<p>최근 댓글 1</p>', writerName: '화면 검증', createdAt: '2026-12-05 09:21:00' },
          { commentId: 701, content: `<p>${openingShareHref}</p>`, writerName: '화면 검증', createdAt: '2026-12-05 09:20:00' },
        ];
        const comments = beforeCommentId
          ? openingComments.filter((comment) => comment.commentId < beforeCommentId).slice(0, 3)
          : openingComments.slice(0, 3);
        result = {
          comments,
          hasPrevious: beforeCommentId === 0,
          nextBeforeCommentId: beforeCommentId === 0 ? 702 : null,
          resultCnt: openingComments.length,
        };
      } else {
        result = { comments: [], hasPrevious: false, resultCnt: 0 };
      }
    } else if (p === '/api/v1/common/comments/mention-users') {
      result = { resultList: [] };
    } else if (/\/api\/v1\/system\/history\/change\/documents\//.test(p)) {
      result = { resultList: [], resultCnt: 0 };
    } else {
      unhandled.add(`${method} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}

async function buildWorkbook() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('기초재고');
  sheet.addRow(['창고코드', 'Location코드', '품목코드', '수량', '제조일', '비고']);
  sheet.addRow(['001', 'A-01', '000012', '100', '2026-10-01', '']);
  sheet.addRow(['001', '', '000024', '50.5', '', '실사']);
  sheet.addRow(['003', '', '000036', 'abc', '', '']);
  sheet.addRow(['003', '', '000999', '10', '', '']);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const metrics = [];
const layout = [];
const commentRequests = [];
const shot = async (page, name, width, full = false) => {
  await page.screenshot({ path: path.join(screenshotDir, `${name}-${width}.png`), fullPage: full && width < 1280 });
};
async function overflow(page, screen, width) {
  const m = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth }));
  metrics.push({ screen, width, scrollWidth: m.scrollWidth, overflow: m.scrollWidth > width + 1 });
}
async function rects(page) {
  return page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const out = (el) => !el.closest('.MuiSnackbar-root,.MuiDialog-root,.MuiPopover-root,header,nav');
    const alerts = [...document.querySelectorAll('.MuiAlert-root')].filter(out);
    const papers = [...document.querySelectorAll('.MuiPaper-outlined')].filter(out);
    return { alert: r(alerts[0]), paper0: r(papers[0]), paper1: r(papers[1]) };
  });
}
async function probe(page, name) {
  if (!PROBE) return;
  await page.screenshot({ path: path.join(screenshotDir, `_probe-${name}.png`) });
  console.log('PROBE', name, [...unhandled], errors);
}
const cellInput = (scope, label) => scope.locator(`[aria-label="${label}"]`).locator('xpath=descendant-or-self::input');
const clickSave = (page) => page.getByRole('button', { name: '저장' }).first().click();

async function scrollGridTo(page, text, anchorText) {
  if (await page.getByText(text).first().isVisible().catch(() => false)) return true;
  await page.getByText(anchorText, { exact: true }).first().click();
  for (let step = 0; step < 30; step += 1) {
    if (await page.getByText(text).first().isVisible().catch(() => false)) return true;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
  }
  return false;
}

async function scrollGridToHeader(page, headerName, anchorText) {
  const inView = () => page.evaluate((name) => {
    const header = [...document.querySelectorAll('[role="columnheader"]')].find((el) => el.textContent?.includes(name));
    if (!header) return false;
    const b = header.getBoundingClientRect();
    return b.left >= 0 && b.right <= innerWidth - 4;
  }, headerName);
  if (await inView()) return true;
  await page.getByText(anchorText, { exact: true }).first().click();
  for (let step = 0; step < 40; step += 1) {
    if (await inView()) { await page.waitForTimeout(200); return true; }
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
  }
  return false;
}

async function createFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  state.wmsEnabled = true;
  state.saveMode = 'ok';
  await page.goto(`${baseUrl}/stock/opening-create`);
  await page.getByText('기초재고 기본정보').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '2026-12-05'));
  await page.waitForTimeout(300);
  await shot(page, 'create-initial', width, true);
  await overflow(page, 'create-initial', width);
  layout.push({ screen: 'opening-create 안내', width, ...(await rects(page)) });

  // 입력 검증 오류: 빈 행을 추가하고 저장
  await page.getByRole('button', { name: '행 추가' }).click();
  await page.waitForTimeout(300);
  await clickSave(page);
  await page.locator('.MuiAlert-root li').first().waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-validation', width, true);
  await overflow(page, 'create-validation', width);
  layout.push({ screen: 'opening-create 입력검증', width, ...(await rects(page)) });

  // 엑셀 가져오기: 로컬 오류 → 서버 오류 혼합 → 정상
  await page.goto(`${baseUrl}/stock/opening-create`);
  await page.getByText('기초재고 기본정보').waitFor();
  await page.getByRole('button', { name: '엑셀 업로드' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('엑셀 기초재고 업로드').waitFor();
  await page.waitForTimeout(200);
  await shot(page, 'import-empty', width);
  await page.setInputFiles('input[aria-label="엑셀 파일 선택"]', {
    name: 'opening.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: await buildWorkbook(),
  });
  await cellInput(dialog, '4행 수량').waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'import-local-error', width);
  await overflow(page, 'import-local-error', width);
  await cellInput(dialog, '4행 수량').fill('30');
  await dialog.getByRole('button', { name: '검증' }).click();
  await dialog.getByText('품목코드를 찾을 수 없습니다').first().waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'import-server-error', width);
  await overflow(page, 'import-server-error', width);
  const stageDisabled = await dialog.getByRole('button', { name: '그리드에 추가' }).isDisabled();
  metrics.push({ screen: 'import-server-error', width, stageDisabled });
  await cellInput(dialog, '5행 품목코드').fill('000012');
  await cellInput(dialog, '5행 창고코드').fill('003');
  await dialog.getByRole('button', { name: '검증' }).click();
  await dialog.getByText('검증 완료').waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'import-verified', width);
  await dialog.getByRole('button', { name: '그리드에 추가' }).click();
  await page.getByText('원재료 AJ', { exact: true }).first().waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'create-rows', width, true);
  await overflow(page, 'create-rows', width);

  // 서버 오류(409), 이어서 저장 성공
  state.saveMode = 'conflict';
  await clickSave(page);
  await page.getByText('LOT 약어가 설정되지 않은 품목입니다').waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-server-error', width, true);
  await overflow(page, 'create-server-error', width);
  layout.push({ screen: 'opening-create 서버오류', width, ...(await rects(page)) });
  state.saveMode = 'ok';
  await clickSave(page);
  await page.getByText('기초재고를 등록했습니다. 문서번호: SB-20261205-0003').waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-saved-toast', width, true);
  await overflow(page, 'create-saved-toast', width);
  layout.push({ screen: 'opening-create 저장후', width, ...(await rects(page)) });
  const reached = await scrollGridToHeader(page, 'LOT번호', '000012').catch(() => false);
  metrics.push({ screen: 'create-saved-lot', width, lotCellVisible: reached });
  await shot(page, 'create-saved-lot', width, true);
}

async function statusFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${baseUrl}/stock/opening-status`);
  await page.getByText('SB-20261205-0001', { exact: true }).first().waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'status-list', width, true);
  await overflow(page, 'status-list', width);
  layout.push({ screen: 'opening-status 목록', width, ...(await rects(page)) });
  const chipText = await page.evaluate(() => [...document.querySelectorAll('.MuiChip-root')].map((c) => c.textContent));
  metrics.push({ screen: 'status-chips', width, chips: chipText });

  // 상세 검색 열기: 기준일(기간) 필수 조건 칩과 상태 칩이 해제 불가인지 확인
  await page.getByRole('button', { name: '상세 검색 열기' }).click();
  await page.waitForTimeout(500);
  await shot(page, 'status-search-detail', width);
  await overflow(page, 'status-search-detail', width);
  const removable = await page.evaluate(() => [...document.querySelectorAll('[aria-label$="검색 조건 제거"]')].map((el) => el.getAttribute('aria-label')));
  const chipsOpen = await page.evaluate(() => [...document.querySelectorAll('[aria-label="적용된 상세 검색 조건"] .MuiChip-root')].map((c) => c.textContent));
  metrics.push({ screen: 'status-search-chips', width, chipsOpen, removable });
  await page.getByRole('button', { name: '상세 검색 닫기' }).first().click().catch(() => {});
  await page.waitForTimeout(300);

  // 행 클릭만으로는 상세가 열리는지 확인(번호 링크 외 셀)
  await page.getByText('자재창고', { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(400);
  const openedByRowClick = await page.getByText('기초재고 상세', { exact: true }).first().isVisible().catch(() => false);
  metrics.push({ screen: 'status-row-click-opens-detail', width, openedByRowClick });

  await page.getByRole('button', { name: 'SB-20261205-0001 상세 보기' }).first().click();
  await page.getByLabel('기초재고 요약').waitFor();
  await page.waitForTimeout(500);
  await shot(page, 'status-detail', width);
  await overflow(page, 'status-detail', width);
  await page.getByRole('button', { name: '기초재고 더보기' }).click();
  await page.getByRole('menuitem', { name: '이력보기' }).waitFor();
  await page.waitForTimeout(200);
  await shot(page, 'status-detail-menu', width);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.getByText(/댓글/).first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await shot(page, 'status-detail-comments', width);
  await page.getByRole('button', { name: '기초재고 더보기' }).click();
  await page.getByRole('menuitem', { name: '이력보기' }).click();
  await page.getByRole('dialog').getByText('변경 이력').first().waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'status-history', width);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '기초재고 더보기' }).click();
  await page.getByRole('menuitem', { name: '수정' }).click();
  await page.getByText('기초재고 수정', { exact: true }).waitFor();
  await page.getByText('원재료 L', { exact: true }).first().waitFor();
  await page.waitForTimeout(600);
  await shot(page, 'status-edit', width);
  await overflow(page, 'status-edit', width);
  layout.push({ screen: 'opening-status 수정창', width, ...(await rects(page)) });
  const editHint = await page.getByText(/저장된 행의 품목·제조일은 바꿀 수 없습니다/).first().isVisible().catch(() => false);
  metrics.push({ screen: 'status-edit-hint', width, editHint });
}

async function detailFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  const commentRequestStart = commentRequests.length;
  await page.goto(`${baseUrl}/stock/opening-status`);
  await page.getByText('SB-20261205-0001', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'SB-20261205-0001 상세 보기' }).first().click();
  const table = page.getByRole('table', { name: '기초재고 품목 목록' });
  await table.waitFor();
  await page.waitForTimeout(500);
  await shot(page, 'status-detail', width);
  await overflow(page, 'status-detail', width);
  const layout = await table.evaluate((element) => {
    const container = element.parentElement;
    const headers = [...element.querySelectorAll('thead th')];
    const firstRow = element.querySelector('tbody tr');
    const cells = firstRow ? [...firstRow.querySelectorAll('td')] : [];
    return {
      width: element.clientWidth,
      containerWidth: container?.clientWidth ?? 0,
      containerScrollWidth: container?.scrollWidth ?? 0,
      height: element.clientHeight,
      bodyRowCount: element.querySelectorAll('tbody tr').length,
      headerAlignments: headers.map((cell) => getComputedStyle(cell).textAlign),
      firstRowAlignments: cells.map((cell) => getComputedStyle(cell).textAlign),
    };
  });
  const profileImage = page.locator('img[alt="화면 검증"]').first();
  const profileImageCount = await page.locator('img[alt="화면 검증"]').count();
  const profileImageLoaded = profileImageCount > 0
    ? await profileImage.evaluate((image) => image.complete && image.naturalWidth > 0)
    : false;
  metrics.push({ screen: 'status-detail-table', width, profileImageCount, profileImageLoaded, ...layout });
  const previousCommentsButton = page.getByRole('button', { name: '이전 댓글 보기 (1)' });
  await previousCommentsButton.waitFor();
  await shot(page, 'status-detail-comments-before', width);
  metrics.push({
    screen: 'status-detail-previous-comments-button',
    width,
    visible: await previousCommentsButton.isVisible(),
  });
  await previousCommentsButton.click();
  await page.getByText(openingShareHref, { exact: true }).waitFor();
  metrics.push({
    screen: 'status-detail-previous-comments-loaded',
    width,
    requests: commentRequests.slice(commentRequestStart)
      .filter((request) => request.includes('beforeCommentId=')).length,
    buttonHidden: await page.getByRole('button', { name: /이전 댓글 보기/ }).count() === 0,
  });
  const previewCard = page.getByRole('link', { name: /SB-20261205-0001/ });
  await previewCard.waitFor();
  await previewCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  metrics.push({ screen: 'status-detail-comment-preview', width, cardCount: await previewCard.count() });
  await shot(page, 'status-detail-comments', width);
  await overflow(page, 'status-detail-comments', width);
}

async function referenceFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${baseUrl}/materials/receipt/receipt-create`);
  await page.waitForTimeout(1500);
  const button = page.getByRole('button', { name: '저장' }).first();
  if (await button.isEnabled().catch(() => false)) {
    await button.click();
    await page.waitForTimeout(500);
  }
  await shot(page, 'ref-receipt-create', width);
  layout.push({ screen: 'ref receipt-create', width, ...(await rects(page)) });
  await page.goto(`${baseUrl}/materials/receipt/receipt-status`);
  await page.waitForTimeout(2000);
  await shot(page, 'ref-receipt-status', width);
  layout.push({ screen: 'ref receipt-status', width, ...(await rects(page)) });
}

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
let failure = null;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', (dialog) => { void dialog.accept(); });
  if (PROBE) {
    page.on('console', (message) => {
      if (message.type() === 'error') console.log('console.error:', message.text());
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

  for (const width of WIDTHS) {
    const flows = DETAIL_ONLY
      ? [['detail', detailFlow]]
      : [['create', createFlow], ['status', statusFlow], ['reference', referenceFlow]];
    for (const [label, flow] of flows) {
      try {
        await flow(page, width);
      } catch (error) {
        errors.push(`${label}@${width}: ${error.message.split('\n')[0]}`);
        await probe(page, `${label}-${width}`);
      }
    }
  }

  if (!DETAIL_ONLY) {
    // 필수 조건 칩(기준일·상태)은 해제할 수 없어야 한다
    try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/stock/opening-status`);
    await page.getByText('SB-20261205-0001', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: '상세 검색 열기' }).click();
    const chipsBox = page.locator('[aria-label="적용된 상세 검색 조건"]');
    await chipsBox.waitFor();
    const read = () => chipsBox.locator('.MuiChip-root').allTextContents();
    const before = await read();
    const deleteIcons = await chipsBox.locator('.MuiChip-deleteIcon').count();
    const deleteIconDisabled = await chipsBox.locator('.MuiChip-root').evaluateAll((els) => els.map((el) => el.classList.contains('Mui-disabled')));
    await chipsBox.locator('.MuiChip-deleteIcon').first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(300);
    const afterDateClick = await read();
    await chipsBox.locator('.MuiChip-deleteIcon').last().click({ force: true }).catch(() => {});
    await page.waitForTimeout(300);
    const afterStatusClick = await read();
    metrics.push({ screen: 'status-required-chips', before, deleteIcons, deleteIconDisabled, afterDateClick, afterStatusClick });
    } catch (error) {
      errors.push(`chips: ${error.message.split(String.fromCharCode(10))[0]}`);
      await probe(page, 'chips');
    }

    // WMS 꺼짐: Location 열 숨김
    try {
    state.wmsEnabled = false;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/stock/opening-create`);
    await page.getByText('기초재고 기본정보').waitFor();
    await page.getByRole('button', { name: '엑셀 업로드' }).click();
    const dialog = page.getByRole('dialog');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('기초재고');
    sheet.addRow(['창고코드', 'Location코드', '품목코드', '수량', '제조일', '비고']);
    sheet.addRow(['001', 'A-01', '000012', '100', '2026-10-01', '']);
    await page.setInputFiles('input[aria-label="엑셀 파일 선택"]', {
      name: 'opening-wms-off.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
    await cellInput(dialog, '2행 수량').waitFor();
    await dialog.getByRole('button', { name: '검증' }).click();
    await dialog.getByText('검증 완료').waitFor();
    await dialog.getByRole('button', { name: '그리드에 추가' }).click();
    await page.getByText('원재료 L', { exact: true }).first().waitFor();
    await page.waitForTimeout(500);
    const headers = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((el) => el.textContent?.trim()));
    metrics.push({ screen: 'wms-off', locationHeaderPresent: headers.some((h) => h?.includes('Location')), headers });
    await shot(page, 'create-wms-off', 1280);
    } catch (error) {
      errors.push(`wms-off: ${error.message.split('\n')[0]}`);
      await probe(page, 'wms-off');
    }
  }
} catch (error) {
  failure = error;
} finally {
  await browser.close();
}
console.log(JSON.stringify({ metrics, layout, requests, commentRequests, unhandled: [...unhandled], errors }, null, 2));
if (failure) console.error(failure);
if (errors.length || failure) process.exitCode = 1;

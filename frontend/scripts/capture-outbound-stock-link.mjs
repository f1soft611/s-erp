// 출고(MO) 재고 연결 화면 캡처(20261205_002). capture-stock-opening.mjs와 같이 API는 가짜 응답(fixture)으로 대신한다.
// 실행: 4173에서 이 워크트리 dev 서버(`npm run dev -- --strictPort`)를 띄운 뒤 `node scripts/capture-outbound-stock-link.mjs [--probe]`
// 결과: docs/result/20261205/outbound-stock-link/screenshots/*.png, 표준출력에 치수·넘침 측정 JSON
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261205/outbound-stock-link/screenshots');
const PROBE = process.argv.includes('--probe');
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [375, 768, 1280];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const allPermissions = { read: true, create: true, update: true, delete: true, excel: true };
const STOCK_SHORT_MESSAGE = '재고가 부족하여 처리할 수 없습니다. 이미 출고·사용된 재고가 있는지 확인해 주세요.';

// ---- fixture 데이터(사양서 5절 계약) ----
const state = { wmsEnabled: true, saveMode: 'ok' };
const warehouseFlags = { deleteLockAt: 'N', disuseAt: 'N', useAt: 'Y', stockQtyDispAt: 'Y', stockIoAt: 'Y',
  safetyStockAlertAt: 'N', stockDefaultAt: 'Y' };
const warehouses = [
  { warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', warehouseType: 'MATERIALS', ...warehouseFlags },
  { warehouseId: 3, warehouseCode: '003', warehouseName: '제품창고', warehouseType: 'PRODUCTS', ...warehouseFlags },
];
const zoneName = (code) => `${code[0]}구역 ${code.slice(2)}번 랙`;

const lot = (lotId, lotNo, materialId, locationCode, stockQty, manufactureDt, expireDt, receiptDt) => (
  { lotId, lotNo, materialId, warehouseId: 1, locationCode, stockQty, manufactureDt, expireDt, receiptDt });
const lots = [
  lot(9101, 'L-20261101-0001', 112, 'A-01', 60, '2026-10-01', '2027-03-01', '2026-11-01'),
  lot(9102, 'L-20261105-0002', 112, 'A-01', 50, '2026-10-05', '2027-06-01', '2026-11-05'),
  lot(9103, 'L-20261110-0003', 112, 'B-02', 80, '2026-10-10', '2027-09-01', '2026-11-10'),
  lot(9104, 'L-20261102-0004', 124, 'B-02', 100, null, '2027-05-01', '2026-11-02'),
  lot(9105, 'L-20261120-0005', 124, 'B-02', 60, null, '2027-09-01', '2026-11-20'),
  lot(9106, 'L-20261103-0006', 136, 'C-01', 20, '2026-09-10', '2027-01-10', '2026-11-03'),
];
const fefo = (list) => [...list].sort((a, b) => (a.expireDt ?? '9999').localeCompare(b.expireDt ?? '9999')
  || (a.receiptDt ?? '').localeCompare(b.receiptDt ?? '') || a.lotId - b.lotId);
const lotsFor = (materialId, locationCode) => fefo(lots.filter((l) => l.materialId === materialId
  && (!locationCode || l.locationCode === locationCode)))
  .map((l) => ({ ...l, locationCode: state.wmsEnabled ? l.locationCode : '' }));

const candidate = (id, requestNo, lineNo, materialId, code, name, requestQty, outboundQty, warehouseId) => ({
  purchaseOutboundRequestDetailId: id, requestNo, requestDt: '2026-12-03', requesterName: '현장 담당', requestDeptName: '생산1팀',
  lineNo, materialId, materialCode: code, materialName: name, materialSpec: materialId === 136 ? '1EA' : '25kg',
  unit: materialId === 136 ? 'EA' : 'KG', requestQty, outboundQty, remainQty: requestQty - outboundQty,
  outRequestDt: '2026-12-04', warehouseId, warehouseName: warehouseId ? '자재창고' : null, useTypeName: '생산', requestRemark: null,
});
const candidates = [
  candidate(51, 'MQ-20261203-0001', 1, 112, '000012', '원재료 L', 200, 50, 1),
  candidate(52, 'MQ-20261203-0001', 2, 124, '000024', '원재료 X', 40, 0, 1),
  candidate(53, 'MQ-20261204-0002', 1, 136, '000036', '원재료 AJ', 30, 0, 1),
  candidate(54, 'MQ-20261204-0003', 1, 148, '000048', '부재료 Q', 12, 0, null),
];
const candidateById = Object.fromEntries(candidates.map((c) => [c.purchaseOutboundRequestDetailId, c]));

function suggestion(url) {
  const requestDetailId = Number(url.searchParams.get('requestDetailId'));
  const c = candidateById[requestDetailId];
  const requestedQty = url.searchParams.get('qty') ? Number(url.searchParams.get('qty')) : c.remainQty;
  let left = requestedQty;
  const rows = [];
  for (const l of lotsFor(c.materialId)) {
    if (left <= 0) break;
    const take = Math.min(left, l.stockQty);
    rows.push({ lotId: l.lotId, lotNo: l.lotNo, locationCode: l.locationCode, outboundQty: take, stockQty: l.stockQty,
      manufactureDt: l.manufactureDt, expireDt: l.expireDt });
    left -= take;
  }
  return { purchaseOutboundRequestDetailId: requestDetailId, materialId: c.materialId, warehouseId: 1, requestedQty,
    suggestedQty: requestedQty - left, shortageQty: left, rows };
}

const requestDetail = (c, outboundQty, extra = {}) => ({
  purchaseOutboundRequestDetailId: c.purchaseOutboundRequestDetailId, lineNo: c.lineNo, materialId: c.materialId,
  materialCode: c.materialCode, materialName: c.materialName, materialSpec: c.materialSpec, unit: c.unit,
  requestQty: c.requestQty, outRequestDt: c.outRequestDt, warehouseId: 1, warehouseName: '자재창고', useType: 'PRODUCTION',
  useTypeName: '생산', requestRemark: null, closeAt: 'N', outboundQty, ...extra,
});
const requestItem = {
  purchaseOutboundRequestId: 300, requestNo: 'MQ-20261203-0001', requestDt: '2026-12-03', requesterName: '현장 담당',
  requestDeptName: '생산1팀', remark: '12월 1주차 불출', createdByName: '현장 담당', createdAt: '2026-12-03 09:00:00',
  updatedByName: null, updatedAt: null,
  details: [requestDetail(candidates[0], 110), requestDetail(candidates[1], 40)],
};
const outboundDetail = (id, lineNo, c, qty, l) => ({
  purchaseOutboundDetailId: id, lineNo, purchaseOutboundRequestDetailId: c.purchaseOutboundRequestDetailId,
  requestNo: c.requestNo, requestLineNo: c.lineNo, materialId: c.materialId, materialCode: c.materialCode,
  materialName: c.materialName, materialSpec: c.materialSpec, unit: c.unit, requestQty: c.requestQty, otherOutboundQty: 0,
  remainQty: c.requestQty, outboundQty: qty, outRequestDt: c.outRequestDt, warehouseId: 1, warehouseName: '자재창고',
  useTypeName: '생산', closeAt: 'N', remark: null,
  locationCode: l ? l.locationCode : null, lotId: l ? l.lotId : null, lotNo: l ? l.lotNo : null,
});
const outboundItem = {
  purchaseOutboundId: 200, outboundNo: 'MO-20261205-0001', outboundDt: '2026-12-05', outbounderName: '화면 검증', useAt: 'Y',
  remark: null, createdByName: '화면 검증', createdAt: '2026-12-05 10:00:00', updatedByName: null, updatedAt: null,
  details: [
    outboundDetail(500, 1, candidates[0], 60, lots[0]),
    outboundDetail(501, 2, candidates[0], 50, lots[1]),
    outboundDetail(502, 3, candidates[1], 40, null),
  ],
};
const statusRow = (c, outboundQty, progress, useTypeName = '생산') => ({
  purchaseOutboundRequestId: 300, purchaseOutboundRequestDetailId: c.purchaseOutboundRequestDetailId, requestNo: c.requestNo,
  requestDt: '2026-12-03', requesterName: '현장 담당', requestDeptName: '생산1팀', status: 'ACTIVE', lineNo: c.lineNo,
  materialCode: c.materialCode, materialName: c.materialName, materialSpec: c.materialSpec, unit: c.unit,
  requestQty: c.requestQty, outboundQty, remainQty: c.requestQty - outboundQty, progress, outRequestDt: c.outRequestDt,
  useType: 'PRODUCTION', useTypeName, closeAt: 'N', requestRemark: null,
});
const statusRows = [statusRow(candidates[0], 110, 'PARTIAL'), statusRow(candidates[1], 40, 'DONE')];
const historyRow = (id, no, dt, status, lineNo, c, qty, l) => ({
  purchaseOutboundId: id, outboundNo: no, outboundDt: dt, outbounderName: '화면 검증', status, requestLineNo: lineNo,
  materialCode: c.materialCode, materialName: c.materialName, outboundQty: qty, warehouseName: '자재창고',
  lotNo: l ? l.lotNo : null, locationCode: l ? l.locationCode : null, remark: null,
});
const history = [
  historyRow(200, 'MO-20261205-0001', '2026-12-05', 'ACTIVE', 1, candidates[0], 60, lots[0]),
  historyRow(200, 'MO-20261205-0001', '2026-12-05', 'ACTIVE', 1, candidates[0], 50, lots[1]),
  historyRow(200, 'MO-20261205-0001', '2026-12-05', 'ACTIVE', 2, candidates[1], 40, null),
  historyRow(199, 'MO-20261201-0001', '2026-12-01', 'CANCELED', 1, candidates[0], 30, lots[0]),
];

const unhandled = new Set();
const errors = [];
const requests = [];
const posts = [];

function menusFor() {
  const leaf = (id, parent, name, p) => ({ menuId: id, parentMenuId: parent, name, path: p, permissions: allPermissions });
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 10, name: '구매자재', path: '/materials', icon: 'Inventory', children: [
      { menuId: 13, parentMenuId: 10, name: '입고관리', path: '/materials/receipt', children: [
        leaf(14, 13, '입고등록', '/materials/receipt/receipt-create'),
        leaf(15, 13, '입고현황', '/materials/receipt/receipt-status'),
      ] },
      { menuId: 20, parentMenuId: 10, name: '출고관리', path: '/materials/outbound', children: [
        leaf(23, 20, '출고의뢰등록', '/materials/outbound/outbound-request-create'),
        leaf(21, 20, '출고등록', '/materials/outbound/outbound-create'),
        leaf(22, 20, '출고의뢰별출고현황', '/materials/outbound/outbound-request-status'),
      ] },
    ] }],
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
    if (p.startsWith('/api/v1/materials/outbound')) requests.push(`${method} ${p}${url.search}`);
    if (p === '/api/v1/menus/my') {
      result = menusFor();
    } else if (p === '/api/v1/system/modules') {
      result = { resultList: [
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
    } else if (p === '/api/v1/common/system-date') {
      result = { today: '2026-12-05' };
    } else if (p === '/api/v1/system/policies/grid-decimals') {
      const rule = (places) => ({ places, trailingZeros: 'AUTO', rounding: 'HALF_UP' });
      const module = { number: rule(3), decimal: rule(2), currency: rule(0) };
      result = { item: { COMMON: module, MATERIALS: module, QUALITY: module } };
    } else if (p === '/api/v1/co/master/warehouses') {
      result = { resultList: warehouses };
    } else if (p === '/api/v1/co/master/common-code/groups') {
      result = { resultList: [{ commonCodeGroupId: 11, groupCode: 'PURCHASE_USE_TYPE', groupNm: '사용용도', sortOrder: 100, useAt: 'Y' }] };
    } else if (/^\/api\/v1\/co\/master\/common-code\/groups\/11\/items$/.test(p)) {
      result = { resultList: [{ commonCodeItemId: 1, groupId: 11, itemCode: 'PRODUCTION', itemNm: '생산', sortOrder: 10, useAt: 'Y' }] };
    } else if (p === '/api/v1/co/master/locations/defaults') {
      result = { wmsEnabled: state.wmsEnabled, defaults: [] };
    } else if (p === '/api/v1/materials/outbound-candidates') {
      result = { resultList: candidates };
    } else if (p === '/api/v1/materials/outbound-stock-lots') {
      result = { resultList: lotsFor(Number(url.searchParams.get('materialId')), url.searchParams.get('locationCode')) };
    } else if (p === '/api/v1/materials/outbound-lot-suggestions') {
      result = { item: suggestion(url) };
    } else if (p === '/api/v1/materials/outbounds' && method === 'POST') {
      posts.push({ method, path: p, body: JSON.parse(request.postData() || '{}') });
      if (state.saveMode === 'conflict') {
        await routeRef.fulfill({ status: 409, headers: cors, json: { resultCode: '409', resultMessage: STOCK_SHORT_MESSAGE } });
        return;
      }
      result = { item: { ...outboundItem, purchaseOutboundId: 201, outboundNo: 'MO-20261205-0002' } };
    } else if (p === '/api/v1/materials/outbounds/200' && method === 'PUT') {
      posts.push({ method, path: p, body: JSON.parse(request.postData() || '{}') });
      if (state.saveMode === 'conflict') {
        await routeRef.fulfill({ status: 409, headers: cors, json: { resultCode: '409', resultMessage: STOCK_SHORT_MESSAGE } });
        return;
      }
      result = { item: outboundItem };
    } else if (p === '/api/v1/materials/outbounds/200') {
      result = { item: outboundItem };
    } else if (p === '/api/v1/materials/outbound-requests/300') {
      result = { item: requestItem };
    } else if (p === '/api/v1/materials/outbound-request-status') {
      result = { resultList: statusRows, resultCnt: statusRows.length };
    } else if (p === '/api/v1/materials/outbound-request-status/300/history') {
      result = { resultList: history, resultCnt: history.length };
    } else if (p === '/api/v1/common/comments') {
      result = { comments: [], hasPrevious: false, resultCnt: 0 };
    } else if (/\/api\/v1\/system\/history\/change\/documents\//.test(p)) {
      result = { resultList: [], resultCnt: 0 };
    } else {
      unhandled.add(`${method} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}

const metrics = [];
const layout = [];
const shot = async (page, name, width, full = false) => {
  currentStep = `after ${name}-${width}`;
  await page.screenshot({ path: path.join(screenshotDir, `${name}-${width}.png`), fullPage: full && width < 1280 });
};
async function overflow(page, screen, width) {
  const m = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('.MuiDialog-paper')].map((d) => {
      const b = d.getBoundingClientRect();
      return { fitsViewport: b.left >= -1 && b.right <= innerWidth + 1, inner: d.scrollWidth - d.clientWidth };
    });
    return { scrollWidth: document.documentElement.scrollWidth, dialogs };
  });
  metrics.push({ screen, width, scrollWidth: m.scrollWidth, overflow: m.scrollWidth > width + 1,
    dialogOverflow: m.dialogs.some((d) => !d.fitsViewport || d.inner > 1) });
}
async function rects(page, scopeSelector = null) {
  return page.evaluate((scope) => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const root = scope ? document.querySelector(scope) : document;
    const out = (el) => (scope ? true : !el.closest('.MuiSnackbar-root,.MuiDialog-root,.MuiPopover-root,header,nav'));
    const alerts = [...root.querySelectorAll('.MuiAlert-root')].filter(out);
    const papers = [...root.querySelectorAll('.MuiPaper-outlined')].filter(out);
    return { alert: r(alerts[0]), paper0: r(papers[0]), paper1: r(papers[1]) };
  }, scopeSelector);
}
async function probe(page, name) {
  if (!PROBE) return;
  await page.screenshot({ path: path.join(screenshotDir, `_probe-${name}.png`) });
  console.log('PROBE', name, [...unhandled], errors);
  console.log('ACTIVE', await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.getAttribute('role')} ${(document.activeElement?.textContent || '').slice(0, 40)}`));
  console.log('BUTTONS', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('코드 선택')).map((b) => JSON.stringify(b.getBoundingClientRect()))));
}
const clickSave = (page) => page.getByRole('button', { name: '저장' }).first().click();
const gridOf = (page, name) => page.getByRole('grid', { name });

/** 그리드 헤더가 고정 칸 오른쪽의 보이는 영역 안에 올 때까지 오른쪽으로 이동한다. */
async function scrollGridToHeader(page, gridName, headerName, anchorText) {
  const inView = () => page.evaluate(({ grid, name }) => {
    const gridEl = document.querySelector(`[role="grid"][aria-label="${grid}"]`);
    const header = [...(gridEl?.querySelectorAll('[role="columnheader"]') ?? [])].find((el) => el.textContent?.includes(name));
    if (!gridEl || !header) return false;
    const g = gridEl.getBoundingClientRect();
    const b = header.getBoundingClientRect();
    // 좁은 화면에서는 고정 칸(순번·의뢰번호)이 넓어 열 전체가 들어가지 않으므로 고정 칸을 뺀 보이는 폭이 90px 이상이면 도달로 본다.
    const visible = Math.min(b.right, g.right, innerWidth) - Math.max(b.left, g.left + 206);
    return visible >= Math.min(b.width, 90);
  }, { grid: gridName, name: headerName });
  if (await inView()) return true;
  // 키보드 이동은 좁은 화면에서 열 렌더링이 비는 구간이 있어, 가로 스크롤 영역의 scrollLeft를 직접 옮긴다.
  const marked = await page.evaluate((grid) => {
    const gridEl = document.querySelector(`[role="grid"][aria-label="${grid}"]`);
    const candidates = [...gridEl.querySelectorAll('*')].filter((el) => /(auto|scroll)/.test(getComputedStyle(el).overflowX)
      && el.scrollWidth > el.clientWidth + 10).sort((x, y) => y.scrollWidth - x.scrollWidth);
    if (!candidates[0]) return false;
    candidates[0].setAttribute('data-capture-scroller', 'true');
    return true;
  }, gridName);
  if (!marked) return false;
  for (let pos = 0; pos < 4000; pos += 50) {
    await page.evaluate((left) => {
      const el = document.querySelector('[data-capture-scroller="true"]');
      el.scrollLeft = left;
    }, pos);
    await page.waitForTimeout(40);
    if (await inView()) { await page.waitForTimeout(250); return true; }
  }
  return false;
}
/** 지정한 헤더 아래, 데이터 행(0부터)의 셀 중앙 좌표. 헤더와 같은 x에 있는 셀을 위에서부터 센다. */
async function cellCenter(page, gridName, headerName, rowIndex) {
  await gridOf(page, gridName).scrollIntoViewIfNeeded();
  const found = await page.evaluate(({ grid, name, index }) => {
    const gridEl = document.querySelector(`[role="grid"][aria-label="${grid}"]`);
    const header = [...gridEl.querySelectorAll('[role="columnheader"]')].find((el) => el.textContent?.includes(name));
    const h = header.getBoundingClientRect();
    const cells = [...gridEl.querySelectorAll('[role="gridcell"]')]
      .map((c) => ({ c, b: c.getBoundingClientRect() }))
      .filter(({ b }) => Math.abs(b.left - h.left) < 2 && b.top > h.bottom - 1)
      .sort((x, y) => x.b.top - y.b.top);
    const target = cells[index];
    const g = gridEl.getBoundingClientRect();
    const left = Math.max(target.b.left, g.left + 206);
    const right = Math.min(target.b.right, g.right, innerWidth);
    return { x: (left + right) / 2, y: target.b.top + target.b.height / 2, count: cells.length };
  }, { grid: gridName, name: headerName, index: rowIndex });
  return found;
}
/** 의뢰번호 칸(고정 칸)을 눌러 포커스를 두고 오른쪽으로 steps칸 이동한 뒤 Enter로 편집을 시작한다. 좁은 화면에서도 포커스 이동이 스크롤을 맞춘다. */
async function editCellByKeyboard(page, gridName, rowIndex, steps) {
  await gridOf(page, gridName).scrollIntoViewIfNeeded();
  await gridOf(page, gridName).getByText('MQ-20261203-0001', { exact: true }).nth(rowIndex).click();
  // 좁은 화면에서는 의뢰번호 옆에 행 정보 수정(상세) 칸이 한 칸 더 있다.
  const extra = 0;
  for (let step = 0; step < steps + extra; step += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(40);
  }
  await page.keyboard.press('Enter');
}
const LOT_STEPS = (wms) => (wms ? 13 : 12);
const QTY_STEPS = 9;

async function gridCellTexts(page, gridName, headerName) {
  return page.evaluate(({ grid, name }) => {
    const gridEl = document.querySelector(`[role="grid"][aria-label="${grid}"]`);
    const header = [...gridEl.querySelectorAll('[role="columnheader"]')].find((el) => el.textContent?.includes(name));
    if (!header) return null;
    const h = header.getBoundingClientRect();
    return [...gridEl.querySelectorAll('[data-f1-grid-row-id]')].map((row) => {
      const cell = [...row.querySelectorAll('[role="gridcell"]')].find((c) => {
        const b = c.getBoundingClientRect();
        return Math.abs(b.left - h.left) < 2;
      });
      return cell ? cell.textContent.trim() : null;
    });
  }, { grid: gridName, name: headerName });
}

const DETAIL_GRID = '자재출고 상세 목록';
let currentStep = '';

async function openRequestPicker(page) {
  await page.getByRole('button', { name: '의뢰 불러오기' }).click();
  const picker = page.getByRole('dialog', { name: '출고 대상 의뢰 품목 선택' });
  await picker.getByLabel('51 행 선택').waitFor();
  await page.waitForTimeout(300);
  return picker;
}
async function loadRequests(page, ids) {
  const picker = await openRequestPicker(page);
  for (const id of ids) await picker.getByLabel(`${id} 행 선택`).click();
  await picker.getByRole('button', { name: `선택 불러오기 (${ids.length})` }).click();
  await picker.waitFor({ state: 'hidden' });
  await page.waitForTimeout(700);
}

async function createFlow(page, width) {
  currentStep = `create@${width}`;
  await page.setViewportSize({ width, height: 900 });
  state.wmsEnabled = true;
  state.saveMode = 'ok';
  await page.goto(`${baseUrl}/materials/outbound/outbound-create`);
  await page.getByText('출고 기본정보').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '2026-12-05'));
  await page.waitForTimeout(300);
  await shot(page, 'create-initial', width, true);
  await overflow(page, 'create-initial', width);
  layout.push({ screen: 'outbound-create 안내', width, ...(await rects(page)) });

  // 의뢰 품목 선택창
  const picker = await openRequestPicker(page);
  await shot(page, 'create-request-picker', width);
  await overflow(page, 'create-request-picker', width);
  await picker.getByLabel('51 행 선택').click();
  await picker.getByLabel('52 행 선택').click();
  await picker.getByRole('button', { name: '선택 불러오기 (2)' }).click();
  await picker.waitFor({ state: 'hidden' });
  await page.waitForTimeout(700);

  // FEFO 제안 결과: 51은 LOT 3개로 분할, 52는 LOT 1개
  await shot(page, 'create-fefo', width, true);
  await overflow(page, 'create-fefo', width);
  const reached = await scrollGridToHeader(page, DETAIL_GRID, 'LOT번호', 'MQ-20261203-0001');
  await page.waitForTimeout(300);
  const lotCells = await gridCellTexts(page, DETAIL_GRID, 'LOT번호');
  const qtyCells = await gridCellTexts(page, DETAIL_GRID, '재고수량');
  const locCells = await gridCellTexts(page, DETAIL_GRID, 'Location');
  metrics.push({ screen: 'create-fefo-lot', width, lotHeaderReached: reached, lotCells, stockQtyCells: qtyCells, locationCells: locCells });
  await shot(page, 'create-fefo-lot', width, true);
  await overflow(page, 'create-fefo-lot', width);

  // LOT 도움창: 52행(원재료 X)의 LOT를 다른 LOT로 바꾼다
  const narrow = width < 500;
  // 375px에서는 셀 직접 편집 대신 행 옆 연필 버튼으로 "정보 수정" 행 폼을 연다(F1Grid 좁은 화면 방식).
  const openRowForm = async (rowIndex) => {
    await gridOf(page, DETAIL_GRID).scrollIntoViewIfNeeded();
    await page.locator('[aria-label$="행 정보 수정"]').nth(rowIndex).click();
    const form = page.getByRole('dialog', { name: '정보 수정' });
    await form.waitFor();
    await page.waitForTimeout(300);
    return form;
  };
  if (narrow) {
    const form = await openRowForm(3);
    await shot(page, 'create-row-form', width);
    await overflow(page, 'create-row-form', width);
    await form.getByRole('button', { name: 'LOT번호 선택' }).click();
  } else {
    await editCellByKeyboard(page, DETAIL_GRID, 3, LOT_STEPS(true));
    const codeButton = page.getByRole('button', { name: '코드 선택' });
    await codeButton.waitFor({ state: 'attached' });
    // 좁은 화면에서는 고정 칸 뒤로 편집 칸이 숨을 수 있다. 가려졌는지 기록하고 이벤트로 눌러 도움창을 연다.
    metrics.push({ screen: 'create-lot-code-button', width, ...(await codeButton.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { covered: !(top === el || el.contains(top)), x: Math.round(b.left), w: Math.round(b.width) };
    })) });
    await codeButton.dispatchEvent('click');
  }
  const lotDialog = page.getByRole('dialog', { name: '출고 LOT 선택' });
  await lotDialog.getByRole('gridcell', { name: 'L-20261120-0005' }).waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'create-lot-picker', width);
  await overflow(page, 'create-lot-picker', width);
  await lotDialog.getByRole('gridcell', { name: 'L-20261120-0005' }).dblclick();
  await lotDialog.waitFor({ state: 'hidden' });
  await page.waitForTimeout(500);
  if (narrow) {
    await page.getByRole('dialog', { name: '정보 수정' }).getByRole('button', { name: '적용' }).click();
    await page.getByRole('dialog', { name: '정보 수정' }).waitFor({ state: 'hidden' });
    await page.waitForTimeout(500);
  }
  await scrollGridToHeader(page, DETAIL_GRID, 'LOT번호', 'MQ-20261203-0001');
  await shot(page, 'create-lot-changed', width, true);
  metrics.push({ screen: 'create-lot-changed', width, lotCells: await gridCellTexts(page, DETAIL_GRID, 'LOT번호') });

  // 출고수량 변경 → 직접 고른 LOT가 있으므로 재제안 확인창
  if (narrow) {
    const form = await openRowForm(3);
    await form.getByRole('spinbutton', { name: /출고수량/ }).fill('30');
    await form.getByRole('button', { name: '적용' }).click();
  } else {
    await editCellByKeyboard(page, DETAIL_GRID, 3, QTY_STEPS);
    const editor = page.getByRole('spinbutton').first();
    await editor.fill('30');
    await editor.press('Enter');
  }
  const confirmDialog = page.getByRole('dialog').filter({ hasText: '직접 선택한 LOT가 있는 품목입니다' });
  await confirmDialog.waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-resuggest-confirm', width);
  await overflow(page, 'create-resuggest-confirm', width);
  await confirmDialog.getByRole('button', { name: '확인' }).click();
  await confirmDialog.waitFor({ state: 'hidden' });
  await page.waitForTimeout(700);
  await scrollGridToHeader(page, DETAIL_GRID, 'LOT번호', 'MQ-20261203-0001');
  await shot(page, 'create-resuggested', width, true);
  metrics.push({ screen: 'create-resuggested', width, lotCells: await gridCellTexts(page, DETAIL_GRID, 'LOT번호') });

  // 재고 부족: 53은 재고 20, 의뢰 30
  await loadRequests(page, [53]);
  await page.getByText(/재고가 10EA 부족해 가능한 수량만 채웠습니다/).waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-shortage', width, true);
  await overflow(page, 'create-shortage', width);
  layout.push({ screen: 'outbound-create 재고부족안내', width, ...(await rects(page)) });

  // 서버 409(재고 부족), 이어서 저장 성공
  state.saveMode = 'conflict';
  const before = posts.length;
  await clickSave(page);
  await page.getByText(STOCK_SHORT_MESSAGE).waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-server-error', width, true);
  await overflow(page, 'create-server-error', width);
  layout.push({ screen: 'outbound-create 서버오류', width, ...(await rects(page)) });
  state.saveMode = 'ok';
  await clickSave(page);
  await page.getByText('자재출고를 등록했습니다. 출고번호: MO-20261205-0002').waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-saved-toast', width, true);
  await overflow(page, 'create-saved-toast', width);
  layout.push({ screen: 'outbound-create 저장후', width, ...(await rects(page)) });
  const savedBody = posts[posts.length - 1].body;
  metrics.push({
    screen: 'create-save-payload', width, postsAfterConflict: posts.length - before,
    details: savedBody.details.map((d) => ({ req: d.purchaseOutboundRequestDetailId, qty: d.outboundQty, wh: d.warehouseId,
      loc: d.locationCode, lotId: d.lotId })),
  });

  // 입력 검증: 창고·재고가 없는 의뢰 품목(54)을 담고 저장
  await page.goto(`${baseUrl}/materials/outbound/outbound-create`);
  await page.getByText('출고 기본정보').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '2026-12-05'));
  await loadRequests(page, [54]);
  await clickSave(page);
  await page.locator('.MuiAlert-root li').first().waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'create-validation', width, true);
  await overflow(page, 'create-validation', width);
  layout.push({ screen: 'outbound-create 입력검증', width, ...(await rects(page)) });
  metrics.push({ screen: 'create-validation-text', width,
    messages: await page.locator('.MuiAlert-root li').allTextContents() });
}

async function statusFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  state.saveMode = 'ok';
  await page.goto(`${baseUrl}/materials/outbound/outbound-request-status`);
  const grid = gridOf(page, '출고의뢰별출고현황 목록');
  await grid.getByText('MQ-20261203-0001').first().waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'status-list', width, true);
  await overflow(page, 'status-list', width);
  layout.push({ screen: 'outbound-status 목록', width, ...(await rects(page)) });
  const headers = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((el) => el.textContent?.trim()));
  metrics.push({ screen: 'status-list-headers', width, hasLotColumn: headers.some((h) => h?.includes('LOT')), headers });

  // 병합 셀 위의 링크는 사용자와 같은 좌표 클릭으로 연다.
  const linkBox = await grid.getByRole('button', { name: 'MQ-20261203-0001 상세 보기' }).first().boundingBox();
  await page.mouse.click(linkBox.x + linkBox.width / 2, linkBox.y + linkBox.height / 2);
  const historyTable = page.getByRole('table', { name: '출고 이력 목록' });
  await historyTable.waitFor();
  await page.waitForTimeout(500);
  await shot(page, 'status-detail', width);
  await overflow(page, 'status-detail', width);
  await historyTable.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot(page, 'status-detail-history', width);
  const tableInfo = await historyTable.evaluate((el) => {
    const container = el.closest('.MuiTableContainer-root');
    const heads = [...el.querySelectorAll('th')].map((th) => th.textContent.trim());
    const rows = [...el.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
    return { heads, rows, scrollsInside: container.scrollWidth > container.clientWidth };
  });
  metrics.push({ screen: 'status-history-table', width, ...tableInfo });
  // 가로 스크롤 영역을 끝까지 밀어 LOT번호·Location 열을 보인다
  await historyTable.evaluate((el) => { el.closest('.MuiTableContainer-root').scrollLeft = 4000; });
  await page.waitForTimeout(200);
  await shot(page, 'status-detail-history-right', width);
  await historyTable.evaluate((el) => { el.closest('.MuiTableContainer-root').scrollLeft = 0; });

  // 수정 창: 저장된 LOT 행 + 재고 연결 이전 행
  await historyTable.getByRole('button', { name: 'MO-20261205-0001 출고 보기' }).first().click();
  const dialog = page.getByRole('dialog', { name: '자재출고 수정' });
  await dialog.getByText('출고 기본정보').waitFor();
  await dialog.getByText(/재고 연결 이전에 저장된 행은 LOT번호가 비어 있습니다/).waitFor();
  await page.waitForTimeout(700);
  await shot(page, 'status-edit', width);
  await overflow(page, 'status-edit', width);
  layout.push({ screen: 'outbound-status 수정창 안내', width, ...(await rects(page, '[role="dialog"]')) });
  const reached = await scrollGridToHeader(page, DETAIL_GRID, 'LOT번호', 'MQ-20261203-0001');
  await page.waitForTimeout(300);
  metrics.push({
    screen: 'status-edit-lot', width, lotHeaderReached: reached,
    lotCells: await gridCellTexts(page, DETAIL_GRID, 'LOT번호'), locationCells: await gridCellTexts(page, DETAIL_GRID, 'Location'),
  });
  await shot(page, 'status-edit-lot', width);

  // 수정 창 서버 오류는 창 안에만 표시한다
  await dialog.getByRole('textbox', { name: '비고' }).fill('시험 메모');
  state.saveMode = 'conflict';
  await dialog.getByRole('button', { name: '저장' }).click();
  await dialog.getByText(STOCK_SHORT_MESSAGE).waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'status-edit-server-error', width);
  await overflow(page, 'status-edit-server-error', width);
  layout.push({ screen: 'outbound-status 수정창 서버오류', width, ...(await rects(page, '[role="dialog"]')) });
  const behind = await page.evaluate(() => [...document.querySelectorAll('.MuiAlert-root')]
    .filter((el) => !el.closest('.MuiDialog-root')).map((el) => el.textContent.trim()));
  metrics.push({ screen: 'status-edit-error-isolated', width, alertsBehindDialog: behind });
  state.saveMode = 'ok';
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
      if (message.type() === 'error') console.log('console.error:', message.text().slice(0, 160), '| url', page.url(), '| step', currentStep);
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
    for (const [label, flow] of [['create', createFlow], ['status', statusFlow], ['reference', referenceFlow]]) {
      if (ONLY && !ONLY.includes(label)) continue;
      try {
        await flow(page, width);
      } catch (error) {
        errors.push(`${label}@${width}: ${error.message.split(String.fromCharCode(10)).slice(0, 4).join(' | ')} [${currentStep}]`);
        await probe(page, `${label}-${width}`);
      }
    }
  }

  // WMS 꺼짐: Location 열 숨김, 저장 payload의 locationCode는 빈 문자열
  try {
    state.wmsEnabled = false;
    state.saveMode = 'ok';
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/materials/outbound/outbound-create`);
    await page.getByText('출고 기본정보').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '2026-12-05'));
    await loadRequests(page, [51]);
    await scrollGridToHeader(page, DETAIL_GRID, 'LOT번호', 'MQ-20261203-0001');
    const headers = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((el) => el.textContent?.trim()));
    metrics.push({ screen: 'wms-off', locationHeaderPresent: headers.some((h) => h?.includes('Location')),
      lotHeaderPresent: headers.some((h) => h?.includes('LOT번호')), headers });
    await shot(page, 'create-wms-off', 1280);
    await clickSave(page);
    await page.getByText(/출고번호: MO-20261205-0002/).waitFor();
    metrics.push({ screen: 'wms-off-payload',
      locations: posts[posts.length - 1].body.details.map((d) => ({ loc: d.locationCode, lotId: d.lotId })) });
  } catch (error) {
    errors.push(`wms-off: ${error.message.split('\n')[0]}`);
    await probe(page, 'wms-off');
  }
} catch (error) {
  failure = error;
} finally {
  await browser.close();
}
console.log(JSON.stringify({ metrics, layout, requests, unhandled: [...unhandled], errors }, null, 2));
if (failure) console.error(failure);
if (errors.length || failure) process.exitCode = 1;

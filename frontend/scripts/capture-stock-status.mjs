// 재고현황 화면 캡처(20261205_003). 다른 capture-*.mjs와 같이 API는 가짜 응답(fixture)으로 대신한다.
// 실행: 4173에서 이 워크트리 dev 서버(`npm run dev -- --strictPort`)를 띄운 뒤 `node scripts/capture-stock-status.mjs [--probe]`
// 선택 캡처: `FLOWS=status,closing WIDTHS=375,768,1280`
// 결과: docs/result/20261205/stock-status/screenshots/*.png, 표준출력에 측정 JSON
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const screenshotDir = process.env.SCREENSHOT_DIR
  ? path.resolve(process.env.SCREENSHOT_DIR)
  : path.resolve(import.meta.dirname, '../../docs/result/20261205/stock-status/screenshots');
const PROBE = process.argv.includes('--probe');
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [375, 768, 1280];
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const allPermissions = { read: true, create: true, update: true, delete: true, excel: true };
const warehouseFlags = { deleteLockAt: 'N', disuseAt: 'N', useAt: 'Y', stockQtyDispAt: 'Y', stockIoAt: 'Y',
  safetyStockAlertAt: 'N', stockDefaultAt: 'Y' };
const warehouses = [
  { warehouseId: 1, warehouseCode: '001', warehouseName: '자재창고', warehouseType: 'MATERIALS', ...warehouseFlags },
  { warehouseId: 2, warehouseCode: '002', warehouseName: '외주창고-A', warehouseType: 'MATERIALS', ...warehouseFlags },
];

const lotRow = (warehouseId, warehouseName, locationCode, materialId, code, name, unit, lotId, lotNo, mfg, exp, qty, status) => ({
  warehouseId, warehouseName, locationCode, locationName: locationCode ? `${locationCode[0]}구역 ${locationCode.slice(2)}번 랙` : null,
  materialId, materialCode: code, materialName: name, materialSpec: null, unit, lotId, lotNo, manufactureDt: mfg, expireDt: exp,
  expireStatus: status, stockQty: qty, lotCount: 1,
});
const lotRows = [
  lotRow(1, '자재창고', 'A-01', 112, '000012', '원재료 L', 'KG', 9101, 'L-20261101-0001', '2026-10-01', '2026-12-01', 60, 'EXPIRED'),
  lotRow(1, '자재창고', 'A-01', 112, '000012', '원재료 L', 'KG', 9102, 'L-20261105-0002', '2026-10-05', '2026-12-20', 50, 'NEAR'),
  lotRow(1, '자재창고', 'B-02', 112, '000012', '원재료 L', 'KG', 9103, 'L-20261110-0003', '2026-10-10', '2027-09-01', 80, 'NORMAL'),
  lotRow(1, '자재창고', '', 124, '000024', '원재료 X', 'KG', 9104, 'L-20261102-0004', null, null, 100, 'NONE'),
  lotRow(2, '외주창고-A', 'A-02', 136, '000036', '원재료 AJ', 'EA', 9106, 'R2026C40001', null, '2027-01-10', 20.5, 'NORMAL'),
];
const sum = (rows) => rows.reduce((total, row) => total + row.stockQty, 0);
const groupRows = (byWarehouse) => {
  const map = new Map();
  for (const row of lotRows) {
    const key = `${byWarehouse ? row.warehouseId : 'all'}:${row.materialId}`;
    const current = map.get(key);
    if (current) {
      current.stockQty += row.stockQty;
      current.lotCount += 1;
      if (row.expireDt && (!current.expireDt || row.expireDt < current.expireDt)) {
        current.expireDt = row.expireDt; current.expireStatus = row.expireStatus;
      }
    } else {
      map.set(key, { ...row, warehouseId: byWarehouse ? row.warehouseId : null, warehouseName: byWarehouse ? row.warehouseName : null,
        locationCode: null, locationName: null, lotId: null, lotNo: null, manufactureDt: null });
    }
  }
  return [...map.values()];
};

const ledger = (id, dt, type, name, sign, qty, running, sourceNo, linkType, linkId, reverseOf = null, lotNo = 'L-20261105-0002') => ({
  ledgerId: id, postingDt: dt, ioType: type, ioTypeName: name, ioSign: sign, ioQty: qty, signedQty: sign * qty, runningQty: running,
  locationCode: 'A-01', lotNo, sourceType: null, sourceNo, reverseOf, linkType, linkId, remark: null, createdAt: `${dt} 10:00`,
});
const state = { ledgerMode: 'ok' };
const ledgerRows = () => [
  ledger(1, '2026-11-05', 'PURCHASE_RECEIPT', '구매입고', 1, 100, 100, 'MI-20261105-0001', 'RECEIPT', 900),
  ledger(2, '2026-12-01', 'PURCHASE_OUTBOUND', '구매출고', -1, 30, 70, 'MO-20261201-0001', 'OUTBOUND_REQUEST', 300),
  ledger(3, '2026-12-02', 'PURCHASE_OUTBOUND', '구매출고', 1, 30, 100, 'MO-20261201-0001', 'OUTBOUND_REQUEST', 300, 2),
  ledger(4, '2026-12-05', 'PURCHASE_OUTBOUND', '구매출고', -1, 50, 50, 'MO-20261205-0001', null, null),
];
const openingItem = { stockOpeningId: 55, openingNo: 'SB-20261205-0001', openingDt: '2026-12-05', useAt: 'Y', remark: '입고 이력 보정',
  createdByName: '화면 검증', createdAt: '2026-12-05 15:05:00', details: [] };

const unhandled = new Set();
const errors = [];
const requests = [];
const metrics = [];
function menusFor() {
  const leaf = (id, parent, name, p) => ({ menuId: id, parentMenuId: parent, name, path: p, permissions: allPermissions });
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 10, name: '재고관리', path: '/stock', icon: 'Inventory', children: [
      { menuId: 30, parentMenuId: 10, name: '재고관리', path: '/stock/stock', children: [
        leaf(31, 30, '기초재고등록', '/stock/opening-create'),
        leaf(32, 30, '기초재고현황', '/stock/opening-status'),
        leaf(33, 30, '재고현황', '/stock/onhand-status'),
        leaf(34, 30, '재고입출마감', '/stock/closing'),
      ] },
    ] }],
  };
}
async function route(page) {
  await page.route('**/api/**', async (routeRef) => {
    const request = routeRef.request();
    if (request.method() === 'OPTIONS') { await routeRef.fulfill({ status: 204, headers: cors }); return; }
    const url = new URL(request.url());
    const p = url.pathname;
    let result;
    if (p.startsWith('/api/v1/stock')) requests.push(`${request.method()} ${p}${url.search}`);
    if (p === '/api/v1/menus/my') {
      result = menusFor();
    } else if (p === '/api/v1/system/modules') {
      result = { resultList: [{ moduleId: 2, moduleCode: 'STOCK', moduleNm: '재고관리', iconNm: 'Inventory', moduleUrl: '/stock', sortOrder: 2, useAt: 'Y' }] };
    } else if (p === '/api/v1/groupware/boards/notice/login-popups') {
      result = { resultList: [] };
    } else if (p === '/api/v1/groupware/realtime') {
      await routeRef.fulfill({ status: 204, headers: cors }); return;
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
    } else if (p === '/api/v1/stock/status') {
      const groupBy = url.searchParams.get('groupBy');
      const includeZero = url.searchParams.get('includeZero') === 'true';
      let rows = groupBy === 'ITEM' ? groupRows(false) : groupBy === 'WAREHOUSE_ITEM' ? groupRows(true) : lotRows;
      if (includeZero && groupBy === 'LOT') {
        rows = [...rows, lotRow(1, '자재창고', 'B-02', 148, '000048', '부재료 Q', 'KG', 9110, 'L-20261001-0009', null, '2027-02-01', 0, 'NORMAL')];
      }
      result = { item: { rows, totalQty: sum(rows) } };
    } else if (p === '/api/v1/stock/status/ledger') {
      const rows = ledgerRows();
      result = { item: { rows, balanceQty: state.ledgerMode === 'mismatch' ? 49 : 50, truncated: false } };
      if (!url.searchParams.get('warehouseId')) {
        result.item.rows = ledgerRows().map((row, index) => ({ ...row, lotNo: index % 2 ? 'L-20261110-0003' : 'L-20261105-0002' }));
      }
    } else if (p === '/api/v1/stock/closings') {
      result = {
        closingType: 'month',
        current: {
          closingId: 7, closingType: 'month', closingValue: '2026-11', closingDt: '2026-11-30',
          createdAt: '2026-12-01 09:00:00', createdBy: 'fixture', createdByName: '화면 검증',
          actionType: 'SET', remark: '월마감 fixture',
        },
        resultList: [
          {
            closingId: 7, closingType: 'month', closingValue: '2026-11', closingDt: '2026-11-30',
            createdAt: '2026-12-01 09:00:00', createdBy: 'fixture', createdByName: '화면 검증',
            actionType: 'SET', remark: '월마감 fixture',
          },
          {
            closingId: 6, closingType: 'month', closingValue: '2026-10', closingDt: '2026-10-31',
            createdAt: '2026-11-01 09:00:00', createdBy: 'fixture', createdByName: '화면 검증',
            actionType: 'RELEASE', remark: '월마감 해제 fixture',
          },
        ],
      };
    } else if (p === '/api/v1/stock/openings/55') {
      result = { item: openingItem };
    } else if (p === '/api/v1/stock/openings') {
      result = { resultList: [] };
    } else if (p === '/api/v1/common/comments') {
      result = { comments: [], hasPrevious: false, resultCnt: 0 };
    } else if (/\/api\/v1\/system\/history\/change\/documents\//.test(p)) {
      result = { resultList: [], resultCnt: 0 };
    } else {
      unhandled.add(`${request.method()} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}
let currentStep = 'start';
const shot = async (page, name, width) => {
  currentStep = `after ${name}-${width}`;
  await page.screenshot({ path: path.join(screenshotDir, `${name}-${width}.png`), fullPage: false });
};
async function overflow(page, screen, width) {
  const m = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('.MuiDialog-paper')].map((d) => {
      const b = d.getBoundingClientRect();
      return { fits: b.left >= -1 && b.right <= innerWidth + 1, inner: d.scrollWidth - d.clientWidth };
    });
    return { scrollWidth: document.documentElement.scrollWidth, dialogs };
  });
  metrics.push({ screen, width, scrollWidth: m.scrollWidth, overflow: m.scrollWidth > width + 1,
    dialogOverflow: m.dialogs.some((d) => !d.fits || d.inner > 1) });
}
const GRID = '재고현황 목록';
async function openStatus(page) {
  await page.goto(`${baseUrl}/stock/onhand-status`);
  await page.getByRole('grid', { name: GRID }).waitFor();
  await page.getByRole('grid', { name: GRID }).getByText('원재료 L').first().waitFor();
  await page.waitForTimeout(500);
}
async function gridTexts(page) {
  return page.evaluate((name) => {
    const grid = document.querySelector(`[role="grid"][aria-label="${name}"]`);
    return [...grid.querySelectorAll('[role="columnheader"]')].map((el) => el.textContent?.trim()).filter(Boolean);
  }, GRID);
}
async function statusFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  state.ledgerMode = 'ok';
  await page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
  currentStep = `status-${width}`;
  await openStatus(page);
  const grid = page.getByRole('grid', { name: GRID });
  metrics.push({ screen: 'list-lot', width, headers: await gridTexts(page), expireCells: await grid.locator('[data-expire-status]').allTextContents(),
    total: await page.getByRole('group', { name: '수량 합계 표시' }).getByLabel('수량 합계').textContent() });
  await shot(page, 'list-lot', width);
  await overflow(page, 'list-lot', width);

  // 수불 이력 창: 반대분개·이동 링크
  await grid.getByRole('button', { name: '000012 수불 이력 보기' }).nth(1).click();
  const dialog = page.getByRole('dialog', { name: '재고 수불 이력' });
  await dialog.getByRole('grid', { name: '수불 이력 목록' }).waitFor();
  await page.waitForTimeout(400);
  metrics.push({ screen: 'ledger', width, rows: await dialog.getByRole('grid', { name: '수불 이력 목록' }).getByRole('row').count() - 1,
    warning: await dialog.getByText(/다릅니다/).count(),
    layout: await dialog.getByRole('grid', { name: '수불 이력 목록' }).evaluate((grid) => {
      const rect = grid.getBoundingClientRect();
      const paper = grid.closest('.MuiDialog-paper')?.getBoundingClientRect();
      return { gridWidth: rect.width, gridHeight: rect.height, dialogHeight: paper?.height ?? 0 };
    }) });
  await shot(page, 'ledger', width);
  await overflow(page, 'ledger', width);

  // 이력 합계 불일치 경고
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  state.ledgerMode = 'mismatch';
  await grid.getByRole('button', { name: '000012 수불 이력 보기' }).nth(1).click();
  await dialog.getByText(/다릅니다/).waitFor();
  await page.waitForTimeout(300);
  await shot(page, 'ledger-mismatch', width);
  state.ledgerMode = 'ok';
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 근거 번호 → 기초재고현황 이동(입고 링크 대신 기초재고 fixture 사용)
  await grid.getByRole('button', { name: '000012 수불 이력 보기' }).nth(1).click();
  await dialog.getByRole('grid', { name: '수불 이력 목록' }).waitFor();
  const links = await dialog.getByRole('button', { name: /문서 보기/ }).allTextContents();
  metrics.push({ screen: 'ledger-links', width, links });
}
async function applyDetail(page, selections) {
  await page.getByRole('button', { name: /상세/ }).first().click();
  await page.waitForTimeout(300);
  for (const [label, option] of selections) {
    await page.getByRole('combobox', { name: new RegExp(label) }).first().click();
    await page.getByRole('option', { name: option, exact: true }).click();
  }
  await page.getByRole('button', { name: '조회', exact: true }).last().click();
  await page.waitForTimeout(700);
}
async function viewFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
  await openStatus(page);
  await page.getByRole('button', { name: /상세/ }).first().click();
  await page.waitForTimeout(400);
  await shot(page, 'search-detail', width);
  await overflow(page, 'search-detail', width);
  await page.getByRole('button', { name: '검색 닫기', exact: true }).click();
  await page.waitForTimeout(200);

  // 창고·품목별 합산
  await applyDetail(page, [['보기', '창고·품목별 합산']]);
  const grid = page.getByRole('grid', { name: GRID });
  metrics.push({ screen: 'list-warehouse-item', width, headers: await gridTexts(page),
    total: await page.getByRole('group', { name: '수량 합계 표시' }).getByLabel('수량 합계').textContent() });
  await shot(page, 'list-warehouse-item', width);

  // 품목별 합산과 전 창고 수불 이력
  await applyDetail(page, [['보기', '품목별 합산']]);
  metrics.push({ screen: 'list-item', width, headers: await gridTexts(page),
    total: await page.getByRole('group', { name: '수량 합계 표시' }).getByLabel('수량 합계').textContent() });
  await shot(page, 'list-item', width);
  await grid.getByRole('button', { name: '000012 수불 이력 보기' }).click();
  const dialog = page.getByRole('dialog', { name: '재고 수불 이력' });
  await dialog.getByRole('grid', { name: '수불 이력 목록' }).waitFor();
  await page.waitForTimeout(300);
  metrics.push({ screen: 'ledger-item', width, lotHeader: await dialog.getByRole('columnheader', { name: 'LOT번호' }).count() });
  await shot(page, 'ledger-item', width);
  await overflow(page, 'ledger-item', width);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 재고 0 포함(LOT별)
  await applyDetail(page, [['보기', 'LOT별'], ['재고 0', '포함']]);
  metrics.push({ screen: 'list-include-zero', width, rowCount: await grid.getByRole('button', { name: /수불 이력 보기/ }).count() });
  await shot(page, 'list-include-zero', width);
}
async function linkFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
  await openStatus(page);
  await page.getByRole('grid', { name: GRID }).getByRole('button', { name: '000012 수불 이력 보기' }).nth(1).click();
  const dialog = page.getByRole('dialog', { name: '재고 수불 이력' });
  await dialog.getByRole('grid', { name: '수불 이력 목록' }).waitFor();
  // 입고 번호는 이 fixture에서 입고현황이 없으므로 기초재고 이동은 별도 이력으로 확인한다: 첫 링크를 눌러 이동 여부만 기록한다.
  await dialog.getByRole('button', { name: 'MI-20261105-0001 문서 보기' }).click();
  await page.waitForTimeout(800);
  metrics.push({ screen: 'link-moved', width, url: page.url() });
  await shot(page, 'link-moved', width);
}
async function closingFlow(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
  currentStep = `closing-${width}`;
  await page.goto(`${baseUrl}/stock/closing`);
  const grid = page.getByRole('grid', { name: '재고마감 이력' });
  await grid.waitFor();
  await grid.getByText('화면 검증').first().waitFor();
  if (process.env.CLOSING_WARNING === '1') {
    await page.getByLabel('마감월').fill('2026-12');
    await page.getByRole('alert').waitFor();
  }
  await page.waitForTimeout(300);
  metrics.push({
    screen: 'closing-history',
    width,
    headers: await grid.locator('[role="columnheader"]').allTextContents(),
    rows: await grid.getByRole('row').count(),
    layout: await grid.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { gridWidth: rect.width, gridHeight: rect.height, scrollWidth: element.scrollWidth };
    }),
  });
  await shot(page, 'closing-history', width);
  await overflow(page, 'closing-history', width);
}

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
let failure = null;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  if (PROBE) {
    page.on('console', (message) => {
      if (message.type() === 'error') console.log('console.error:', message.text().slice(0, 160), '| step', currentStep);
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
  const flows = [
    ['status', statusFlow],
    ['view', viewFlow],
    ['link', linkFlow],
    ['closing', closingFlow],
  ];
  const requestedFlows = process.env.FLOWS?.split(',').map((name) => name.trim()).filter(Boolean);
  const selectedFlows = requestedFlows
    ? flows.filter(([name]) => requestedFlows.includes(name))
    : flows;
  const unknownFlows = requestedFlows?.filter((name) => !flows.some(([flowName]) => flowName === name)) ?? [];
  if (unknownFlows.length) throw new Error(`Unknown capture flow(s): ${unknownFlows.join(', ')}`);
  for (const width of WIDTHS) {
    for (const [label, flow] of selectedFlows) {
      try {
        await flow(page, width);
      } catch (error) {
        errors.push(`${label}@${width}: ${error.message.split('\n').slice(0, 4).join(' | ')} [${currentStep}]`);
        if (PROBE) await page.screenshot({ path: path.join(screenshotDir, `_probe-${label}-${width}.png`) });
      }
    }
  }
} catch (error) {
  failure = error;
} finally {
  await browser.close();
}
console.log(JSON.stringify({ metrics, requests, unhandled: [...unhandled], errors }, null, 2));
if (failure) console.error(failure);
if (errors.length || failure) process.exitCode = 1;

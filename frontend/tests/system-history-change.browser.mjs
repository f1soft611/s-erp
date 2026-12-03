import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

// 4173 개발 서버를 재사용하고(종료하지 않음) /api/v1 요청만 모킹해 업무 변경 이력 화면을 확인한다.
const output = path.resolve(import.meta.dirname, '../../docs/result/20261203/history-actor-login-id/screenshots');
const base = 'http://127.0.0.1:4173';
const full = { read: true, create: true, update: true, delete: true, excel: true };

const menus = [
  { menuId: 800, name: '환경설정', path: '/settings', children: [{
    menuId: 810, name: '시스템 관리', path: '/settings/system', children: [
      { menuId: 811, name: '이력관리', path: '/settings/system/history', permissions: { read: true, excel: true } },
    ],
  }] },
  { menuId: 900, name: '영업관리', path: '/sales', children: [{
    menuId: 910, name: '수주관리', path: '/sales/order', children: [
      { menuId: 911, name: '수주현황', path: '/sales/order/status', permissions: full },
    ],
  }] },
];

const snapshot = (remark, qty) => ({
  salesOrderId: 300, orderNo: 'SO-20261201-0001', status: '수주등록', remark, totalAmt: '220.00',
  createdBy: 'hong.gd', createdAt: '2026-12-01 09:00',
  details: [{ salesOrderDetailId: 450, lineNo: 1, materialCode: 'M-20', orderQty: qty, unitPrice: '100.00' }],
});
const history = [
  { changeHistoryId: 3, moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeNm: '수주', docId: 300, docNo: 'SO-20261201-0001',
    actionCd: 'UPDATE', changedBy: '51', changedByNm: '김변경', changedByLoginId: 'kim.cs', changedAt: '2026-12-01T10:20:30',
    beforeSnapshot: snapshot('긴급', '2.00'), afterSnapshot: snapshot('일반', '3.00') },
  { changeHistoryId: 2, moduleCd: 'SALES', docType: 'SALES_ORDER', docId: 301, docNo: 'SO-20261201-0002', docTypeNm: '수주',
    actionCd: 'DELETE', changedBy: '41', changedByNm: '홍길동', changedByLoginId: 'hong.gd', changedAt: '2026-12-01T09:40:00',
    beforeSnapshot: snapshot('삭제됨', '1.00'), afterSnapshot: null },
  { changeHistoryId: 1, moduleCd: 'SALES', docType: 'SALES_ORDER', docId: 300, docNo: 'SO-20261201-0001', docTypeNm: '수주',
    actionCd: 'CREATE', changedBy: '41', changedByNm: '홍길동', changedByLoginId: 'hong.gd', changedAt: '2026-12-01T09:00:00',
    beforeSnapshot: null, afterSnapshot: snapshot('긴급', '2.00') },
];
const order = {
  salesOrderId: 300, orderNo: 'SO-20261201-0001', orderDt: '2026-12-01', customerId: 10, customerCode: 'C-10',
  customerName: '거래처 10', salesDestinationId: 90, destinationCode: 'D-90', destinationName: '납품처 90',
  billingCustomerId: 10, billingCustomerCode: 'C-10', billingCustomerName: '거래처 10', quotNo: 'Q-1',
  deliveryDt: '2026-12-10', deliveryPlace: '본사 창고', deliveryMethod: '택배', status: '수주등록', totalAmt: 220,
  remark: '일반', createdBy: 'hong.gd', createdByName: '홍길동', createdAt: '2026-12-01 09:00', writer: false,
  details: [{ salesOrderDetailId: 450, lineNo: 1, materialId: 20, materialCode: 'M-20', materialName: '품목 20',
    orderQty: 3, unitPrice: 100, supplyAmt: 300, vatAmt: 30, totalAmt: 330, deliveryDt: '2026-12-10', shippedQty: 0, lineStatus: '대기' }],
};
const statusRow = {
  salesOrderId: 300, salesOrderDetailId: 450, orderNo: 'SO-20261201-0001', orderDt: '2026-12-01', customerCode: 'C-10',
  customerName: '거래처 10', status: '수주등록', lineNo: 1, materialCode: 'M-20', materialName: '품목 20', unit: 'EA',
  orderQty: 3, unitPrice: 100, supplyAmt: 300, vatAmt: 30, totalAmt: 330, shippedQty: 0, lineStatus: '대기',
};

await mkdir(output, { recursive: true });
// 로그인 공지 팝업(이 검증에서는 모킹하지 않은 API 실패)이 화면을 가리면 이번 로그인에서 닫는다.
const dismissNotice = async (page) => {
  const close = page.getByRole('button', { name: '이번 로그인에서 닫기' });
  try { await close.click({ timeout: 4000 }); } catch { /* 팝업 없음 */ }
};
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const unmatched = new Set();
  let historyForbidden = false;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'SYNTHETIC', userId: 'browser-test', accessToken: 'synthetic-token',
      refreshToken: '', expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const reply = (result, status = 200) => route.fulfill({
      status, headers, contentType: 'application/json',
      body: JSON.stringify(status === 200 ? { resultCode: 200, resultMessage: 'OK', result } : { resultCode: status, resultMessage: result }),
    });
    const p = url.pathname;
    if (p === '/api/v1/menus/my') return reply({ user: { userId: 'browser-test', name: '검증', roles: [] }, menus });
    if (p === '/api/v1/system/modules') return reply({ resultList: [
      { moduleId: 800, moduleCode: 'SETTINGS', moduleName: '환경설정', moduleUrl: '/settings', iconName: 'Settings', useAt: 'Y' },
      { moduleId: 900, moduleCode: 'SALES', moduleName: '영업관리', moduleUrl: '/sales', iconName: 'ShoppingCart', useAt: 'Y' },
    ] });
    if (p === '/api/v1/menus/favorites') return reply({ item: { folders: [], favorites: [] } });
    if (p === '/api/v1/common/system-date') return reply({ today: '2026-12-01' });
    if (p === '/api/v1/system/history/access') return reply({ resultList: [], resultCnt: 0 });
    if (p === '/api/v1/system/history/change') {
      assert.ok(!url.searchParams.has('tenantId'));
      return reply({ resultList: history, resultCnt: history.length });
    }
    if (p.startsWith('/api/v1/system/history/change/documents/')) {
      return historyForbidden ? reply('접근 권한이 없습니다.', 403)
        : reply({ resultList: history.filter((row) => row.docId === 300), resultCnt: 2 });
    }
    if (p === '/api/v1/sales/orders/300') return reply({ item: order });
    if (p.startsWith('/api/v1/sales/order-status')) return reply({ resultList: [statusRow], resultCnt: 1 });
    unmatched.add(p);
    return reply({});
  });

  // 1) 이력관리 > 업무 변경 이력 탭
  await page.goto(`${base}/settings/system/history`);
  await dismissNotice(page);
  await page.getByRole('tab', { name: '업무 변경 이력' }).click();
  await page.getByRole('button', { name: 'SO-20261201-0001 변경 내용 비교' }).first().waitFor({ timeout: 15000 });
  await page.getByText('김변경(kim.cs)').waitFor();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `가로 스크롤 ${width}`);
    await page.screenshot({ path: path.join(output, `history-change-tab-${width}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'SO-20261201-0001 변경 내용 비교' }).first().click();
  const compare = page.getByRole('dialog', { name: '변경 내용 비교' });
  await compare.getByRole('table', { name: '변경 내용 비교' }).waitFor();
  assert.ok(await compare.getByText('품목 1행 · 주문수량').isVisible());
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(output, `history-change-compare-${width}.png`) });
  }
  await page.keyboard.press('Escape');

  // 2) 수주현황 상세 > 더보기 > 이력보기
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}/sales/order/status`);
  await dismissNotice(page);
  await page.getByRole('button', { name: 'SO-20261201-0001 상세 보기' }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'SO-20261201-0001 상세 보기' }).click();
  const panel = page.getByRole('region', { name: '수주 상세' });
  await panel.getByText('홍길동').first().waitFor();
  await panel.getByRole('button', { name: '수주 더보기' }).click();
  await page.getByRole('menuitem', { name: '이력보기' }).click();
  const dialog = page.getByRole('dialog', { name: '변경 이력' });
  await dialog.getByText('김변경(kim.cs)').waitFor();
  await dialog.getByRole('button', { name: /변경 이력/ }).first().click();
  await dialog.getByRole('table', { name: '변경 내용 비교' }).waitFor();
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(output, `sales-order-history-${width}.png`) });
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await panel.isVisible(), 'Esc 후 수주 상세 패널 유지');

  // 3) 권한 없음(403)은 이력 대화상자 안에만 표시
  historyForbidden = true;
  await page.setViewportSize({ width: 1280, height: 900 });
  await panel.getByRole('button', { name: '수주 더보기' }).click();
  await page.getByRole('menuitem', { name: '이력보기' }).click();
  const denied = page.getByRole('dialog', { name: '변경 이력' });
  await denied.getByRole('alert').getByText('접근 권한이 없습니다.').waitFor();
  await page.screenshot({ path: path.join(output, 'sales-order-history-forbidden-1280.png') });

  assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`);
  console.log('unmatched api paths:', [...unmatched].join(', ') || '(none)');
  console.log('OK');
} finally {
  await browser.close();
}

// 수주 첨부 갱신·이미지 미리보기(20261208_004) 화면 검증. 기존 capture-sales-order-quotation.mjs와 같이 API는 가짜 응답(fixture)이다.
// 실행: 4173의 dev 서버를 재사용하고 frontend 폴더에서 `node scripts/capture-sales-order-attachments-followup.mjs`
// 결과: docs/result/20261208/sales-order-quotation-enhance/screenshots/followup-*.png, 시나리오별 결과 JSON을 표준출력으로 낸다.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright';

const baseUrl = 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261208/sales-order-quotation-enhance/screenshots');
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};
const permissions = { read: true, create: true, update: true, delete: true, excel: true };
const OLD_CAPTION = '접수방법 근거 파일입니다.';
const NEW_CAPTION = '수주에 필요한 파일(접수방법 근거 자료 등)을 첨부할 수 있습니다.';
const PREVIEW_ERROR = '이미지 미리보기를 불러오지 못했습니다.';

// ---- 실제 PNG(그라데이션 64x40) 만들기 ----
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makePng(width, height, seed) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      raw[rowStart + 1 + x * 3] = (x * 4 + seed) % 256;
      raw[rowStart + 2 + x * 3] = (y * 6 + seed * 2) % 256;
      raw[rowStart + 3 + x * 3] = 180 - ((x + y) % 120);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const pngSaved = makePng(64, 40, 10);
const pngComment = makePng(64, 40, 90);
const pdfBytes = Buffer.from('%PDF-1.4 fixture');

// ---- fixture 데이터 ----
const customers = [{ customerId: 10, customerCode: 'C-10', customerName: '거래처 10', useAt: 'Y', businessNo: '123-45-67890', presidentName: '홍길동' }];
const materials = [{ materialId: 20, materialCode: 'M-20', materialName: '품목 20', materialSpec: '10kg', unit: 'EA',
  materialTypeCode: 'FIN', useAt: 'Y', expiryedStatus: 'NONE' }];
const codeGroups = {
  SALES_RECEIPT_METHOD: { id: 901, items: [['EMAIL', '이메일'], ['FAX', '팩스'], ['PHONE', '전화'], ['VISIT', '방문'], ['PO', '발주서'], ['ETC', '기타']] },
  SALES_ORDER_TYPE: { id: 902, items: [['NORMAL', '일반'], ['SAMPLE', '샘플']] },
  SALES_TAX_TYPE: { id: 903, items: [['TAXABLE', '과세'], ['ZERO_RATED', '영세'], ['EXEMPT', '면세']] },
  SALES_ORDER_STATUS: { id: 904, items: [['수주등록', '수주등록'], ['생산대기', '생산대기']] },
  SALES_DELIVERY_METHOD: { id: 905, items: [['PARCEL', '택배']] },
};
const orderDetail = {
  salesOrderId: 300, orderNo: 'SO-20261208-0001', orderDt: '2026-12-08',
  customerId: 10, customerCode: 'C-10', customerName: '거래처 10',
  salesDestinationId: 90, destinationCode: 'D-90', destinationName: '납품처 90',
  billingCustomerId: 10, billingCustomerCode: 'C-10', billingCustomerName: '거래처 10',
  quotNo: null, deliveryDt: '2026-12-20', deliveryPlace: '본사 창고', deliveryMethod: 'PARCEL',
  receiptMethod: 'EMAIL', orderType: 'NORMAL', taxType: 'TAXABLE', vatIncludedAt: 'N',
  status: '수주등록', totalAmt: 3000, remark: '첨부 갱신 검증용',
  createdBy: 'fixture', createdByName: '화면 검증', createdAt: '2026-12-08 09:30', writer: true,
  details: [{
    salesOrderDetailId: 450, lineNo: 1, materialId: 20, materialCode: 'M-20', materialName: '품목 20', unit: 'EA',
    orderQty: 2, unitPrice: 1500, supplyAmt: 3000, vatAmt: 300, totalAmt: 3300, deliveryDt: '2026-12-20',
    shippedQty: 0, lineStatus: '대기', remark: '',
  }],
};
const statusRows = [{
  salesOrderId: 300, salesOrderDetailId: 450, orderNo: 'SO-20261208-0001', orderDt: '2026-12-08', customerCode: 'C-10',
  customerName: '거래처 10', quotNo: null, status: '수주등록', headerDeliveryDt: '2026-12-20', deliveryPlace: '본사 창고',
  deliveryMethod: 'PARCEL', remark: null, lineNo: 1, materialCode: 'M-20', materialName: '품목 20', unit: 'EA',
  orderQty: 2, unitPrice: 1500, supplyAmt: 3000, vatAmt: 300, totalAmt: 3300, deliveryDt: '2026-12-20', shippedQty: 0, lineStatus: '대기',
}];
const FAIL_COMMENT_FILE_ID = '802';
const commentFixture = {
  commentId: 501, ownerType: 'SALES_ORDER', ownerId: 300, parentCommentId: null, commentType: 'USER', content: '<p>이미지가 첨부된 댓글입니다.</p>',
  writerId: 'someone', writerName: '다른 사용자', createdAt: '2026-12-08T09:40:00', deletedYn: 'N',
  attachments: [
    { fileId: 801, fileName: 'comment-ok.png', mimeType: 'image/png', fileSize: pngComment.length },
    { fileId: Number(FAIL_COMMENT_FILE_ID), fileName: 'comment-broken.png', mimeType: 'image/png', fileSize: 100 },
    { fileId: 803, fileName: 'comment-doc.pdf', mimeType: 'application/pdf', fileSize: pdfBytes.length },
  ],
};

// ---- 가변 상태 ----
const state = { files: [], fileBytes: new Map(), nextFileId: 900, fileListCalls: 0, uploadCalls: 0, putCalls: 0, blobCalls: [] };
const unhandled = new Set();
const pageErrors = [];
const consoleErrors = [];
const results = [];

function menus() {
  return {
    user: { userId: 'fixture', name: '화면 검증', roles: ['TENANT_ADMIN'], roleName: 'TENANT_ADMIN' },
    menus: [{ menuId: 1, name: '영업관리', path: '/sales', icon: 'Storefront', children: [
      { menuId: 4, parentMenuId: 1, name: '수주관리', path: '/sales/order', children: [
        { menuId: 5, parentMenuId: 4, name: '수주등록', path: '/sales/order/create', permissions },
        { menuId: 6, parentMenuId: 4, name: '수주현황', path: '/sales/order/status', permissions },
      ] },
    ] }],
  };
}
const rule = (places) => ({ places, trailingZeros: 'AUTO', rounding: 'HALF_UP' });
const moduleRule = { number: rule(0), decimal: rule(2), currency: rule(0) };

function parseUpload(request) {
  const text = request.postDataBuffer()?.toString('latin1') ?? '';
  const fileName = /filename="([^"]+)"/.exec(text)?.[1] ?? 'unknown';
  const mimeType = /filename="[^"]+"\r\nContent-Type: ([^\r\n]+)/.exec(text)?.[1] ?? 'application/octet-stream';
  const ownerType = /name="ownerType"\r\n\r\n([^\r\n]+)/.exec(text)?.[1] ?? 'SALES_ORDER';
  const ownerId = /name="ownerId"\r\n\r\n([^\r\n]+)/.exec(text)?.[1] ?? '300';
  return { fileName, mimeType, ownerType, ownerId };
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
    // 첨부 다운로드(blob): 바이트를 그대로 내려 준다. 댓글 첨부 802는 일부러 500.
    if ((m = p.match(/^\/api\/v1\/common\/files\/(\d+)\/download$/)) && method === 'GET') {
      const ownerType = url.searchParams.get('ownerType');
      state.blobCalls.push(`${ownerType}:${m[1]}`);
      if (ownerType === 'SALES_ORDER_COMMENT') {
        if (m[1] === FAIL_COMMENT_FILE_ID) {
          await routeRef.fulfill({ status: 500, headers: cors, contentType: 'text/plain', body: 'fixture blob failure' });
          return;
        }
        await routeRef.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: pngComment });
        return;
      }
      const stored = state.fileBytes.get(m[1]);
      if (!stored) {
        await routeRef.fulfill({ status: 404, headers: cors, contentType: 'text/plain', body: 'not found' });
        return;
      }
      await routeRef.fulfill({ status: 200, headers: cors, contentType: stored.mimeType, body: stored.bytes });
      return;
    }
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
      result = { resultList: [{ salesDestinationId: 90, customerId: Number(url.searchParams.get('customerId')), destinationCode: 'D-90', destinationName: '납품처 90' }] };
    } else if (p === '/api/v1/sales/orders/unit-price') {
      result = { item: { unitPrice: 1500, currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'N' } };
    } else if (p === '/api/v1/sales/order-status') result = { resultList: statusRows, resultCnt: statusRows.length };
    else if (p === '/api/v1/sales/orders/300' && method === 'GET') result = { item: orderDetail };
    else if (p === '/api/v1/sales/orders/300' && method === 'PUT') { state.putCalls += 1; result = { item: orderDetail }; }
    else if (p === '/api/v1/common/files/upload' && method === 'POST') {
      state.uploadCalls += 1;
      const upload = parseUpload(request);
      const fileId = state.nextFileId;
      state.nextFileId += 1;
      const bytes = upload.mimeType.startsWith('image/') ? pngSaved : pdfBytes;
      state.fileBytes.set(String(fileId), { bytes, mimeType: upload.mimeType });
      const item = { fileId, fileName: upload.fileName, fileSize: bytes.length, mimeType: upload.mimeType, ownerType: upload.ownerType, ownerId: upload.ownerId };
      state.files.push(item);
      result = { item };
    } else if (p === '/api/v1/common/files' && method === 'GET') {
      state.fileListCalls += 1;
      result = { resultList: state.files.filter((file) => file.ownerType === url.searchParams.get('ownerType')) };
    } else if (p === '/api/v1/common/comments' && method === 'GET') {
      const isOrder = url.searchParams.get('ownerType') === 'SALES_ORDER';
      result = { comments: isOrder ? [commentFixture] : [], hasPrevious: false, resultCnt: isOrder ? 1 : 0 };
    } else if (p === '/api/v1/common/comments/mention-users') result = { resultList: [] };
    else if (p === '/api/v1/system/change-history' || p.startsWith('/api/v1/system/history')) result = { resultList: [] };
    else {
      unhandled.add(`${method} ${p}`);
      result = { resultList: [] };
    }
    await routeRef.fulfill({ headers: cors, json: { resultCode: '200', resultMessage: 'Fixture only', result } });
  });
}

// ---- 헬퍼 ----
const shot = (page, name) => page.screenshot({ path: path.join(screenshotDir, name) });
async function scenario(name, fn, page) {
  try {
    await fn();
    results.push({ scenario: name, status: 'pass' });
  } catch (error) {
    results.push({ scenario: name, status: 'fail', error: String(error.message).split('\n').slice(0, 8).join(' | ') });
    await shot(page, `followup-fail-${name}.png`).catch(() => {});
  }
}
async function closeViewer(page) {
  const dialog = page.getByRole('dialog');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}
async function assertViewerOpen(page, alt) {
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ state: 'visible' });
  const img = dialog.getByRole('img', { name: alt });
  await img.waitFor({ state: 'visible' });
  const natural = await img.evaluate((el) => ({ w: el.naturalWidth, complete: el.complete }));
  assert.ok(natural.complete && natural.w > 0, `viewer image decoded: ${JSON.stringify(natural)}`);
}
const panelAttachments = (page) => page.getByRole('group', { name: '첨부파일' });

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 200));
  });
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'VISUAL_FIXTURE', userId: 'fixture', accessToken: 'fixture-not-a-real-token', refreshToken: '',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await route(page);

  // A) 수정 저장 후 상세 패널 첨부 목록이 수동 재조회 없이 갱신된다.
  let listCallsAfterOpen = 0;
  await scenario('a-status-edit-refreshes-attachments', async () => {
    await page.goto(`${baseUrl}/sales/order/status?salesOrderId=300`);
    await page.getByText('수주번호: SO-20261208-0001').waitFor();
    const group = panelAttachments(page);
    await group.waitFor();
    await group.getByText('첨부파일이 없습니다').waitFor();
    assert.equal(await group.getByText('evidence.pdf').count(), 0);
    await shot(page, 'followup-status-attachments-empty-1280.png');
    listCallsAfterOpen = state.fileListCalls;

    await page.getByRole('button', { name: '수주 더보기' }).click();
    await page.getByRole('menuitem', { name: '수정', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /수주 수정/ });
    await dialog.waitFor();
    await dialog.getByRole('region', { name: '수주 입력 내용' }).waitFor();
    const input = dialog.getByTestId('sales-order-attachment-input');
    await input.setInputFiles([
      { name: 'order-photo.png', mimeType: 'image/png', buffer: pngSaved },
      { name: 'evidence.pdf', mimeType: 'application/pdf', buffer: pdfBytes },
    ]);
    await dialog.getByText('order-photo.png').first().waitFor();
    await dialog.getByText('evidence.pdf').first().waitFor();
    await shot(page, 'followup-status-edit-dialog-pending-1280.png');
    await dialog.getByRole('button', { name: '저장', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    // 다이얼로그가 닫힌 뒤 패널 첨부 목록에 새 파일이 보여야 한다(수동 재조회 없음).
    await panelAttachments(page).getByText('evidence.pdf').waitFor();
    await panelAttachments(page).getByText('order-photo.png').waitFor();
    // 첨부파일만 추가한 저장은 수주 본문 PUT 없이 업로드만 한다(SalesOrderCreatePage hasOrderChanges).
    assert.equal(state.putCalls, 0, 'files-only save does not PUT the order body');
    assert.equal(state.uploadCalls, 2, 'two uploads');
    assert.ok(state.fileListCalls > listCallsAfterOpen, 'attachments were re-fetched by the panel on its own');
    await panelAttachments(page).scrollIntoViewIfNeeded();
    await shot(page, 'followup-status-attachments-refreshed-1280.png');
  }, page);

  // B) 저장된 이미지는 목록 위 미리보기 영역, 목록 행에는 아이콘+이름+다운로드만
  await scenario('b-saved-image-preview-strip', async () => {
    const group = panelAttachments(page);
    await group.scrollIntoViewIfNeeded();
    const strip = group.getByTestId('sales-order-attachment-image-previews');
    await strip.waitFor();
    const button = strip.getByRole('button', { name: /^이미지 미리보기 1: order-photo\.png$/ });
    await button.waitFor();
    await strip.locator('img').first().waitFor();
    const list = group.getByTestId('sales-order-attachments-uploaded');
    await list.waitFor();
    assert.equal(await list.locator('img').count(), 0, 'no thumbnail inside the file list rows');
    assert.equal(await strip.getByRole('button').count(), 1, 'only the image (not pdf) is previewed');
    const stripBox = await strip.boundingBox();
    const listBox = await list.boundingBox();
    assert.ok(stripBox.y + stripBox.height <= listBox.y + 1, `strip above list ${JSON.stringify({ stripBox, listBox })}`);
    const buttonBox = await button.boundingBox();
    assert.ok(Math.abs(buttonBox.width - 112) < 2 && Math.abs(buttonBox.height - 76) < 2, `button 112x76 but ${JSON.stringify(buttonBox)}`);
    // 목록 행: 파일명과 다운로드만
    const row = list.getByText('order-photo.png').first();
    await row.waitFor();
    assert.ok(await list.getByRole('button').count() >= 2, 'download buttons exist in list rows');
    await shot(page, 'followup-saved-image-preview-strip-1280.png');
    await button.click();
    await assertViewerOpen(page, 'order-photo.png');
    await shot(page, 'followup-saved-image-viewer-1280.png');
    await closeViewer(page);
    // 375px
    await page.setViewportSize({ width: 375, height: 900 });
    await page.waitForTimeout(400);
    await group.scrollIntoViewIfNeeded();
    await strip.waitFor();
    await shot(page, 'followup-saved-image-preview-strip-375.png');
    const metric = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    results.push({ scenario: 'b-375-overflow', status: metric.scrollWidth <= 376 ? 'pass' : 'fail', metric });
    await strip.getByRole('button').first().click();
    await assertViewerOpen(page, 'order-photo.png');
    await shot(page, 'followup-saved-image-viewer-375.png');
    await closeViewer(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(300);
  }, page);

  // C) 댓글 이미지 미리보기
  await scenario('c-comment-image-preview', async () => {
    const comments = page.getByTestId('owner-comments-section');
    await comments.scrollIntoViewIfNeeded();
    const previews = comments.getByTestId('comment-image-previews-501');
    await previews.waitFor();
    const okButton = previews.getByRole('button', { name: /댓글 이미지 미리보기 1: comment-ok\.png/ });
    await okButton.waitFor();
    // 실패한 blob(802)은 미리보기 버튼 없이 오류 문구
    await previews.getByRole('alert').filter({ hasText: PREVIEW_ERROR }).waitFor();
    assert.equal(await previews.getByRole('button').count(), 1, 'only the successful image gets a button');
    assert.ok(state.blobCalls.includes('SALES_ORDER_COMMENT:801'));
    assert.ok(state.blobCalls.includes('SALES_ORDER_COMMENT:802'));
    assert.ok(!state.blobCalls.includes('SALES_ORDER_COMMENT:803'), 'pdf attachment is not fetched');
    await shot(page, 'followup-comment-image-preview-1280.png');
    await okButton.click();
    await assertViewerOpen(page, 'comment-ok.png');
    await shot(page, 'followup-comment-image-viewer-1280.png');
    await closeViewer(page);
  }, page);

  // D) 안내 문구 (상세 패널)
  await scenario('d-caption-detail-panel', async () => {
    const group = panelAttachments(page);
    await group.getByText(NEW_CAPTION, { exact: true }).waitFor();
    const body = await page.evaluate(() => document.body.innerText);
    assert.ok(!body.includes(OLD_CAPTION), 'old caption absent on status panel');
  }, page);

  // B2 + D) 등록 화면: 저장 전(로컬) 이미지 미리보기, pdf는 미리보기 없음, 안내 문구
  await scenario('b2-create-pending-local-image', async () => {
    await page.goto(`${baseUrl}/sales/order/create`);
    await page.getByRole('region', { name: '수주 입력 내용' }).waitFor();
    const group = panelAttachments(page);
    await group.waitFor();
    await group.scrollIntoViewIfNeeded();
    await group.getByText(NEW_CAPTION, { exact: true }).waitFor();
    assert.ok(!(await page.evaluate(() => document.body.innerText)).includes(OLD_CAPTION), 'old caption absent on create page');
    assert.equal(await group.getByTestId('sales-order-attachment-image-previews').count(), 0, 'no strip when no images');
    await page.getByTestId('sales-order-attachment-input').setInputFiles([
      { name: 'pending-photo.png', mimeType: 'image/png', buffer: pngSaved },
      { name: 'pending-doc.pdf', mimeType: 'application/pdf', buffer: pdfBytes },
    ]);
    const strip = group.getByTestId('sales-order-attachment-image-previews');
    await strip.waitFor();
    const button = strip.getByRole('button', { name: /^이미지 미리보기 1: pending-photo\.png$/ });
    await button.waitFor();
    assert.equal(await strip.getByRole('button').count(), 1, 'pdf has no preview');
    const pending = group.getByTestId('sales-order-attachments-pending');
    await pending.getByText('pending-doc.pdf').waitFor();
    assert.equal(await pending.locator('img').count(), 0, 'no thumbnail in pending list rows');
    await group.getByText('저장 대기').first().waitFor();
    await shot(page, 'followup-create-pending-image-preview-1280.png');
    await button.click();
    await assertViewerOpen(page, 'pending-photo.png');
    await closeViewer(page);
    await page.setViewportSize({ width: 375, height: 900 });
    await page.waitForTimeout(400);
    await group.scrollIntoViewIfNeeded();
    await shot(page, 'followup-create-pending-image-preview-375.png');
    const metric = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    results.push({ scenario: 'b2-375-overflow', status: metric.scrollWidth <= 376 ? 'pass' : 'fail', metric });
    await page.setViewportSize({ width: 1280, height: 900 });
  }, page);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ results, unhandled: [...unhandled], pageErrors, consoleErrors, counts: {
  fileListCalls: state.fileListCalls, uploadCalls: state.uploadCalls, putCalls: state.putCalls, blobCalls: state.blobCalls } }, null, 2));
if (results.some((entry) => entry.status === 'fail') || pageErrors.length) process.exitCode = 1;

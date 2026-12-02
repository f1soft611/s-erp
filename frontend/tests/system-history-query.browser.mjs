import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const output = path.resolve(import.meta.dirname, '../../docs/result/20261202/system-history-query/screenshots');
const requests = [];
const menus = [{ menuId: 800, name: '환경설정', path: '/settings', children: [{
  menuId: 810, name: '시스템 관리', path: '/settings/system', children: [
    { menuId: 811, name: '이력관리', path: '/settings/system/history', permissions: { read: true, excel: true } },
  ],
}] }];

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => {
    localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 'SYNTHETIC', userId: 'browser-test', accessToken: 'synthetic-token',
      refreshToken: '', expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }));
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    let result = {};
    if (p === '/api/v1/menus/my') result = { user: { userId: 'browser-test', name: '검증', roles: [] }, menus };
    else if (p === '/api/v1/system/modules') result = { resultList: [
      { moduleId: 800, moduleCode: 'SETTINGS', moduleName: '환경설정', moduleUrl: '/settings', iconName: 'Settings', useAt: 'Y' },
      { moduleId: 900, moduleCode: 'SALES', moduleNm: '영업관리', moduleName: '영업관리', moduleUrl: '/sales', useAt: 'Y' },
      { moduleId: 901, moduleCode: 'MATERIALS', moduleNm: '구매자재', moduleName: '구매자재', moduleUrl: '/materials', useAt: 'Y' },
    ] };
    else if (p === '/api/v1/co/master/common-code/groups') result = { resultList: [
      { commonCodeGroupId: 1, groupCode: 'CHANGE_MODULE', useAt: 'Y' },
      { commonCodeGroupId: 2, groupCode: 'CHANGE_DOC_TYPE', useAt: 'Y' },
      { commonCodeGroupId: 3, groupCode: 'CHANGE_ACTION', useAt: 'Y' },
    ] };
    else if (p === '/api/v1/co/master/common-code/groups/1/items') result = { resultList: [
      { commonCodeItemId: 10, itemCode: 'SALES', itemNm: '영업관리', useAt: 'Y' },
      { commonCodeItemId: 11, itemCode: 'MATERIALS', itemNm: '구매자재', useAt: 'Y' },
    ] };
    else if (p === '/api/v1/co/master/common-code/groups/2/items') result = { resultList: [
      { commonCodeItemId: 20, itemCode: 'SALES_ORDER', itemNm: '수주', parentItemId: 10, useAt: 'Y' },
      { commonCodeItemId: 21, itemCode: 'PURCHASE_ORDER', itemNm: '발주', parentItemId: 11, useAt: 'Y' },
    ] };
    else if (p === '/api/v1/co/master/common-code/groups/3/items') result = { resultList: [] };
    else if (p === '/api/v1/menus/favorites') result = { item: { folders: [], favorites: [] } };
    else if (p === '/api/v1/common/system-date') result = { today: '2026-12-02' };
    else if (p === '/api/v1/system/history/access') result = { resultList: [], resultCnt: 0 };
    else if (p === '/api/v1/system/history/change') {
      requests.push(url);
      result = { resultList: [{
        changeHistoryId: 1, moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeNm: '수주',
        docId: 1, docNo: 'SO-TEST', actionCd: 'UPDATE', changedBy: 'test',
        changedByNm: '테스트', changedAt: '2026-12-02T10:00:00',
        beforeSnapshot: {}, afterSnapshot: {},
      }], resultCnt: 1 };
    } else if (p === '/api/v1/system/mail-history') {
      requests.push(url);
      result = { resultList: [{
        mailId: 1, mailTypeCd: 'DOCUMENT_SHARE', recipientName: '테스트', recipientEmail: 'test@example.invalid',
        subject: '테스트 메일', statusCd: 'SENT', sentAt: '2026-12-02T10:00:00',
        createdAt: '2026-12-02T10:00:00', receiptStatus: 'UNCONFIRMED',
      }], resultCnt: 1 };
    }
    return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ resultCode: 200, resultMessage: 'OK', result }) });
  });
  await page.goto('http://127.0.0.1:4173/settings/system/history');
  const closeNotice = page.getByRole('button', { name: '이번 로그인에서 닫기' });
  try { await closeNotice.click({ timeout: 3000 }); } catch { /* 공지 없음 */ }
  await page.getByRole('tab', { name: '업무 변경 이력' }).click();
  await page.getByRole('button', { name: 'SO-TEST 변경 내용 비교' }).waitFor();
  assert.equal(requests.at(-1).searchParams.get('unpaged'), 'true');
  assert.equal(requests.at(-1).searchParams.get('recentOnly'), 'true');
  await page.getByRole('button', { name: '상세 검색 열기' }).click();
  assert.equal(await page.getByRole('switch', { name: '최근 이력만 보기' }).isChecked(), true);
  const search = page.getByRole('dialog', { name: '상세 검색' });
  await search.getByLabel('모듈').click();
  await page.getByRole('option', { name: '영업관리' }).click();
  await search.getByLabel('문서 종류').click();
  assert.equal(await page.getByRole('option', { name: '수주' }).count(), 1);
  assert.equal(await page.getByRole('option', { name: '발주' }).count(), 0);
  await page.keyboard.press('Escape');
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(output, `change-${width}.png`) });
  }
  await page.getByRole('button', { name: '검색 닫기', exact: true }).click();
  await page.getByRole('tab', { name: '메일 발송 이력' }).click();
  await page.getByText('테스트 메일').waitFor();
  assert.equal(requests.at(-1).searchParams.get('unpaged'), 'true');
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(output, `mail-${width}.png`) });
  }
} finally {
  await browser.close();
}

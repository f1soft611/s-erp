// 공유하기·메일 대화상자 실제 브라우저 확인(375/768/1280px). API는 page.route로 대체한다.
// 실행: 4173에서 dev 서버가 떠 있는 상태에서 `node tests/document-share-dialog.browser.mjs`
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const baseUrl = process.env.DOCUMENT_SHARE_BASE_URL ?? 'http://127.0.0.1:4173';
const screenshotDir = path.resolve(import.meta.dirname, '../../docs/result/20261130/document-share/screenshots');
const viewports = [375, 768, 1280];
const CONFLICT = '이미 공유 중인 문서입니다. 기존 공유를 취소한 뒤 다시 공유하세요.';
const ok = (result) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ resultCode: 200, result }) });
const history = [
  { shareId: 5, docTitle: 't', status: 'ACTIVE', expiresAt: '2026-12-08T09:01:09', createdBy: 'u', createdAt: '2026-12-01T09:01:09', mine: true },
  { shareId: 4, docTitle: 't', status: 'CANCELED', expiresAt: '2026-12-08T08:56:44', createdBy: 'u', createdAt: '2026-12-01T08:56:42', mine: true },
  { shareId: 3, docTitle: 't', status: 'EXPIRED', expiresAt: '2026-11-27T10:00:00', createdBy: 'u', createdAt: '2026-11-20T10:00:00', mine: false },
];

await fs.mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    window.localStorage.setItem('s-erp-auth', JSON.stringify({
      tenantCode: 't', userId: 'u', accessToken: 'x', refreshToken: 'y',
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    }));
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  let conflict = false;
  await page.route('**/api/v1/common/shares**', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill(ok({ resultList: conflict ? [history[0], ...history.slice(1)] : history }));
    if (request.method() === 'POST' && request.url().endsWith('/shares')) {
      return conflict
        ? route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: CONFLICT }) })
        : route.fulfill(ok({ shareId: 5, url: 'http://localhost:4173/share/pfzyNWBL52SWXptjdbp0vnR0oAjMouN2rGsl_paHoS8', code: 'CTEGXHTX', expiresAt: '2026-12-08T09:01:09' }));
    }
    return route.fulfill(ok({}));
  });

  for (const width of viewports) {
    await page.setViewportSize({ width, height: width >= 768 ? 1100 : 900 });

    // 공유 완료 상태
    conflict = false;
    await page.goto(`${baseUrl}/tests/document-share-preview.html`);
    await page.getByRole('button', { name: '공유' }).click();
    await page.getByRole('menuitem', { name: '공유하기' }).click();
    const dialog = page.getByRole('dialog', { name: '공유하기' });
    await dialog.getByRole('group', { name: '공유 내용' }).waitFor();
    assert.equal(await dialog.getByText('CTEGXHTX').count(), 1);
    assert.equal(await dialog.getByRole('list', { name: '공유 이력' }).getByRole('listitem').count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
      `${width}px: 페이지에 가로 스크롤이 생겼습니다.`);
    const box = await dialog.locator('.MuiDialogContent-root').evaluate((el) => ({ over: el.scrollWidth > el.clientWidth + 1 }));
    assert.equal(box.over, false, `${width}px: 대화상자 본문이 가로로 넘칩니다.`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(screenshotDir, `share-dialog-${width}.png`) });

    // 이미 공유 중인 상태
    conflict = true;
    await page.goto(`${baseUrl}/tests/document-share-preview.html`);
    await page.getByRole('button', { name: '공유' }).click();
    await page.getByRole('menuitem', { name: '공유하기' }).click();
    const conflictDialog = page.getByRole('dialog', { name: '공유하기' });
    await conflictDialog.getByRole('alert').waitFor();
    assert.match(await conflictDialog.getByRole('alert').innerText(), /취소한 뒤/);
    assert.equal(await conflictDialog.getByRole('button', { name: '새로 공유하기' }).isDisabled(), true);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(screenshotDir, `share-dialog-conflict-${width}.png`) });

    // 메일 대화상자
    await page.goto(`${baseUrl}/tests/document-share-preview.html`);
    await page.getByRole('button', { name: '공유' }).click();
    await page.getByRole('menuitem', { name: '메일로 보내기' }).click();
    await page.getByRole('dialog', { name: '메일로 보내기' }).getByLabel('메일 주소').waitFor();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(screenshotDir, `mail-dialog-${width}.png`) });
  }

  assert.deepEqual(pageErrors, [], `페이지 오류: ${pageErrors.join(' | ')}`);
  console.log('OK: 공유·메일 대화상자 브라우저 검증 통과');
} finally {
  await browser.close();
}

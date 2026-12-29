import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const shots = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/result/20261229/tenant-db-creation/screenshots');
await mkdir(shots, { recursive: true });
const row = (tenantId, tenantCode, tenantName, dbName, central) => ({
  tenantId, tenantCode, tenantName, dbName, dbStatus: 'NORMAL', appliedVersion: null, useAt: 'Y', central,
});
const rows = [row(1, 'T1000000001', '플랫폼', 's-erp_central', true), row(2, 'T2000000001', '예시상사', 'serp_t2000000001', false),
  { ...row(3, 'T3000000001', '실패상사', 'serp_t3000000001', false), dbStatus: 'FAILED', failedStep: 'SEED' }];
const json = (body) => ({ contentType: 'application/json', body: JSON.stringify({ resultCode: 200, result: body }) });

const browser = await chromium.launch({ headless: true });

try {
  for (const width of [375, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__tenant-page', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root" style="height:100vh;display:flex;flex-direction:column"></div></body></html>',
    }));
    let failing = false;
    await page.route('**/api/v1/system/tenant-databases', (route) => (failing
      ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ resultCode: 500, resultMessage: '오류' }) })
      : route.fulfill(route.request().method() === 'POST'
        ? json({ item: { tenantId: 4, dbStatus: 'NORMAL', loginId: 'admin', temporaryPassword: 'SAMPLE-ONLY' } })
        : json({ resultList: rows }))));
    // 서비스가 로그인 세션을 확인하므로 모의 세션을 넣는다(API 응답도 모의).
    await page.addInitScript(() => window.localStorage.setItem('s-erp-auth', JSON.stringify({
      accessToken: 'browser-check', expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })));
    await page.goto('http://127.0.0.1:4173/__tenant-page');
    await page.evaluate(async () => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material_styles.js');
      const { createAppTheme } = await import('/src/theme/theme.ts');
      const { TenantManagementPage } = await import('/src/pages/settings/platform/tenants/TenantManagementPage.tsx');
      ReactDOM.createRoot(document.getElementById('root')).render(
        React.createElement(ThemeProvider, { theme: createAppTheme('light') },
          React.createElement(TenantManagementPage, {
            isPlatformAdmin: true,
            selectedMenuPermissions: { read: true, create: true, update: true, delete: false },
            breadcrumbItems: ['환경설정', '플랫폼 관리', '테넌트관리'],
          })),
      );
    });
    await page.getByText('예시상사').first().waitFor({ state: 'attached' });
    await page.waitForTimeout(1500);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `list-${width}.png`) });

    await page.getByRole('button', { name: '등록', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /사업자등록번호/ }).fill('1234567890');
    await dialog.getByRole('textbox', { name: /회사명/ }).fill('테스트상사');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `register-step1-${width}.png`) });
    await dialog.getByRole('button', { name: '다음' }).click();
    await dialog.getByRole('textbox', { name: /이름/ }).fill('홍길동');
    await dialog.getByRole('textbox', { name: /이메일/ }).fill('admin@example.com');
    await dialog.getByRole('textbox', { name: /로그인 ID/ }).fill('admin');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `register-step2-${width}.png`) });
    await dialog.getByRole('button', { name: '다음' }).click();
    await dialog.getByText('serp_t1234567890').waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `register-step3-${width}.png`) });

    await dialog.getByRole('button', { name: 'DB 생성' }).click();
    await dialog.getByText('SAMPLE-ONLY').waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `created-${width}.png`) });
    await dialog.getByRole('button', { name: '닫기' }).last().click();
    await dialog.waitFor({ state: 'detached' });

    await page.getByRole('button', { name: '실패상사 상세' }).click();
    await page.getByRole('dialog').getByText('기초 데이터 입력').waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `failed-detail-${width}.png`) });
    await page.getByRole('dialog').getByRole('button', { name: '닫기' }).last().click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    failing = true;
    await page.getByRole('button', { name: '조회', exact: true }).click();
    await page.getByText('테넌트 목록을 조회하지 못했습니다.').waitFor();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `load-error-${width}.png`) });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `page overflow at ${width}: ${overflow}`);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('ok', width);
  }
} finally {
  await browser.close();
}

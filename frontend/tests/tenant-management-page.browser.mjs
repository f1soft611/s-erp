import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const shots = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/result/20261228/tenant-management/screenshots');
await mkdir(shots, { recursive: true });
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

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `page overflow at ${width}: ${overflow}`);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('ok', width);
  }
} finally {
  await browser.close();
}

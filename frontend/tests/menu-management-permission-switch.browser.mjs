import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const screenshotDirectory = path.resolve(
  scriptDirectory,
  '../../docs/result/20261201/system-menu-permission-switch/screenshots',
);
await mkdir(screenshotDirectory, { recursive: true });

const allCodes = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'EXCEL'];
const menus = [
  { menuId: 3, moduleId: 1, moduleNm: '환경설정', parentMenuId: null, menuCode: 'ST_SYSTEM', menuNm: '시스템 관리', menuUrl: '/settings/system', sortOrder: 1, useAt: 'Y', hasChildren: true, permissionCodes: [], platformOnlyAt: 'N' },
  { menuId: 4, moduleId: 1, moduleNm: '환경설정', parentMenuId: 3, menuCode: 'ST_ROLES', menuNm: '권한관리', menuUrl: '/settings/system/roles', sortOrder: 1, useAt: 'Y', hasChildren: false, permissionCodes: ['READ'], platformOnlyAt: 'N' },
  { menuId: 5, moduleId: 1, moduleNm: '환경설정', parentMenuId: 3, menuCode: 'ST_MENUS', menuNm: '메뉴관리', menuUrl: '/settings/system/menus', sortOrder: 2, useAt: 'Y', hasChildren: false, permissionCodes: allCodes, platformOnlyAt: 'N' },
  { menuId: 9, moduleId: 1, moduleNm: '환경설정', parentMenuId: 3, menuCode: 'ST_MODULE', menuNm: '모듈관리', menuUrl: '/settings/system/modules', sortOrder: 3, useAt: 'Y', hasChildren: false, permissionCodes: ['READ', 'UPDATE'], platformOnlyAt: 'Y' },
];
const roles = [
  { roleId: 1, roleNm: '운영자', roleCode: 'OPERATOR', useAt: 'Y' },
  { roleId: 9, roleNm: '플랫폼 관리자', roleCode: 'PLATFORM_ADMIN', useAt: 'Y', protectedRole: true },
];
const permissions = [
  { permissionId: 1, permissionCode: 'READ', permissionName: '조회', sortOrder: 10 },
  { permissionId: 2, permissionCode: 'CREATE', permissionName: '등록', sortOrder: 20 },
  { permissionId: 3, permissionCode: 'UPDATE', permissionName: '수정', sortOrder: 30 },
  { permissionId: 4, permissionCode: 'DELETE', permissionName: '삭제', sortOrder: 40 },
  { permissionId: 5, permissionCode: 'EXCEL', permissionName: '엑셀', sortOrder: 50 },
];

const browser = await chromium.launch({ headless: true });

async function openPage(isPlatformAdmin) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    localStorage.setItem(
      's-erp-auth',
      JSON.stringify({
        tenantCode: 'TEST',
        userId: 'test',
        accessToken: 'test-token',
        refreshToken: '',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }),
    );
  });
  const json = (body) => ({ contentType: 'application/json', body: JSON.stringify({ result: body }) });
  await page.route('**/api/v1/system/modules', (route) =>
    route.fulfill(json({ resultList: [{ moduleId: 1, moduleNm: '환경설정', useAt: 'Y' }] })),
  );
  await page.route('**/api/v1/system/roles', (route) =>
    route.fulfill(json({ resultList: isPlatformAdmin ? roles : roles.filter((role) => !role.protectedRole) })),
  );
  await page.route('**/api/v1/system/permissions', (route) =>
    route.fulfill(json({ resultList: permissions })),
  );
  await page.route('**/api/v1/system/menus?**', (route) =>
    route.fulfill(
      json({ resultList: isPlatformAdmin ? menus : menus.filter((menu) => menu.platformOnlyAt !== 'Y') }),
    ),
  );
  await page.route('**/__menu-permission-switch', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div></body></html>',
    }),
  );
  await page.goto('http://127.0.0.1:4173/__menu-permission-switch');
  await page.evaluate(async (platform) => {
    const { default: RefreshRuntime } = await import('/@react-refresh');
    RefreshRuntime.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => (type) => type;
    window.__vite_plugin_react_preamble_installed__ = true;
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const { ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material_styles.js');
    const { createAppTheme } = await import('/src/theme/theme.ts');
    const { MenuManagementPage } = await import('/src/pages/settings/system/menus/MenuManagementPage.tsx');
    const full = { read: true, create: true, update: true, delete: true, excel: true };
    const props = {
      selectedModule: {
        id: 'settings',
        name: '환경설정',
        icon: null,
        tree: [{ id: 'menus', name: '메뉴관리', pageKey: 'menus', permissions: full }],
        menus: [],
      },
      currentMenuName: '메뉴 관리',
      content: { title: '메뉴 관리', description: '메뉴를 관리합니다.', cards: [], items: [] },
      isPlatformAdmin: platform,
    };
    ReactDOM.createRoot(document.getElementById('root')).render(
      React.createElement(
        ThemeProvider,
        { theme: createAppTheme() },
        React.createElement(MenuManagementPage, props),
      ),
    );
  }, isPlatformAdmin);
  return page;
}

try {
  // 1) 플랫폼 관리자: PLATFORM_ADMIN 권한이 선택지에 보이고, 모듈관리(플랫폼 전용) 메뉴도 보인다.
  const platform = await openPage(true);
  const platformSelector = platform.getByRole('combobox', { name: '권한 선택' });
  await platformSelector.waitFor();
  await platformSelector.click();
  await platform.getByRole('option', { name: '플랫폼 관리자' }).waitFor();
  await platform.waitForTimeout(600);
  await platform.screenshot({ path: path.join(screenshotDirectory, '01-platform-admin-role-options.png') });
  await platform.getByRole('option', { name: '운영자' }).click();
  await platform.getByRole('grid', { name: 'F1-TREE 메뉴 관리' }).waitFor();
  await platform.getByText('모듈관리').first().waitFor();
  assert.equal(await platform.getByText('메뉴 구조는 플랫폼 관리자만 변경할 수 있습니다').count(), 0);
  await platform.screenshot({ path: path.join(screenshotDirectory, '02-platform-admin-menu-grid.png') });

  // 2) 플랫폼 관리자: 신규 등록 폼에 '플랫폼 전용 화면' 체크가 있다.
  const grid = platform.getByRole('grid', { name: 'F1-TREE 메뉴 관리' });
  await grid.getByRole('gridcell', { name: '시스템 관리' }).first().click({ button: 'right', force: true });
  await platform.getByRole('menuitem', { name: '행 추가' }).click();
  const dialog = platform.getByRole('dialog', { name: '신규 등록' });
  await dialog.waitFor();
  await dialog.getByRole('checkbox', { name: /플랫폼 전용 화면/ }).check();
  await platform.screenshot({ path: path.join(screenshotDirectory, '03-platform-admin-new-menu-platform-only-form.png') });
  await platform.close();

  // 3) 일반 사용자: PLATFORM_ADMIN 권한과 플랫폼 전용 메뉴가 보이지 않고 구조 편집이 잠긴다.
  const user = await openPage(false);
  const userSelector = user.getByRole('combobox', { name: '권한 선택' });
  await userSelector.waitFor();
  await userSelector.click();
  await user.getByRole('option', { name: '운영자' }).waitFor();
  assert.equal(await user.getByRole('option', { name: '플랫폼 관리자' }).count(), 0);
  await user.waitForTimeout(600);
  await user.screenshot({ path: path.join(screenshotDirectory, '04-user-role-options-without-platform-admin.png') });
  await user.getByRole('option', { name: '운영자' }).click();
  await user.getByRole('grid', { name: 'F1-TREE 메뉴 관리' }).waitFor();
  await user.getByText('메뉴 구조는 플랫폼 관리자만 변경할 수 있습니다').waitFor();
  assert.equal(await user.getByText('모듈관리').count(), 0);
  assert.equal(await user.getByRole('button', { name: '삭제', exact: true }).first().isDisabled(), true);
  await user.screenshot({ path: path.join(screenshotDirectory, '05-user-menu-grid-grant-only.png') });
  await user.close();
} finally {
  await browser.close();
}

console.log('Menu management permission switch browser checks passed.');

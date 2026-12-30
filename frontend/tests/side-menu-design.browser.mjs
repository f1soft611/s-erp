// 좌측 메뉴 디자인 확인: 패널 폭, 선택 띠, 하위 메뉴 세로선 (dev 서버 127.0.0.1:4173 필요)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/result/20261230/side-menu-design/screenshots');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  for (const [width, mode, favoritesView = false] of [[1280, 'light'], [1280, 'dark'], [375, 'light'], [1280, 'light', true]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__side-menu-test', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div></body></html>',
    }));
    await page.goto('http://127.0.0.1:4173/__side-menu-test');
    await page.evaluate(async ({ themeMode, mobile, favoritesView }) => {
      const { default: RefreshRuntime } = await import('/@react-refresh');
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const ReactDOM = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { Box, CssBaseline, ThemeProvider } = await import('/node_modules/.vite/deps/@mui_material.js');
      // 컴포넌트가 쓰는 것과 같은 라우터 인스턴스를 불러온다(버전 쿼리가 다르면 context가 갈린다).
      const source = await (await fetch('/src/pages/dashboard/components/DashboardModuleSection.tsx')).text();
      const { MemoryRouter } = await import(source.match(/"([^"]*react-router-dom\.js[^"]*)"/)[1]);
      const { createAppTheme } = await import('/src/theme/theme.ts');
      const { DashboardSidebar } = await import('/src/pages/dashboard/components/DashboardSidebar.tsx');
      const read = { read: true };
      const leaf = (id, menuId, name) => ({ id, menuId, name, path: `/groupware/${id}`, permissions: read });
      const tree = [
        leaf('tasks', 1, '나의 담당업무'),
        { id: 'docs', name: '문서관리', children: [leaf('write', 2, '문서작성'), leaf('status', 3, '문서현황')] },
        { id: 'community', name: '커뮤니티', children: [leaf('notice', 4, '공지사항'), leaf('files', 5, '자료실')] },
      ];
      const modules = ['그룹웨어', '영업관리', '구매관리', '생산관리', '환경설정']
        .map((name, index) => ({ id: `m${index}`, name, icon: '●', tree, menus: [] }));
      const h = React.createElement;
      ReactDOM.createRoot(document.getElementById('root')).render(
        h(ThemeProvider, { theme: createAppTheme(themeMode) }, h(CssBaseline), h(MemoryRouter, null,
          h(Box, { sx: { height: '100vh', display: 'flex', '--dashboard-header-height': '58px' } },
            h(DashboardSidebar, {
              moduleItems: modules, selectedModuleId: 'm0', selectedModule: modules[0],
              favoritesSelected: favoritesView,
              favorites: { folders: [{ folderId: 9, folderName: '매일 보는 메뉴' }], favorites: [
                { favoriteId: 1, menuId: 1, folderId: null, favoriteName: null },
                { favoriteId: 2, menuId: 2, folderId: 9, favoriteName: null },
              ] },
              expandedItemIds: ['docs', 'community'], selectedMenuId: 'files',
              recentMenuItems: [{ menuId: 'files', moduleId: 'm0', label: '자료실', path: '/x',
                breadcrumbPath: '그룹웨어 > 커뮤니티 > 자료실', visitedAt: Date.now() }],
              onModuleChange: () => {}, onMenuSelect: () => {}, isMenuPanelCollapsed: false,
              isMobile: mobile, isMobileMenuOpen: true, onToggleMenu: () => {}, onCloseMobileMenu: () => {},
              onFavoritesRefresh: async () => {}, onFavoritesError: () => {},
            })))));
    }, { themeMode: mode, mobile: width < 768, favoritesView });

    if (favoritesView) {
      await page.getByRole('treeitem', { name: '폴더: 매일 보는 메뉴' }).click();
      await page.getByRole('treeitem', { name: '메뉴: 문서작성' }).waitFor();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(dir, 'favorites-1280.png'), clip: { x: 0, y: 0, width: 380, height: 500 } });
      assert.deepEqual(errors, []);
      console.log('ok favorites');
      await page.close();
      continue;
    }
    await page.getByRole('heading', { level: 2, name: '그룹웨어' }).waitFor();
    await page.waitForTimeout(500);
    const bar = mode === 'light' ? 'rgb(37, 99, 235)' : 'rgb(96, 165, 250)';
    const style = (locator) => locator.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.borderLeftWidth, s.borderLeftColor];
    });
    assert.deepEqual(await style(page.getByRole('button', { name: '그룹웨어', exact: true })), ['3px', bar]);
    assert.deepEqual(await style(page.getByRole('treeitem', { name: /자료실/ }).last().locator(':scope > .MuiTreeItem-content')), ['3px', bar]);
    if (width >= 768) {
      const paper = await page.locator('.MuiDrawer-paper').boundingBox();
      assert.equal(paper.width, 240);
    }
    await page.screenshot({ path: path.join(dir, `menu-${width}-${mode}.png`), clip: { x: 0, y: 0, width: Math.min(width, 380), height: 900 } });
    assert.deepEqual(errors, []);
    console.log('ok', width, mode);
    await page.close();
  }
} finally {
  await browser.close();
}

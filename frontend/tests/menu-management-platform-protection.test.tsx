import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuManagementPage } from '../src/pages/settings/system/menus/MenuManagementPage';
import { createAppTheme } from '../src/theme/theme';

const apiMocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => apiMocks);

const fullPermission = { read: true, create: true, update: true, delete: true, excel: false };

const pageProps = {
  selectedModule: {
    id: 'settings',
    name: '환경설정',
    icon: null,
    tree: [{ id: 'menus', name: '메뉴관리', pageKey: 'menus', permissions: fullPermission }],
    menus: [],
  },
  currentMenuName: '메뉴 관리',
  content: { title: '메뉴 관리', description: '메뉴를 관리합니다.', cards: [], items: [] },
};

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  apiMocks.apiGet.mockImplementation((path: string) => {
    if (path === '/api/v1/system/modules') {
      return Promise.resolve({ resultList: [{ moduleId: 1, moduleNm: '기본', moduleName: '기본', useAt: 'Y' }] });
    }
    if (path === '/api/v1/system/roles') {
      return Promise.resolve({
        resultList: [
          { roleId: 1, roleNm: '운영자', roleCode: 'OPERATOR', useAt: 'Y' },
          { roleId: 9, roleNm: '플랫폼 관리자', roleCode: 'PLATFORM_ADMIN', useAt: 'Y', protectedRole: true },
        ],
      });
    }
    if (path === '/api/v1/system/permissions') {
      return Promise.resolve({
        resultList: [{ permissionId: 1, permissionCode: 'READ', permissionName: '조회', sortOrder: 10 }],
      });
    }
    if (path === '/api/v1/system/menus?moduleId=1&roleId=1') {
      return Promise.resolve({
        resultList: [{ menuId: 1, moduleId: 1, menuCode: 'DASH', menuNm: '대시보드', menuUrl: '/dashboard', sortOrder: 1, useAt: 'Y' }],
      });
    }
    return Promise.reject(new Error(`unexpected call: ${path}`));
  });
});

async function renderAndLoad(isPlatformAdmin: boolean) {
  render(
    <ThemeProvider theme={createAppTheme()}>
      <MenuManagementPage {...pageProps} isPlatformAdmin={isPlatformAdmin} />
    </ThemeProvider>,
  );
  const roleSelector = await screen.findByRole('combobox', { name: '권한 선택' });
  await waitFor(() => expect(roleSelector).not.toHaveAttribute('aria-disabled', 'true'));
  return roleSelector;
}

async function selectOperator(roleSelector: HTMLElement) {
  fireEvent.mouseDown(roleSelector);
  fireEvent.click(screen.getByRole('option', { name: '운영자' }));
  await screen.findByRole('grid', { name: 'F1-TREE 메뉴 관리' });
}

describe('MenuManagementPage platform protection', () => {
  it('menuManagementReadOnlyForNonPlatform', async () => {
    const selector = await renderAndLoad(false);
    await selectOperator(selector);

    expect(
      screen.getByText(
        '메뉴 구조는 플랫폼 관리자만 변경할 수 있습니다. 역할별 메뉴 권한은 역할을 선택해 변경할 수 있습니다.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(apiMocks.apiPost).not.toHaveBeenCalled();
    expect(apiMocks.apiPut).not.toHaveBeenCalled();
    expect(apiMocks.apiDelete).not.toHaveBeenCalled();
  });

  it('platformAdminCanEdit', async () => {
    const selector = await renderAndLoad(true);
    await selectOperator(selector);

    expect(screen.queryByText(/메뉴 구조는 플랫폼 관리자만 변경할 수 있습니다/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).not.toBeDisabled();
  });

  it('nonPlatformCanSaveRoleMenuGrantsInRoleMode', async () => {
    apiMocks.apiPut.mockResolvedValue({});
    const selector = await renderAndLoad(false);
    await selectOperator(selector);

    fireEvent.click(await screen.findByRole('checkbox', { name: '읽기 1' }));
    const save = screen.getByRole('button', { name: '저장' });
    await waitFor(() => expect(save).not.toBeDisabled());
    fireEvent.click(save);

    await waitFor(() =>
      expect(apiMocks.apiPut).toHaveBeenCalledWith('/api/v1/system/roles/1/menu-permissions', {
        menuPermissions: [{ menuId: 1, permissionCodes: ['READ'] }],
      }),
    );
    // 메뉴 구조·메뉴별 권한 API 는 절대 호출하지 않는다.
    expect(apiMocks.apiPut).toHaveBeenCalledTimes(1);
    expect(apiMocks.apiPost).not.toHaveBeenCalled();
    expect(apiMocks.apiDelete).not.toHaveBeenCalled();
  });

  it('nonPlatformCannotUseStructureControlsInRoleMode', async () => {
    const selector = await renderAndLoad(false);
    await selectOperator(selector);

    // 구조 편집(이름 셀)은 열리지 않고, 권한 체크박스만 편집 가능하다.
    fireEvent.doubleClick(screen.getByRole('gridcell', { name: '대시보드' }));
    expect(screen.queryByDisplayValue('대시보드')).not.toBeInTheDocument();
    expect(await screen.findByRole('checkbox', { name: '읽기 1' })).not.toBeDisabled();
    // 컨텍스트 메뉴(행 추가/삭제)는 열리지 않는다.
    expect(fireEvent.contextMenu(screen.getByRole('gridcell', { name: '대시보드' }))).toBe(false);
    expect(screen.queryByRole('menuitem', { name: /행 추가|삭제/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(apiMocks.apiPost).not.toHaveBeenCalled();
    expect(apiMocks.apiPut).not.toHaveBeenCalled();
    expect(apiMocks.apiDelete).not.toHaveBeenCalled();
  });

  it('keyboardDeleteBlockedWhenReadOnly', async () => {
    const selector = await renderAndLoad(false);
    await selectOperator(selector);

    const cell = screen.getByRole('gridcell', { name: '대시보드' });
    fireEvent.click(cell);
    expect(fireEvent.keyDown(cell, { key: 'Delete', code: 'Delete' })).toBe(false);
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(apiMocks.apiDelete).not.toHaveBeenCalled();
  });

  it('platformAdminStillEditsStructureInRoleMode', async () => {
    const selector = await renderAndLoad(true);
    await selectOperator(selector);

    fireEvent.doubleClick(screen.getByRole('gridcell', { name: '대시보드' }));
    expect(await screen.findByDisplayValue('대시보드')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '읽기 1' })).not.toBeDisabled();
  });

  it('platformAdminRoleOfferedOnlyToPlatformAdmin', async () => {
    const platformSelector = await renderAndLoad(true);
    fireEvent.mouseDown(platformSelector);
    expect(screen.getByRole('option', { name: '운영자' })).toBeVisible();
    expect(screen.getByRole('option', { name: '플랫폼 관리자' })).toBeVisible();
  });

  it('platformAdminRoleHiddenFromNonPlatform', async () => {
    const selector = await renderAndLoad(false);
    fireEvent.mouseDown(selector);
    expect(screen.getByRole('option', { name: '운영자' })).toBeVisible();
    expect(screen.queryByRole('option', { name: '플랫폼 관리자' })).not.toBeInTheDocument();
  });

});

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoleManagementPage } from '../src/pages/settings/system/roles/RoleManagementPage';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

const apiMocks = vi.hoisted(() => ({
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => apiMocks);

const pageProps = {
  selectedModule: {
    id: 'settings',
    name: '환경설정',
    icon: null,
    tree: [],
    menus: [],
  },
  currentMenuName: '권한관리',
  content: {
    title: '권한관리',
    description: '역할을 관리합니다.',
    cards: [],
    items: [],
  },
  selectedMenuPermissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    excel: true,
  },
};

const NOTE = '플랫폼 관리자 역할은 변경할 수 없습니다.';

function renderPage() {
  return render(
    <NotificationProvider>
      <RoleManagementPage {...pageProps} />
    </NotificationProvider>,
  );
}

function mockGets(roles: unknown[]) {
  apiMocks.apiGet.mockImplementation((path: string) => {
    if (path === '/api/v1/system/roles') {
      return Promise.resolve({ resultList: roles });
    }
    if (/\/api\/v1\/system\/roles\/\d+\/users$/.test(path)) {
      return Promise.resolve({
        assignedUsers: [],
        unassignedUsers: [
          { loginId: 12, userNm: '매핑 대상', departmentNm: '운영팀', assigned: false },
        ],
      });
    }
    return Promise.reject(new Error(`Unexpected GET request: ${path}`));
  });
}

const platformRole = {
  roleId: 1,
  roleCode: 'PLATFORM_ADMIN',
  roleNm: '플랫폼관리자',
  roleDc: '플랫폼 역할',
  useAt: 'Y',
  protectedRole: true,
};
const normalRole = {
  roleId: 2,
  roleCode: 'SALES',
  roleNm: '영업',
  roleDc: '영업 역할',
  useAt: 'Y',
  protectedRole: false,
};

describe('RoleManagementPage PLATFORM_ADMIN protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('platformAdminRoleControlsDisabled', async () => {
    mockGets([platformRole, normalRole]);
    renderPage();

    expect(await screen.findByText(NOTE)).toBeVisible();
    const mapping = await screen.findByRole('checkbox', { name: '매핑 여부 12' });
    fireEvent.click(mapping);
    expect(mapping).not.toBeChecked();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();

    fireEvent.doubleClick(screen.getByRole('gridcell', { name: '플랫폼관리자' }));
    expect(screen.queryByDisplayValue('플랫폼관리자')).toBeNull();

    // a normal role is still editable and clears the note
    fireEvent.click(screen.getByRole('gridcell', { name: '영업' }));
    await waitFor(() => expect(screen.queryByText(NOTE)).toBeNull());
    fireEvent.doubleClick(screen.getByRole('gridcell', { name: '영업' }));
    expect(await screen.findByDisplayValue('영업')).toBeVisible();
  });

  it('rolesListWithoutPlatformAdminRendersNormally', async () => {
    mockGets([normalRole]);
    renderPage();

    expect(await screen.findByRole('gridcell', { name: '영업' })).toBeVisible();
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(screen.queryByRole('gridcell', { name: '플랫폼관리자' })).toBeNull();
    fireEvent.doubleClick(screen.getByRole('gridcell', { name: '영업' }));
    expect(await screen.findByDisplayValue('영업')).toBeVisible();
  });
});

describe('RoleManagementPage 시스템 권한', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  const systemRole = { ...normalRole, roleId: 3, roleCode: 'SYS', roleNm: '시스템영업', isSystemRole: 'Y' };

  function renderAs(isPlatformAdmin: boolean) {
    return render(
      <NotificationProvider>
        <RoleManagementPage {...pageProps} isPlatformAdmin={isPlatformAdmin} />
      </NotificationProvider>,
    );
  }

  const deleteMenu = async (name: string) => {
    fireEvent.click(await screen.findByRole('gridcell', { name }));
    fireEvent.contextMenu(screen.getByRole('gridcell', { name }));
    return screen.findByRole('menuitem', { name: '행 삭제' });
  };

  it('tenantAdminCannotEditSystemRoleButCanMapUsers', async () => {
    mockGets([systemRole]);
    renderAs(false);

    fireEvent.doubleClick(await screen.findByRole('gridcell', { name: '시스템영업' }));
    expect(screen.queryByDisplayValue('시스템영업')).toBeNull();
    const flag = screen.getByRole('checkbox', { name: '시스템 권한 3' });
    fireEvent.click(flag);
    expect(flag).toBeChecked();
    const mapping = await screen.findByRole('checkbox', { name: '매핑 여부 12' });
    fireEvent.click(mapping);
    expect(mapping).toBeChecked();
  });

  it.each([true, false])('systemRoleRowCannotBeDeleted (platformAdmin=%s)', async (isPlatformAdmin) => {
    mockGets([systemRole]);
    renderAs(isPlatformAdmin);

    expect(await deleteMenu('시스템영업')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.keyDown(screen.getByRole('gridcell', { name: '시스템영업' }), { key: 'Delete' });
    expect(screen.getByRole('gridcell', { name: '시스템영업' })).toBeVisible();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  });

  it('normalRoleDeleteMenuStaysEnabled', async () => {
    mockGets([normalRole]);
    renderAs(false);

    expect(await deleteMenu('영업')).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('platformAdminSavesSystemFlag', async () => {
    mockGets([normalRole]);
    apiMocks.apiPut.mockResolvedValue({});
    renderAs(true);

    fireEvent.click(await screen.findByRole('checkbox', { name: '시스템 권한 2' }));
    const save = screen.getByRole('button', { name: '저장' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() =>
      expect(apiMocks.apiPut).toHaveBeenCalledWith(
        '/api/v1/system/roles/2',
        expect.objectContaining({ isSystemRole: 'Y' }),
      ),
    );
  });
});

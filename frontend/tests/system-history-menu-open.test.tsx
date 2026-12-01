import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSettingsContext } from '../src/shared/context/appSettings';
import type { UserMenuResponse } from '../src/pages/dashboard/services/menuService';

const mocks = vi.hoisted(() => ({
  apiPost: vi.fn(),
  recordMenuOpen: vi.fn(),
  response: null as unknown,
}));

vi.mock('../src/shared/services/apiClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/apiClient')>()),
  apiPost: mocks.apiPost,
}));
vi.mock('../src/pages/dashboard/services/menuService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/dashboard/services/menuService')>()),
  fetchMyMenus: () => Promise.resolve(mocks.response),
}));
vi.mock('../src/pages/settings/system/modules/services/moduleManagement.service', () => ({
  fetchModuleRows: () => Promise.resolve([]),
}));
vi.mock('../src/pages/dashboard/services/menuFavorite.service', () => ({
  fetchMenuFavorites: () => Promise.resolve({ folders: [], favorites: [] }),
}));
vi.mock('../src/pages/dashboard/components/DashboardContent', () => ({
  DashboardContent: () => null,
}));
vi.mock('../src/shared/components/NotificationCenter', () => ({ NotificationCenter: () => null }));
vi.mock('../src/shared/components/MessageCenter', () => ({ MessageCenter: () => null }));
vi.mock('../src/shared/components/search/UnifiedSearch', () => ({ UnifiedSearch: () => null }));
vi.mock('../src/pages/settings/system/history/services/accessHistory.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/pages/settings/system/history/services/accessHistory.service')>();
  return { ...actual, recordMenuOpen: mocks.recordMenuOpen };
});

import DashboardPage from '../src/pages/dashboard/DashboardPage';

const perm = { read: true, create: false, update: false, delete: false, excel: false };
const menuResponse = {
  user: { name: '관리자', email: '', department: '', tenantId: 1 },
  deliveryPlanMode: 'AUTO',
  menus: [{
    menuId: 1, name: '영업관리', path: '/sales', icon: 'Settings',
    children: [
      { menuId: 11, name: '견적', path: '/sales/quotation', permissions: perm },
      { menuId: 12, name: '수주', path: '/sales/order', permissions: perm },
    ],
  }],
} as unknown as UserMenuResponse;

let go: (to: string) => void = () => undefined;
function Nav() {
  const navigate = useNavigate();
  go = (to) => navigate(to);
  return null;
}

const settings = {
  themeMode: 'light' as const, setThemeMode: () => undefined,
  displayScale: 1, setDisplayScale: () => undefined,
};

function renderDashboard(initial: string) {
  return render(
    <AppSettingsContext.Provider value={settings}>
      <MemoryRouter initialEntries={[initial]}><Nav /><DashboardPage /></MemoryRouter>
    </AppSettingsContext.Provider>,
  );
}

beforeEach(() => {
  mocks.recordMenuOpen.mockReset();
  mocks.apiPost.mockReset();
  mocks.response = menuResponse;
});

describe('menu open recording', () => {
  it('callsOnceWhenMenuChanges', async () => {
    renderDashboard('/sales/quotation');
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1));
    expect(mocks.recordMenuOpen).toHaveBeenLastCalledWith('/sales/quotation');
    act(() => go('/sales/order'));
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(2));
    expect(mocks.recordMenuOpen).toHaveBeenLastCalledWith('/sales/order');
  });

  it('doesNotCallOnRerenderOrSameMenuReselect', async () => {
    const view = renderDashboard('/sales/quotation');
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1));
    view.rerender(
      <AppSettingsContext.Provider value={settings}>
        <MemoryRouter initialEntries={['/sales/quotation']}><Nav /><DashboardPage /></MemoryRouter>
      </AppSettingsContext.Provider>,
    );
    act(() => go('/sales/quotation'));
    act(() => go('/sales/quotation?x=1'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1);
  });

  it('callsOnFirstLandingAfterLogin', async () => {
    renderDashboard('/');
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1));
    expect(mocks.recordMenuOpen).toHaveBeenLastCalledWith('/sales/quotation');
  });

  it('skipsInboxPseudoRoutes', async () => {
    renderDashboard('/groupware/notifications');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mocks.recordMenuOpen).not.toHaveBeenCalled();
    act(() => go('/groupware/messages'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mocks.recordMenuOpen).not.toHaveBeenCalled();
    act(() => go('/sales/order'));
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1));
    expect(mocks.recordMenuOpen).toHaveBeenLastCalledWith('/sales/order');
  });

  it('skippedInboxRunKeepsLastRecordedMenu', async () => {
    renderDashboard('/sales/order');
    await waitFor(() => expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1));
    act(() => go('/groupware/notifications'));
    act(() => go('/sales/order'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mocks.recordMenuOpen).toHaveBeenCalledTimes(1);
  });

  it('skipsWhenMenuHasNoUrl', async () => {
    mocks.response = {
      ...menuResponse,
      menus: [{
        menuId: 1, name: '영업관리', path: '/sales', icon: 'Settings',
        children: [{ menuId: 11, name: '견적', permissions: perm }],
      }],
    } as unknown as UserMenuResponse;
    renderDashboard('/');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mocks.recordMenuOpen).not.toHaveBeenCalled();
  });
});

type ActualService = typeof import('../src/pages/settings/system/history/services/accessHistory.service');
const loadReal = async () => (await vi.importActual<ActualService>(
  '../src/pages/settings/system/history/services/accessHistory.service')).recordMenuOpen;

describe('recordMenuOpen', () => {
  it('postsMenuUrlAndReturnsNothing', async () => {
    const realRecordMenuOpen = await loadReal();
    mocks.apiPost.mockResolvedValue({ recorded: true });
    expect(realRecordMenuOpen('/sales/order')).toBeUndefined();
    expect(mocks.apiPost).toHaveBeenCalledWith('/api/v1/system/history/access/menu-open', { menuUrl: '/sales/order' });
  });

  it('ignoresRequestFailureSilently', async () => {
    const realRecordMenuOpen = await loadReal();
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    mocks.apiPost.mockRejectedValue(new Error('network down'));
    expect(() => realRecordMenuOpen('/sales/order')).not.toThrow();
    mocks.apiPost.mockImplementation(() => { throw new Error('sync boom'); });
    expect(() => realRecordMenuOpen('/sales/order')).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});

import { StrictMode } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppSettingsContext } from '../src/shared/context/appSettings';
import { BootSplashReady } from '../src/shared/components/BootSplashReady';

const mocks = vi.hoisted(() => ({
  fetchMenus: vi.fn(),
  fetchModules: vi.fn(),
}));

vi.mock('../src/pages/dashboard/services/menuService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/dashboard/services/menuService')>()),
  fetchMyMenus: mocks.fetchMenus,
}));
vi.mock('../src/pages/settings/system/modules/services/moduleManagement.service', () => ({
  fetchModuleRows: mocks.fetchModules,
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
vi.mock('../src/pages/settings/system/history/services/accessHistory.service', () => ({
  recordMenuOpen: vi.fn(),
}));

import DashboardPage from '../src/pages/dashboard/DashboardPage';
import { emptyUserMenuResponse } from '../src/pages/dashboard/services/menuService';

const settings = {
  themeMode: 'light' as const,
  setThemeMode: () => undefined,
  displayScale: 1,
  setDisplayScale: () => undefined,
};

function renderWithSplash() {
  const splash = document.createElement('div');
  splash.id = 'boot-splash';
  splash.style.opacity = '1';
  splash.innerHTML = '<div class="bs-msg">시스템 시동을 걸고 있습니다...</div>';
  document.body.appendChild(splash);

  render(
    <StrictMode>
      <AppSettingsContext.Provider value={settings}>
        <MemoryRouter initialEntries={['/sales/order']}>
          <DashboardPage />
          <BootSplashReady />
        </MemoryRouter>
      </AppSettingsContext.Provider>
    </StrictMode>,
  );
  return splash;
}

afterEach(() => {
  document.getElementById('boot-splash')?.remove();
  vi.resetAllMocks();
});

describe('dashboard boot progress', () => {
  it('waits for the real menu and module promises even under StrictMode', async () => {
    let resolveMenu!: (value: typeof emptyUserMenuResponse) => void;
    let resolveModules!: (value: never[]) => void;
    mocks.fetchMenus.mockReturnValue(new Promise((resolve) => { resolveMenu = resolve; }));
    mocks.fetchModules.mockReturnValue(new Promise((resolve) => { resolveModules = resolve; }));
    const splash = renderWithSplash();

    expect(splash.querySelector('.bs-msg')).toHaveTextContent('데이터를 불러오고 있습니다...');
    expect(splash).not.toHaveClass('is-leaving');
    await act(async () => { resolveMenu(emptyUserMenuResponse); });
    expect(splash).not.toHaveClass('is-leaving');
    await act(async () => { resolveModules([]); });
    await waitFor(() => expect(splash).toHaveClass('is-leaving'));
    expect(splash).toHaveAttribute('aria-label', '곧 출발합니다.');
  });

  it('exits without claiming success after both menu attempts fail', async () => {
    mocks.fetchMenus.mockRejectedValue(new Error('offline'));
    mocks.fetchModules.mockResolvedValue([]);
    const splash = renderWithSplash();
    const labels = vi.spyOn(splash, 'setAttribute');

    await waitFor(() => expect(splash).toHaveClass('is-leaving'), { timeout: 3000 });
    expect(labels).not.toHaveBeenCalledWith('aria-label', '출발 준비가 완료되었습니다!');
    expect(labels).not.toHaveBeenCalledWith('aria-label', '곧 출발합니다.');
  });
});

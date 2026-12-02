import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { ApiNetworkError } from '../src/shared/services/apiErrors';
import { resetGridDecimalPolicyCache } from '../src/shared/services/gridDecimalPolicy.service';

beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
}));
vi.mock('../src/shared/services/apiClient', () => ({
  ...api,
  apiGetWithExactDecimals: (path: string) => api.apiGet(path),
  apiPostWithExactDecimals: (path: string, data: unknown) => api.apiPost(path, data),
  apiPutWithExactDecimals: (path: string, data: unknown) => api.apiPut(path, data),
}));

const policyRequests = () => api.apiGet.mock.calls.filter(([url]) => String(url).includes('/policies/grid-decimals')).length;

function renderCoPage(currentPageKey: string) {
  const page = (
    <NotificationProvider>
      <GridDecimalModuleProvider moduleCode="co">
        <DashboardContent
          selectedModule={{ id: 'co', name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
          currentPageKey={currentPageKey} currentMenuName="Synthetic page"
          breadcrumbItems={['Synthetic ERP', 'Synthetic page']}
          content={{ title: 'Synthetic page', description: 'Header stays visible', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, create: true, update: true, delete: true }}
          isTenantAdmin
        />
      </GridDecimalModuleProvider>
    </NotificationProvider>
  );
  return render(<RouterProvider router={createMemoryRouter([{ path: '/', element: page }])} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  resetGridDecimalPolicyCache();
  api.apiGet.mockImplementation((url: string) => {
    if (url.includes('/policies/grid-decimals')) return Promise.reject(new ApiNetworkError());
    if (url.includes('/system-date')) return Promise.resolve({ today: '2026-12-02' });
    return Promise.resolve({ resultList: [], item: { groups: [] } });
  });
  api.apiPost.mockResolvedValue({ resultList: [] });
});

describe('co master pages when only the decimal policy lookup fails to connect', () => {
  it.each([
    ['item-purchase-prices', '품목 목록'],
    ['item-sales-prices', '품목 목록'],
    ['common-code', '공통코드 목록'],
  ])('%s shows the page connection failure and retries the policy lookup', async (pageKey, label) => {
    renderCoPage(pageKey);

    const retry = await screen.findByRole('button', { name: `${label} 다시 불러오기` });
    await waitFor(() => expect(retry).toBeEnabled());
    expect(screen.getByRole('alert')).toHaveTextContent('서버에 연결하지 못했습니다');
    expect(screen.getByText('Header stays visible')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();

    const before = policyRequests();
    fireEvent.click(retry);
    await waitFor(() => expect(policyRequests()).toBeGreaterThan(before));
  });

  it('reads the COMMON policy for the co module (no connection failure when it loads)', async () => {
    api.apiGet.mockImplementation((url: string) => {
      if (url.includes('/policies/grid-decimals')) {
        const rule = { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' };
        return Promise.resolve({ item: { COMMON: { number: { ...rule, places: 0 }, decimal: rule, currency: rule } } });
      }
      return Promise.resolve({ resultList: [], item: { groups: [] } });
    });
    renderCoPage('common-code');

    await waitFor(() => expect(policyRequests()).toBeGreaterThan(0));
    expect(screen.queryByRole('button', { name: '공통코드 목록 다시 불러오기' })).not.toBeInTheDocument();
  });
});

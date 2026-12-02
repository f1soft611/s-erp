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

function renderMaterialsPage(currentPageKey: string) {
  const page = (
    <NotificationProvider>
      <GridDecimalModuleProvider moduleCode="materials">
        <DashboardContent
          selectedModule={{ id: 'materials', name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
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
    if (url.includes('/system-date')) return Promise.resolve({ today: '2026-12-01' });
    return Promise.resolve({ resultList: [] });
  });
  api.apiPost.mockResolvedValue({ resultList: [] });
});

describe('purchase pages when only the decimal policy lookup fails to connect', () => {
  it.each([
    ['request-confirm', '구매확정'],
    ['outbound-create', '출고 등록'],
    ['receipt-closing', '소수점 정책'],
  ])('%s shows the page connection failure and retries the policy lookup', async (pageKey, label) => {
    renderMaterialsPage(pageKey);

    const retry = await screen.findByRole('button', { name: new RegExp(`^(${label}).* 다시 불러오기$`) });
    await waitFor(() => expect(retry).toBeEnabled());
    expect(screen.getByRole('alert')).toHaveTextContent('서버에 연결하지 못했습니다');
    expect(screen.getByText('Header stays visible')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();

    const before = policyRequests();
    fireEvent.click(retry);
    await waitFor(() => expect(policyRequests()).toBeGreaterThan(before));
  });
});

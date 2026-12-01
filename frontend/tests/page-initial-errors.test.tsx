import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { WarehouseManagementPage } from '../src/pages/co/master/warehouse/WarehouseManagementPage';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { ApiNetworkError } from '../src/shared/services/apiErrors';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

// 대시보드 업무 화면은 지연 로딩된다. 기존 동기 렌더링 단언을 유지하도록 화면 모듈을 미리 불러온다.
beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
}));
vi.mock('../src/shared/services/apiClient', () => ({
  ...api,
  // 영업 서비스는 정밀 소수 응답용 함수를 사용하므로 같은 mock으로 위임한다.
  apiGetWithExactDecimals: (path: string) => api.apiGet(path),
  apiPostWithExactDecimals: (path: string, data: unknown) => api.apiPost(path, data),
  apiPutWithExactDecimals: (path: string, data: unknown) => api.apiPut(path, data),
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  api.apiGet.mockRejectedValue(new ApiNetworkError());
});

describe('data-backed page initial failures', () => {
  it.each([
    ['settings', 'modules'],
    ['settings', 'roles'],
    ['settings', 'menus'],
    ['co', 'common-code'],
    ['co', 'customers'],
    ['co', 'warehouse'],
    ['co', 'materials'],
    ['co', 'form'],
    ['sales', 'status'],
    ['groupware', 'notice'],
    ['groupware', 'archive'],
    ['groupware', 'documents'],
    ['groupware', 'write'],
    ['materials', 'request-create'],
    ['materials', 'request-confirm'],
    ['materials', 'order-create'],
    ['materials', 'arrival-create'],
    ['materials', 'receipt-create'],
    ['materials', 'outbound-request-create'],
    ['materials', 'outbound-create'],
    ['quality', 'inspect-create'],
  ])('replaces the full %s/%s body, not the header, on a connection failure', async (id, currentPageKey) => {
    if (id === 'sales') {
      api.apiGet.mockImplementation((path: string) => {
        if (path === '/api/v1/common/system-date') {
          return Promise.resolve({ today: '2026-11-18' });
        }
        if (path === '/api/v1/co/master/common-code/groups') {
          return Promise.resolve({ resultList: [{
            commonCodeGroupId: 1, groupCode: 'SALES_ORDER_STATUS', useAt: 'Y',
          }] });
        }
        if (path === '/api/v1/co/master/common-code/groups/1/items') {
          return Promise.resolve({ resultList: [{
            commonCodeItemId: 1, groupId: 1, itemCode: '수주등록',
            itemNm: '수주등록', sortOrder: 1, useAt: 'Y',
          }] });
        }
        return Promise.reject(new ApiNetworkError());
      });
    }
    const element = (
      <NotificationProvider>
        <DashboardContent
          selectedModule={{ id, name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
          currentPageKey={currentPageKey} currentMenuName="Synthetic page"
          breadcrumbItems={['Synthetic ERP', 'Synthetic page']}
          content={{ title: 'Synthetic page', description: 'Header stays visible', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, create: true, update: true, delete: true }}
          isTenantAdmin
          isPlatformAdmin={id === 'settings' && currentPageKey === 'modules'}
        />
      </NotificationProvider>
    );
    // 등록 화면은 이동 차단(useBlocker)을 쓰므로 데이터 라우터 안에서 그린다.
    render(<RouterProvider router={createMemoryRouter([{ path: '*', element }])} />);
    await screen.findByText(/네트워크 상태를 확인/);
    // 오류 화면이 보일 때는 다른 메시지(Alert)가 함께 보이면 안 된다.
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('네트워크 상태를 확인');
    expect(screen.getByText('Header stays visible')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('notice-feed-skeleton')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /다시 불러오기/ })).toBeEnabled());
  });

  it('shows the platform-admin notice for the modules page without fetching for a non-platform user', async () => {
    render(<NotificationProvider>
      <DashboardContent
        selectedModule={{ id: 'settings', name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
        currentPageKey="modules" currentMenuName="Synthetic page"
        breadcrumbItems={['Synthetic ERP', 'Synthetic page']}
        content={{ title: 'Synthetic page', description: 'Header stays visible', cards: [], items: [] }}
        selectedMenuPermissions={{ read: true, create: true, update: true, delete: true }}
        isTenantAdmin
      />
    </NotificationProvider>);
    expect(await screen.findByText('플랫폼 관리자만 사용할 수 있습니다.')).toBeInTheDocument();
    expect(api.apiGet).not.toHaveBeenCalled();
  });

  it('uses the same initial failure state in the warehouse page', async () => {
    render(<WarehouseManagementPage
      selectedModule={{ id: 'co', name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
      currentMenuName="창고관리"
      content={{ title: '창고관리', description: '', cards: [], items: [] }}
    />);
    expect(await screen.findByRole('button', { name: '창고 목록 다시 불러오기' })).toBeEnabled();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('clears the connection failure and its hidden message once a retry succeeds (purchase request create)', async () => {
    let online = false;
    api.apiGet.mockImplementation((path: string) => {
      if (!online) return Promise.reject(new ApiNetworkError());
      if (path === '/api/v1/common/system-date') return Promise.resolve({ today: '2026-11-30' });
      return Promise.resolve({ resultList: [], item: {} });
    });
    const element = (
      <NotificationProvider>
        <DashboardContent
          selectedModule={{ id: 'materials', name: 'Synthetic ERP', icon: null, menus: [], tree: [] }}
          currentPageKey="request-create" currentMenuName="Synthetic page"
          breadcrumbItems={['Synthetic ERP', 'Synthetic page']}
          content={{ title: 'Synthetic page', description: 'Header stays visible', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, create: true, update: true, delete: true }}
          isTenantAdmin
        />
      </NotificationProvider>
    );
    render(<RouterProvider router={createMemoryRouter([{ path: '*', element }])} />);
    await screen.findByText(/네트워크 상태를 확인/);
    online = true;
    fireEvent.click(screen.getByRole('button', { name: /다시 불러오기/ }));
    await waitFor(() => expect(screen.queryByText(/네트워크 상태를 확인/)).not.toBeInTheDocument());
    // 오류 화면 뒤에 저장돼 있던 연결 실패 문구가 다시 시도 뒤에도 남지 않는다.
    expect(screen.queryByText(/서버에 연결하지 못했습니다/)).not.toBeInTheDocument();
  });
});

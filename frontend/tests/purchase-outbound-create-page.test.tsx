import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseOutboundCreatePage } from '../src/pages/materials/outbound/create/PurchaseOutboundCreatePage';
import {
  cancelPurchaseOutbound,
  createPurchaseOutbound,
  fetchOutboundLotSuggestion,
  getPurchaseOutbound,
  searchOutboundCandidates,
  updatePurchaseOutbound,
} from '../src/pages/materials/outbound/create/services/purchaseOutbound.service';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundItem,
} from '../src/pages/materials/outbound/create/types/purchaseOutbound.types';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-11-25'),
}));

vi.mock('../src/pages/materials/outbound/create/services/purchaseOutbound.service', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../src/pages/materials/outbound/create/services/purchaseOutbound.service')
  >();
  return {
    ...actual,
    createPurchaseOutbound: vi.fn(),
    updatePurchaseOutbound: vi.fn(),
    cancelPurchaseOutbound: vi.fn(),
    getPurchaseOutbound: vi.fn(),
    searchOutboundCandidates: vi.fn(),
    fetchOutboundLotSuggestion: vi.fn(),
    fetchWarehouseOptions: vi.fn(async () => [{ value: '5', label: '원재료창고' }]),
  };
});

vi.mock('../src/shared/components/location-picker/locationPicker.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/components/location-picker/locationPicker.service')>()),
  fetchLocationDefaults: vi.fn(async () => ({ wmsEnabled: false, defaults: [] })),
}));

vi.mock('../src/pages/dashboard/services/profileSettings.service', () => ({
  fetchMyProfile: vi.fn(async () => ({ userId: 'user01', employeeId: 7, name: '홍길동', departmentName: '생산지원팀' })),
}));

const searchMock = vi.mocked(searchOutboundCandidates);
const createMock = vi.mocked(createPurchaseOutbound);
const updateMock = vi.mocked(updatePurchaseOutbound);
const cancelMock = vi.mocked(cancelPurchaseOutbound);
const getMock = vi.mocked(getPurchaseOutbound);
const suggestMock = vi.mocked(fetchOutboundLotSuggestion);

const ALL: MenuPermission = { read: true, create: true, update: true, delete: true };

function candidate(id: number, overrides: Partial<PurchaseOutboundCandidate> = {}): PurchaseOutboundCandidate {
  return {
    purchaseOutboundRequestDetailId: id,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    lineNo: 1,
    materialId: 100 + id,
    materialCode: `M${id}`,
    materialName: `품목 ${id}`,
    materialSpec: null,
    unit: 'EA',
    requestQty: 10,
    outboundQty: 4,
    remainQty: 6,
    outRequestDt: '2026-11-25',
    warehouseId: 5,
    warehouseName: '원재료창고',
    useTypeName: '생산',
    requestRemark: null,
    ...overrides,
  };
}

function loaded(closeAt = 'N', useAt = 'Y'): PurchaseOutboundItem {
  return {
    purchaseOutboundId: 200,
    outboundNo: 'MO-20261125-0001',
    outboundDt: '2026-11-25',
    outbounderName: '홍길동',
    useAt,
    remark: null,
    createdByName: '홍길동',
    createdAt: '2026-11-25 08:38',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundDetailId: 500,
      lineNo: 1,
      purchaseOutboundRequestDetailId: 400,
      requestNo: 'MQ-20261124-0001',
      requestLineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: null,
      unit: 'EA',
      requestQty: 10,
      otherOutboundQty: 4,
      remainQty: 6,
      outboundQty: 6,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useTypeName: '생산',
      closeAt,
      remark: null,
      locationCode: '',
      lotId: 900,
      lotNo: 'P2026C40001',
    }],
  };
}

describe('purchase outbound create page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchMock.mockResolvedValue([candidate(51), candidate(52)]);
    suggestMock.mockImplementation(async ({ requestDetailId, warehouseId }) => ({
      purchaseOutboundRequestDetailId: requestDetailId,
      materialId: 100 + requestDetailId,
      warehouseId,
      requestedQty: 6,
      suggestedQty: 6,
      shortageQty: 0,
      rows: [{ lotId: 900, lotNo: 'P2026C40001', locationCode: '', outboundQty: 6, stockQty: 12, manufactureDt: null, expireDt: null }],
    }));
  });

  it('guides the user to load request rows and shows the login user as outbounder', async () => {
    renderPage();
    expect(screen.getByText(/의뢰 불러오기로 출고할 의뢰 품목을 담으세요/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('출고담당자')).toHaveValue('홍길동'));
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  });

  it('loads selected request rows with the remainder as the default quantity and saves them', async () => {
    createMock.mockResolvedValue(loaded());
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '의뢰 불러오기' }));
    const dialog = await screen.findByRole('dialog');
    const picker = within(dialog).getByRole('grid', { name: '출고 대상 의뢰 품목 목록' });
    await within(picker).findByText('품목 51');
    fireEvent.click(within(picker).getByLabelText('51 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));

    const grid = await screen.findByRole('grid', { name: '자재출고 상세 목록' });
    await within(grid).findByText('품목 51');
    expect(grid).toHaveTextContent('MQ-20261124-0001');
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('저장 시 자동 채번'));

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toMatchObject({
      outboundDt: '2026-11-25',
      details: [{
        purchaseOutboundDetailId: null,
        purchaseOutboundRequestDetailId: 51,
        outboundQty: 6,
        warehouseId: 5,
        locationCode: '',
        lotId: 900,
      }],
    });
    // 의뢰 품목을 담을 때 출고창고(의뢰 창고)로 FEFO 제안을 받는다. 수량은 잔량, 수정 중인 출고는 없다.
    expect(suggestMock).toHaveBeenCalledWith({ requestDetailId: 51, warehouseId: 5, qty: null, excludeOutboundId: null });
    expect(await screen.findByText(/자재출고를 등록했습니다. 출고번호: MO-20261125-0001/)).toBeInTheDocument();
  });

  it('shows an error and keeps the screen when the server rejects an over-remainder outbound', async () => {
    createMock.mockRejectedValue(new Error('출고수량이 의뢰 잔량을 초과합니다.'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '의뢰 불러오기' }));
    const dialog = await screen.findByRole('dialog');
    const picker = within(dialog).getByRole('grid', { name: '출고 대상 의뢰 품목 목록' });
    await within(picker).findByText('품목 51');
    fireEvent.click(within(picker).getByLabelText('51 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));
    await screen.findByRole('grid', { name: '자재출고 상세 목록' });

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('출고수량이 의뢰 잔량을 초과합니다.')).toBeInTheDocument();
    expect(screen.getByRole('grid', { name: '자재출고 상세 목록' })).toHaveTextContent('품목 51');
  });

  it('loads an existing outbound for editing without the request picker', async () => {
    getMock.mockResolvedValue(loaded());
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('출고번호')).toHaveValue('MO-20261125-0001'));
    expect(screen.getByRole('grid', { name: '자재출고 상세 목록' })).toHaveTextContent('M-101');
    expect(screen.queryByRole('button', { name: '의뢰 불러오기' })).not.toBeInTheDocument();
    // 변경 전에는 저장할 수 없다.
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('shows closed and canceled outbounds as read-only notices', async () => {
    getMock.mockResolvedValue(loaded('Y'));
    const closed = renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    expect(await screen.findByText('의뢰마감된 품목이 있어 수정하거나 취소할 수 없습니다.')).toBeInTheDocument();
    closed.unmount();

    getMock.mockResolvedValue(loaded('N', 'N'));
    renderPage({ purchaseOutboundId: 200, mode: 'edit' });
    expect(await screen.findByText('취소된 출고입니다. 조회만 할 수 있습니다.')).toBeInTheDocument();
    expect(cancelMock).not.toHaveBeenCalled();
  });
});

type RenderOptions = {
  permissions?: MenuPermission;
  purchaseOutboundId?: number;
  mode?: 'create' | 'edit' | 'view';
};

function renderPage(options: RenderOptions = {}) {
  const router = createMemoryRouter(
    [{
      path: '/',
      element: (
        <PurchaseOutboundCreatePage
          selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
          currentMenuName="출고등록"
          breadcrumbItems={['구매자재', '출고관리', '출고등록']}
          content={{ title: '출고등록', description: '의뢰를 불러와 출고합니다.', cards: [], items: [] }}
          selectedMenuPermissions={options.permissions ?? ALL}
          purchaseOutboundId={options.purchaseOutboundId}
          mode={options.mode}
        />
      ),
    }],
    { initialEntries: ['/'] },
  );
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}

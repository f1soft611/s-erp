import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPurchaseOutboundRequest,
  deletePurchaseOutboundRequest,
  getPurchaseOutboundRequest,
  updatePurchaseOutboundRequest,
} from '../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service';
import { PurchaseOutboundRequestCreatePage } from '../src/pages/materials/outbound/request/PurchaseOutboundRequestCreatePage';
import type { PurchaseOutboundRequestItem } from '../src/pages/materials/outbound/request/types/purchaseOutboundRequest.types';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-11-24'),
}));

vi.mock('../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service')
  >();
  return {
    ...actual,
    createPurchaseOutboundRequest: vi.fn(),
    deletePurchaseOutboundRequest: vi.fn(),
    getPurchaseOutboundRequest: vi.fn(),
    updatePurchaseOutboundRequest: vi.fn(),
    fetchPurchaseUseTypeOptions: vi.fn(async () => [{ value: 'PRODUCTION', label: '생산' }]),
    fetchWarehouseOptions: vi.fn(async () => [{ value: '5', label: '원재료창고' }]),
    searchPurchaseMaterials: vi.fn(async () => [
      { id: 101, code: 'M-101', name: '품목 101', spec: '10mm', unit: 'EA' },
    ]),
  };
});

const pickerSpy = vi.hoisted(() => ({ props: null as Record<string, any> | null, multi: null as Record<string, any> | null }));
vi.mock('../src/shared/components/material-picker', () => ({
  MaterialSelectDialog: (props: Record<string, any>) => {
    if (props.selectionMode === 'multiple') pickerSpy.multi = props; else pickerSpy.props = props;
    return props.open ? (
      <div role="dialog" aria-label="품목 도움창 스텁">
        <button type="button" onClick={() => props.onChange?.(PICKED_ITEMS[0])}>스텁 단건 선택</button>
        <button type="button" onClick={() => props.onApply?.(PICKED_ITEMS)}>스텁 다건 적용</button>
        <button type="button" onClick={() => props.onApply?.([])}>스텁 0건 적용</button>
      </div>
    ) : null;
  },
}));

/** 품목 도움창이 돌려주는 값(필요한 필드만 의미 있고 나머지는 빈 값). */
const PICKED_ITEMS = [
  { materialId: 202, materialCode: 'M-202', materialName: '품목 202', materialSpec: '20mm', materialSpec2: '', unit: 'KG' },
  { materialId: 203, materialCode: 'M-203', materialName: '품목 203', materialSpec: '', materialSpec2: '', unit: 'EA' },
].map((item) => ({
  materialTypeCode: 'RAW', materialKind: '', storeMethod: '', expiryedStatus: 'NONE', expiryedCount: null, itemClsId: null,
  itemClsPath: '', parentAt: 'N', parentMaterialId: null, parentMaterialCode: '', parentMaterialName: '', warehouseCode: '',
  customerCode: '', customerName: '', safeInvoice: null, materialWeight: null, pkgWeight: null, pkgQty: null, itemBarcode: '',
  materialNo: '', etc: '', imageCount: 0, mapped: 'N', relatedOnly: 'N', unitPrice: null, currency: '', foreignUnitPrice: null,
  taxType: '', vatIncludedAt: '', ...item,
}));

vi.mock('../src/pages/dashboard/services/profileSettings.service', () => ({
  fetchMyProfile: vi.fn(async () => ({
    userId: 'user01',
    employeeId: 7,
    name: '홍길동',
    departmentName: '생산지원팀',
  })),
}));

const getMock = vi.mocked(getPurchaseOutboundRequest);
const updateMock = vi.mocked(updatePurchaseOutboundRequest);
const createMock = vi.mocked(createPurchaseOutboundRequest);
const deleteMock = vi.mocked(deletePurchaseOutboundRequest);

const ALL: MenuPermission = { read: true, create: true, update: true, delete: true };

describe('purchase outbound request create page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows auto numbering and the login user as requester for a new request', async () => {
    renderPage();
    expect(screen.getByLabelText('의뢰번호')).toHaveValue('저장 시 자동 채번');
    await waitFor(() => expect(screen.getByLabelText('요청자')).toHaveValue('홍길동'));
    expect(screen.getByLabelText('요청부서')).toHaveValue('생산지원팀');
    expect(screen.getByLabelText('요청자')).toHaveAttribute('readonly');
  });

  it('blocks saving without detail rows and does not call the server', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('품목 상세를 1건 이상 입력해 주세요.')).toBeInTheDocument();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('explains locked rows and disables deleting a request that has outbound history', async () => {
    getMock.mockResolvedValue(loaded(4));
    renderPage({ purchaseOutboundRequestId: 300, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toHaveValue('MQ-20261124-0001'));
    expect(screen.getByText(/출고되었거나 마감된 품목은 수정하거나 삭제할 수 없습니다/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('allows deleting a request without outbound history', async () => {
    getMock.mockResolvedValue(loaded(0));
    renderPage({ purchaseOutboundRequestId: 300, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toHaveValue('MQ-20261124-0001'));
    expect(screen.queryByText(/출고되었거나 마감된 품목은/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).toBeEnabled();
  });

  it('opens the common material dialog for the selected row with purchase conditions and fills the row from the choice', async () => {
    getMock.mockResolvedValue(loaded(0));
    renderPage({ purchaseOutboundRequestId: 300, mode: 'edit' });
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toHaveValue('MQ-20261124-0001'));
    const grid = screen.getByRole('grid', { name: '자재출고의뢰 상세 목록' });
    fireEvent.click(await within(grid).findByRole('gridcell', { name: '품목 101' }));
    fireEvent.click(screen.getByRole('button', { name: '품목 선택' }));

    const dialog = await screen.findByRole('dialog', { name: '품목 도움창 스텁' });
    expect(pickerSpy.props).toMatchObject({ open: true, tradeType: '매입', materialTypeCodes: ['RAW', 'SUB', 'SUPPLY'] });
    expect(pickerSpy.props?.selectionMode).toBeUndefined();
    expect(pickerSpy.props?.customer).toBeUndefined();

    fireEvent.click(within(dialog).getByRole('button', { name: '스텁 단건 선택' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 도움창 스텁' })).not.toBeInTheDocument());
    expect(grid).toHaveTextContent('M-202');
    expect(grid).toHaveTextContent('품목 202');
    expect(grid).not.toHaveTextContent('M-101');
  });
  it('adds one row per chosen material from the multi-select dialog opened by the add button', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '품목 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '품목 도움창 스텁' });
    expect(pickerSpy.multi).toMatchObject({
      open: true, selectionMode: 'multiple', tradeType: '매입', materialTypeCodes: ['RAW', 'SUB', 'SUPPLY'],
    });
    expect(pickerSpy.multi?.customer).toBeUndefined();

    fireEvent.click(within(dialog).getByRole('button', { name: '스텁 다건 적용' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 도움창 스텁' })).not.toBeInTheDocument());
    const grid = screen.getByRole('grid', { name: '자재출고의뢰 상세 목록' });
    expect(within(grid).getAllByRole('gridcell', { name: 'M-202' })).toHaveLength(1);
    expect(within(grid).getAllByRole('gridcell', { name: 'M-203' })).toHaveLength(1);
    expect(grid).toHaveTextContent('품목 202');
    expect(grid).toHaveTextContent('20mm');
    expect(grid).toHaveTextContent('품목 203');

    // 같은 품목을 다시 골라도 막지 않는다(중복 허용).
    fireEvent.click(screen.getByRole('button', { name: '품목 추가' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '품목 도움창 스텁' })).getByRole('button', { name: '스텁 다건 적용' }));
    await waitFor(() => expect(within(grid).getAllByRole('gridcell', { name: 'M-202' })).toHaveLength(2));
  });

  it('changes nothing when the multi-select dialog is applied with no material', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '품목 추가' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '품목 도움창 스텁' })).getByRole('button', { name: '스텁 0건 적용' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '품목 도움창 스텁' })).not.toBeInTheDocument());
    expect(screen.getByRole('grid', { name: '자재출고의뢰 상세 목록' })).not.toHaveTextContent('M-202');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('still adds a blank row with the detail row button and keeps single selection for an existing row', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('의뢰번호')).toBeInTheDocument());
    const before = within(screen.getByRole('grid', { name: '자재출고의뢰 상세 목록' })).getAllByRole('row').length;
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
    await waitFor(() => expect(within(screen.getByRole('grid', { name: '자재출고의뢰 상세 목록' })).getAllByRole('row').length).toBe(before + 1));
    expect(screen.queryByRole('dialog', { name: '품목 도움창 스텁' })).not.toBeInTheDocument();
  });
});

type RenderOptions = {
  permissions?: MenuPermission;
  purchaseOutboundRequestId?: number;
  mode?: 'create' | 'edit' | 'view';
};

function renderPage(options: RenderOptions = {}) {
  const router = createMemoryRouter(
    [{
      path: '/',
      element: (
        <PurchaseOutboundRequestCreatePage
          selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
          currentMenuName="출고의뢰등록"
          breadcrumbItems={['구매자재', '출고관리', '출고의뢰등록']}
          content={{ title: '출고의뢰등록', description: '자재 출고를 의뢰합니다.', cards: [], items: [] }}
          selectedMenuPermissions={options.permissions ?? ALL}
          purchaseOutboundRequestId={options.purchaseOutboundRequestId}
          mode={options.mode}
        />
      ),
    }],
    { initialEntries: ['/'] },
  );
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}

function loaded(outboundQty: number): PurchaseOutboundRequestItem {
  return {
    purchaseOutboundRequestId: 300,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    remark: null,
    createdByName: '홍길동',
    createdAt: '2026-11-24 08:38',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundRequestDetailId: 400,
      lineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: '10mm',
      unit: 'EA',
      requestQty: 10,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useType: 'PRODUCTION',
      useTypeName: '생산',
      requestRemark: null,
      closeAt: 'N',
      outboundQty,
    }],
  };
}

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet } from '../src/shared/services/apiClient';
import { PurchaseOutboundStatusPage } from '../src/pages/materials/outbound/status/PurchaseOutboundStatusPage';
import {
  fetchPurchaseOutboundHistory,
  isPurchaseOutboundStatusSearchSession,
  purchaseOutboundProgressLabel,
  searchPurchaseOutboundStatus,
  toPurchaseOutboundStatusFilters,
} from '../src/pages/materials/outbound/status/services/purchaseOutboundStatus.service';
import { getPurchaseOutboundRequest } from '../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service';
import type { PurchaseOutboundRequestItem } from '../src/pages/materials/outbound/request/types/purchaseOutboundRequest.types';
import type {
  PurchaseOutboundHistoryRow,
  PurchaseOutboundStatusRow,
} from '../src/pages/materials/outbound/status/types/purchaseOutboundStatus.types';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

vi.mock('../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service')
  >();
  return { ...actual, getPurchaseOutboundRequest: vi.fn() };
});

vi.mock('../src/pages/materials/request/create/services/purchaseRequest.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/pages/materials/request/create/services/purchaseRequest.service')>();
  return { ...actual, fetchPurchaseUseTypeOptions: vi.fn(async () => [{ value: 'PRODUCTION', label: '생산' }]) };
});

vi.mock('../src/shared/hooks/usePageSearchDefaults', () => ({
  usePageSearchDefaults: () => ({
    values: { requestDt: { from: '2026-11-01', to: '2026-11-30' }, status: 'ACTIVE' },
    loading: false,
    error: null,
    retry: vi.fn(),
    initialLoad: { loading: false, error: null, hasLoaded: true },
  }),
}));

// 편집 창 안의 실제 등록 화면은 각자의 테스트에서 검증한다. 여기서는 어떤 모드로 열리는지만 본다.
vi.mock('../src/pages/materials/outbound/create/PurchaseOutboundCreatePage', () => ({
  PurchaseOutboundCreatePage: ({ mode, purchaseOutboundId }: { mode: string; purchaseOutboundId: number }) => (
    <div data-testid="outbound-page">{`출고 ${purchaseOutboundId} ${mode}`}</div>
  ),
}));
vi.mock('../src/pages/materials/outbound/request/PurchaseOutboundRequestCreatePage', () => ({
  PurchaseOutboundRequestCreatePage: ({ mode, purchaseOutboundRequestId }: { mode: string; purchaseOutboundRequestId: number }) => (
    <div data-testid="request-page">{`의뢰 ${purchaseOutboundRequestId} ${mode}`}</div>
  ),
}));

const apiGetMock = vi.mocked(apiGet);
const getRequestMock = vi.mocked(getPurchaseOutboundRequest);

function statusRow(overrides: Partial<PurchaseOutboundStatusRow> = {}): PurchaseOutboundStatusRow {
  return {
    purchaseOutboundRequestId: 300,
    purchaseOutboundRequestDetailId: 400,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    status: 'ACTIVE',
    lineNo: 1,
    materialCode: 'M-101',
    materialName: '품목 101',
    materialSpec: null,
    unit: 'EA',
    requestQty: 10,
    outboundQty: 4,
    remainQty: 6,
    progress: 'PARTIAL',
    outRequestDt: '2026-11-25',
    useType: 'PRODUCTION',
    useTypeName: '생산',
    closeAt: 'N',
    requestRemark: null,
    ...overrides,
  };
}

function historyRow(overrides: Partial<PurchaseOutboundHistoryRow> = {}): PurchaseOutboundHistoryRow {
  return {
    purchaseOutboundId: 200,
    outboundNo: 'MO-20261125-0001',
    outboundDt: '2026-11-25',
    outbounderName: '홍길동',
    status: 'ACTIVE',
    requestLineNo: 1,
    materialCode: 'M-101',
    materialName: '품목 101',
    outboundQty: 4,
    warehouseName: '원재료창고',
    remark: null,
    ...overrides,
  };
}

function requestItem(): PurchaseOutboundRequestItem {
  return {
    purchaseOutboundRequestId: 300,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    remark: '긴급',
    createdByName: '홍길동',
    createdAt: '2026-11-24 09:00',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundRequestDetailId: 400,
      lineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: null,
      unit: 'EA',
      requestQty: 10,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useType: 'PRODUCTION',
      useTypeName: '생산',
      requestRemark: null,
      closeAt: 'N',
      outboundQty: 4,
    }],
  };
}

describe('purchase outbound status service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps search values to filters and defaults the status to active', () => {
    const filters = toPurchaseOutboundStatusFilters(' MQ ', {
      requestDt: { from: '2026-11-01', to: '2026-11-30' },
      requesterName: '홍',
      progress: 'DONE',
    });
    expect(filters).toEqual({
      keyword: 'MQ',
      requestDtFrom: '2026-11-01',
      requestDtTo: '2026-11-30',
      requesterKeyword: '홍',
      status: 'ACTIVE',
      progress: 'DONE',
    });
    expect(toPurchaseOutboundStatusFilters('', { requestDt: { from: 'a', to: 'b' }, status: 'ALL' }).status).toBe('ALL');
  });

  it('does not restore a saved search without the required request date range', () => {
    const range = { from: '2026-11-01', to: '2026-11-30' };
    expect(isPurchaseOutboundStatusSearchSession({ keyword: '', detailValues: { requestDt: range } })).toBe(true);
    expect(isPurchaseOutboundStatusSearchSession({ keyword: '', detailValues: {} })).toBe(false);
    expect(isPurchaseOutboundStatusSearchSession({ keyword: '', detailValues: { requestDt: { from: '2026-11-01' } } })).toBe(false);
  });

  it('labels the progress codes and calls the status and history endpoints', async () => {
    expect(purchaseOutboundProgressLabel('NONE')).toBe('미출고');
    expect(purchaseOutboundProgressLabel('PARTIAL')).toBe('부분출고');
    expect(purchaseOutboundProgressLabel('DONE')).toBe('출고완료');

    apiGetMock.mockResolvedValue({ resultList: [statusRow()] });
    await searchPurchaseOutboundStatus({ requestDtFrom: '2026-11-01', requestDtTo: '2026-11-30', status: 'ALL' });
    expect(apiGetMock).toHaveBeenCalledWith(
      '/api/v1/materials/outbound-request-status?requestDtFrom=2026-11-01&requestDtTo=2026-11-30&status=ALL',
    );
    apiGetMock.mockResolvedValue({ resultList: [historyRow()] });
    expect(await fetchPurchaseOutboundHistory(300)).toHaveLength(1);
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/outbound-request-status/300/history');
  });
});

describe('purchase outbound status page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    apiGetMock.mockImplementation(async (url: string) =>
      (url.startsWith('/api/v1/common/comments') ? { resultList: [] } : url.includes('/history') ? { resultList: [historyRow()] } : { resultList: [statusRow()], resultCnt: 1 }));
    getRequestMock.mockResolvedValue(requestItem());
  });

  it('shows one row per request detail and searches with the required range and active status', async () => {
    renderPage();
    const grid = await screen.findByRole('grid', { name: '출고의뢰별출고현황 목록' });
    await within(grid).findByText('품목 101');
    expect(grid).toHaveTextContent('MQ-20261124-0001');
    expect(apiGetMock.mock.calls[0][0]).toContain('requestDtFrom=2026-11-01');
    expect(apiGetMock.mock.calls[0][0]).toContain('status=ACTIVE');
  });

  it('opens the request detail directly when arriving with a requestId from the stock status ledger link', async () => {
    renderPage({}, { requestId: 300 });
    const history = await screen.findByRole('table', { name: '출고 이력 목록' });
    expect(history).toHaveTextContent('원재료창고');
    expect(getRequestMock).toHaveBeenCalledWith(300);
  });

  it('opens the linked outbound dialog after the request detail loads when arriving with an outboundId', async () => {
    renderPage({}, { requestId: 300, outboundId: 200 });
    expect(await screen.findByTestId('outbound-page')).toHaveTextContent('출고 200 edit');
    expect(screen.getByText('자재출고 수정')).toBeInTheDocument();
  });

  it('opens a canceled linked outbound read-only and ignores an outboundId that is not in the history', async () => {
    apiGetMock.mockImplementation(async (url: string) =>
      (url.startsWith('/api/v1/common/comments') ? { resultList: [] } : url.includes('/history') ? { resultList: [historyRow({ status: 'CANCELED' })] } : { resultList: [statusRow()], resultCnt: 1 }));
    const first = renderPage({}, { requestId: 300, outboundId: 200 });
    expect(await screen.findByTestId('outbound-page')).toHaveTextContent('출고 200 view');
    first.unmount();

    renderPage({}, { requestId: 300, outboundId: 999 });
    await screen.findByRole('table', { name: '출고 이력 목록' });
    expect(screen.queryByTestId('outbound-page')).not.toBeInTheDocument();
  });

  it('shows LOT expiry and manufacture dates and totals only active rows per request item', async () => {
    apiGetMock.mockImplementation(async (url: string) =>
      (url.startsWith('/api/v1/common/comments') ? { resultList: [] } : url.includes('/history')
        ? {
            resultList: [
              historyRow({ lotNo: 'L-1', expireDt: '2026-12-20', manufactureDt: '2026-10-01', outboundQty: 10 }),
              historyRow({ lotNo: 'L-2', expireDt: '2027-01-05', manufactureDt: null, outboundQty: 5 }),
              historyRow({ purchaseOutboundId: 201, outboundNo: 'MO-2', status: 'CANCELED', outboundQty: 99 }),
            ],
          }
        : { resultList: [statusRow()], resultCnt: 1 }));
    renderPage({}, { requestId: 300 });
    const history = await screen.findByRole('table', { name: '출고 이력 목록' });
    expect(history).toHaveTextContent('2026-12-20');
    expect(history).toHaveTextContent('2027-01-05');
    expect(screen.getByLabelText('품목별 출고 합계')).toHaveTextContent('1. 품목 101 15 (LOT 2건)');
  });

  it('opens the request detail with the outbound history and edits an outbound in a dialog', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'MQ-20261124-0001 상세 보기' }));
    const history = await screen.findByRole('table', { name: '출고 이력 목록' });
    expect(history).toHaveTextContent('원재료창고');
    expect(screen.getByRole('table', { name: '출고의뢰 품목 목록' })).toHaveTextContent('품목 101');

    fireEvent.click(within(history).getByRole('button', { name: 'MO-20261125-0001 출고 보기' }));
    expect(await screen.findByTestId('outbound-page')).toHaveTextContent('출고 200 edit');
    expect(screen.getByText('자재출고 수정')).toBeInTheDocument();
  });

  it('작성자 메타데이터와 품목 건수 Chip, 행별 출고 진행상태를 보여준다', async () => {
    getRequestMock.mockResolvedValue({
      ...requestItem(),
      createdByName: '김구매',
      createdByProfileImage: null,
      createdAt: '2026-11-24 09:00',
      details: [
        { ...requestItem().details[0], purchaseOutboundRequestDetailId: 400, outboundQty: 10 }, // 요청량과 같음 -> 출고완료
        { ...requestItem().details[0], purchaseOutboundRequestDetailId: 401, outboundQty: 4 }, // 요청량 10보다 적음 -> 부분출고
      ],
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'MQ-20261124-0001 상세 보기' }));
    expect(await screen.findByText('김구매')).toBeInTheDocument();
    expect(screen.getByText('작성자 · 등록 2026-11-24 09:00')).toBeInTheDocument();
    expect(screen.getByText('출고의뢰 품목')).toBeInTheDocument();
    expect(screen.getAllByText('2건').length).toBeGreaterThan(0);
    const table = screen.getByRole('table', { name: '출고의뢰 품목 목록' });
    expect(within(table).getByText('출고완료')).toBeInTheDocument();
    expect(within(table).getByText('부분출고')).toBeInTheDocument();
  });

  it('댓글 섹션이 붙어 있다', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'MQ-20261124-0001 상세 보기' }));
    expect(await screen.findByRole('region', { name: '댓글' })).toBeInTheDocument();
  });

  it('opens a canceled outbound read-only and hides request edit without update permission', async () => {
    apiGetMock.mockImplementation(async (url: string) =>
      (url.startsWith('/api/v1/common/comments') ? { resultList: [] } : url.includes('/history')
        ? { resultList: [historyRow({ status: 'CANCELED' })] }
        : { resultList: [statusRow()], resultCnt: 1 }));
    renderPage({ requestPermissions: { read: true } });
    fireEvent.click(await screen.findByRole('button', { name: 'MQ-20261124-0001 상세 보기' }));
    const history = await screen.findByRole('table', { name: '출고 이력 목록' });
    fireEvent.click(within(history).getByRole('button', { name: 'MO-20261125-0001 출고 보기' }));
    expect(await screen.findByTestId('outbound-page')).toHaveTextContent('출고 200 view');

    // 제목줄 X 버튼과 하단 닫기 버튼이 같은 이름이라 하단(마지막) 버튼을 누른다.
    fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: '닫기' }).slice(-1)[0]);
    await waitFor(() => expect(screen.queryByTestId('outbound-page')).not.toBeInTheDocument());
    fireEvent.click(await screen.findByRole('button', { name: '출고의뢰 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
  });

  it('shows the server error and keeps the screen when the search fails', async () => {
    apiGetMock.mockRejectedValue(new Error('의뢰일 기간을 입력해 주세요.'));
    renderPage();
    expect(await screen.findByRole('button', { name: '출고의뢰별출고현황 다시 불러오기' })).toBeInTheDocument();
  });
});

type RenderOptions = {
  requestPermissions?: MenuPermission;
  outboundPermissions?: MenuPermission;
};

function renderPage(options: RenderOptions = {}, state: unknown = null) {
  const all: MenuPermission = { read: true, create: true, update: true, delete: true };
  const router = createMemoryRouter(
    [{
      path: '/',
      element: (
        <PurchaseOutboundStatusPage
          selectedModule={{
            id: 'materials',
            name: '구매자재',
            icon: null,
            tree: [{
              id: 'outbound',
              name: '출고관리',
              children: [
                {
                  id: 'outbound-request-create',
                  name: '출고의뢰등록',
                  pageKey: 'outbound-request-create',
                  permissions: options.requestPermissions ?? all,
                },
                {
                  id: 'outbound-create',
                  name: '출고등록',
                  pageKey: 'outbound-create',
                  permissions: options.outboundPermissions ?? all,
                },
              ],
            }],
            menus: [],
          }}
          currentMenuName="출고의뢰별출고현황"
          breadcrumbItems={['구매자재', '출고관리', '출고의뢰별출고현황']}
          content={{ title: '출고의뢰별출고현황', description: '', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, excel: true }}
        />
      ),
    }],
    { initialEntries: [{ pathname: '/', state }] },
  );
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}

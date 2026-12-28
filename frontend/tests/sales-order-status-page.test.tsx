import { useLayoutEffect } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { apiGet, apiPut } from '../src/shared/services/apiClient';
import { SalesOrderStatusPage } from '../src/pages/sales/order/status/SalesOrderStatusPage';
import { SalesOrderStatusGrid } from '../src/pages/sales/order/status/components/SalesOrderStatusGrid';
import { SalesOrderStatusDetailPanel } from '../src/pages/sales/order/status/components/SalesOrderStatusDetailPanel';
import * as decimalContext from '../src/shared/grid-decimal-policy/gridDecimalPolicyContext';
import * as decimalColumns from '../src/shared/services/decimalColumnContract';
import { useSalesOrderStatusDetail } from '../src/pages/sales/order/status/hooks/useSalesOrderStatusDetail';
import { useSalesOrderStatusList } from '../src/pages/sales/order/status/hooks/useSalesOrderStatusList';
import { createSalesOrderStatusColumns } from '../src/pages/sales/order/status/data/salesOrderStatusColumns';
import { fetchSalesOrderCommonCodes } from '../src/pages/sales/order/services/salesOrderCommonCode.service';
import type { SalesOrderStatusFilters, SalesOrderStatusRow } from '../src/pages/sales/order/status/types/salesOrderStatus.types';
import type { SalesOrderItem } from '../src/pages/sales/order/create/types/salesOrder.types';
import type { MenuPermission, ModuleItem } from '../src/pages/dashboard/types/dashboard';
import { ApiResponseError } from '../src/shared/services/apiErrors';
import { downloadCommonFile, fetchCommonFiles } from '../src/shared/services/commonContentApi';
import { createShortLink } from '../src/shared/services/shortLink.service';

vi.mock('../src/shared/services/shortLink.service', () => ({ createShortLink: vi.fn() }));

vi.mock('../src/shared/services/apiClient', () => {
  const get = vi.fn();
  const put = vi.fn();
  const post = vi.fn();
  return {
    apiGet: get,
    apiGetWithExactDecimals: (path: string) => get(path),
    apiPost: post,
    apiPostWithExactDecimals: (path: string, data: unknown) => post(path, data),
    apiPut: put,
    apiPutWithExactDecimals: (path: string, data: unknown) => put(path, data),
    apiDelete: vi.fn(),
  };
});
vi.mock('../src/shared/components/feed/OwnerCommentsSection', async () => {
  const { useEffect } = await import('react');
  return {
  OwnerCommentsSection: ({ ownerType, ownerId, renderContentPreview, onSettled, reloadKey }: { ownerType: string; ownerId: number; renderContentPreview?: unknown; onSettled?: (id: number) => void; reloadKey?: number }) => {
    useEffect(() => { onSettled?.(ownerId); }, [ownerId]);
    return (
    <div data-testid="owner-comments" data-owner-type={ownerType} data-owner-id={ownerId} data-preview-type={typeof renderContentPreview} data-reload-key={reloadKey} />
    );
  },
  };
});
vi.mock('../src/pages/sales/order/services/salesOrderCommonCode.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/sales/order/services/salesOrderCommonCode.service')>()),
  fetchSalesOrderCommonCodes: vi.fn(),
  getSalesOrderCodeLabel: (options: Array<{ value: string; label: string }>, value?: string | null) =>
    options.find((option) => option.value === value)?.label ?? value ?? '',
}));

vi.mock('../src/shared/services/commonContentApi', () => ({
  fetchCommonFiles: vi.fn(async () => []),
  downloadCommonFile: vi.fn(async () => undefined),
}));

const apiGetMock = vi.mocked(apiGet);
const apiPutMock = vi.mocked(apiPut);
const fetchSalesOrderCommonCodesMock = vi.mocked(fetchSalesOrderCommonCodes);
const SYSTEM_TODAY = '2026-10-27';

const statusRow: SalesOrderStatusRow = {
  salesOrderId: 300,
  salesOrderDetailId: 450,
  orderNo: 'SO-20261027-0001',
  orderDt: '2026-10-27',
  customerCode: 'C-10',
  customerName: '거래처 10',
  quotNo: 'Q-1',
  status: '수주등록',
  headerDeliveryDt: '2026-11-01',
  deliveryPlace: '본사 창고',
  deliveryMethod: '택배',
  remark: '긴급',
  lineNo: 1,
  materialCode: 'M-20',
  materialName: '품목 20',
  unit: 'EA',
  orderQty: 2,
  unitPrice: 100,
  supplyAmt: 200,
  vatAmt: 20,
  totalAmt: 220,
  deliveryDt: '2026-11-01',
  shippedQty: 0,
  lineStatus: '대기',
};

function listRequests(): URLSearchParams[] {
  return apiGetMock.mock.calls
    .map(([path]) => String(path))
    .filter((path) => path.startsWith('/api/v1/sales/order-status'))
    .map((path) => new URLSearchParams(path.split('?')[1] ?? ''));
}

function createOrderItem(overrides: Partial<SalesOrderItem> = {}): SalesOrderItem {
  return {
    salesOrderId: 300,
    orderNo: 'SO-20261027-0001',
    orderDt: '2026-10-27',
    customerId: 10,
    customerCode: 'C-10',
    customerName: '거래처 10',
    salesDestinationId: 90,
    destinationCode: 'D-90',
    destinationName: '납품처 90',
    billingCustomerId: 10,
    billingCustomerCode: 'C-10',
    billingCustomerName: '거래처 10',
    receiptMethod: 'EMAIL',
    orderType: 'NORMAL',
    quotNo: 'Q-1',
    deliveryDt: '2026-11-01',
    deliveryPlace: '본사 창고',
    deliveryMethod: '택배',
    status: '수주등록',
    totalAmt: 220,
    remark: '긴급',
    createdBy: 'user01',
    createdByName: '홍길동',
    createdByProfileImage: 'data:image/png;base64,cHJvZmlsZQ==',
    createdAt: '2026-10-27 13:38',
    writer: false,
    details: [
      {
        salesOrderDetailId: 450,
        lineNo: 1,
        materialId: 20,
        materialCode: 'M-20',
        materialName: '품목 20',
        orderQty: 2,
        unitPrice: 100,
        supplyAmt: 200,
        vatAmt: 20,
        totalAmt: 220,
        deliveryDt: '2026-11-01',
        shippedQty: 0,
        lineStatus: '대기',
      },
    ],
    ...overrides,
  };
}

let orderItem: SalesOrderItem = createOrderItem();

it('formats order detail values with their shared field rules', () => {
  const rule = { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' } as const;
  const policy = vi.spyOn(decimalContext, 'usePolicyDecimalRule').mockReturnValue({ number: rule, decimal: rule, currency: rule });
  const original = decimalColumns.getDecimalColumnContract('sales.order');
  const columns = vi.spyOn(decimalColumns, 'getDecimalColumnContract').mockReturnValue({
    ...original, orderQty: { type: 'number', places: 1 }, unitPrice: { type: 'decimal', places: 2 },
    totalAmount: { type: 'currency', places: 2 }, orderTotal: { type: 'currency', places: 1 },
  });
  try {
    render(<SalesOrderStatusDetailPanel order={createOrderItem()} loading={false} error="" canEdit={false}
      orderStatusOptions={[]} progressStatusOptions={[]} deliveryMethodOptions={[]}
      onClose={() => undefined} onView={() => undefined} onEdit={() => undefined} />);
    expect(screen.getByText('2.0', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('100.00', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('220.00', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('220.0', { exact: true })).toBeInTheDocument();
  } finally { columns.mockRestore(); policy.mockRestore(); }
});

const salesModule: ModuleItem = {
  id: 'sales',
  name: '영업관리',
  icon: null,
  tree: [
    {
      id: 'order',
      name: '수주관리',
      children: [
        {
          id: 'create',
          name: '수주등록',
          pageKey: 'create',
          path: '/sales/order/create',
          permissions: { read: true, create: true, update: true, delete: true },
        },
        {
          id: 'status',
          name: '수주현황',
          pageKey: 'status',
          path: '/sales/order/status',
          permissions: { read: true, create: false, update: false, delete: false, excel: true },
        },
      ],
    },
  ],
  menus: [],
};

function renderStatusPage(
  permissions: MenuPermission = { read: true, create: false, update: false, delete: false, excel: true },
  initialEntry = '/',
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
    <SalesOrderStatusPage
      selectedModule={salesModule}
      currentMenuName="수주현황"
      breadcrumbItems={['영업관리', '수주관리', '수주현황']}
      content={{ title: '수주현황', description: '수주 현황을 조회합니다.', cards: [], items: [] }}
      selectedMenuPermissions={permissions}
    />
    </MemoryRouter>,
  );
}

async function openOrderDetailPanel() {
  // 목록 최초 렌더링은 단독 실행에서도 0.4~1초가 걸려 기본 1초 대기는 병렬 실행 부하에서 경계에 걸린다.
  fireEvent.click(
    await screen.findByRole('button', { name: 'SO-20261027-0001 상세 보기' }, { timeout: 5000 }),
  );
  const panel = await screen.findByRole('region', { name: '수주 상세' });
  // 본문+댓글 단일 스피너가 사라질 때까지 기다린다.
  await waitFor(() => expect(screen.queryByRole('status', { name: /불러오는 중/ })).toBeNull());
  return panel;
}

describe('sales order status page', () => {
  const attachmentPanelProps = { loading: false, error: '', canEdit: false, orderStatusOptions: [], progressStatusOptions: [],
    deliveryMethodOptions: [], onClose: () => undefined, onView: () => undefined, onEdit: () => undefined };

  it('detailPanel_showsReadOnlyAttachmentsAndDownloads', async () => {
    vi.mocked(fetchCommonFiles).mockClear();
    vi.mocked(fetchCommonFiles).mockResolvedValue([{ fileId: 11, fileName: 'receipt.pdf', fileSize: 20 }]);
    render(<SalesOrderStatusDetailPanel order={createOrderItem()} {...attachmentPanelProps} />);
    expect(await screen.findByText('receipt.pdf')).toBeInTheDocument();
    expect(fetchCommonFiles).toHaveBeenCalledWith('SALES_ORDER', 300);
    expect(screen.queryByRole('button', { name: '첨부 파일 삭제' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '파일 추가' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '첨부 파일 다운로드' }));
    expect(downloadCommonFile).toHaveBeenCalledWith('SALES_ORDER', 300, '11', 'receipt.pdf');
  });

  it('detailPanel_showsEmptyAttachmentMessage', async () => {
    vi.mocked(fetchCommonFiles).mockResolvedValue([]);
    render(<SalesOrderStatusDetailPanel order={createOrderItem()} {...attachmentPanelProps} />);
    expect(await screen.findByText('첨부파일이 없습니다')).toBeInTheDocument();
  });

  it('detailPanel_refetchesAttachments_whenOrderDetailIsRefreshed', async () => {
    const fetchFiles = vi.mocked(fetchCommonFiles);
    fetchFiles.mockClear();
    fetchFiles.mockResolvedValue([{ fileId: 11, fileName: 'receipt.pdf', fileSize: 20 }]);
    const base = createOrderItem();
    const { rerender } = render(<SalesOrderStatusDetailPanel order={base} {...attachmentPanelProps} />);
    expect(await screen.findByText('receipt.pdf')).toBeInTheDocument();
    // 패널은 로딩 중 숨겨 둔 자식을 본문으로 옮겨 다시 마운트하므로 초기 조회 횟수는 고정하지 않고 이후 증가분만 확인한다.
    const callsBeforeRefresh = fetchFiles.mock.calls.length;

    // 수정 저장 후 refreshDetail이 새 상세 객체를 내려보내면 첨부도 다시 조회한다.
    fetchFiles.mockResolvedValue([
      { fileId: 11, fileName: 'receipt.pdf', fileSize: 20 },
      { fileId: 12, fileName: 'added.pdf', fileSize: 30 },
    ]);
    rerender(<SalesOrderStatusDetailPanel order={{ ...base }} {...attachmentPanelProps} />);
    expect(await screen.findByText('added.pdf')).toBeInTheDocument();
    expect(fetchFiles).toHaveBeenCalledTimes(callsBeforeRefresh + 1);
  });

  it('detailPanel_commentsReloadKey_staysOnFirstLoad_incrementsWhenOrderRefetched', () => {
    const props = { loading: false, error: '', canEdit: false, orderStatusOptions: [], progressStatusOptions: [],
      deliveryMethodOptions: [], onClose: () => undefined, onView: () => undefined, onEdit: () => undefined };
    const base = createOrderItem();
    const { rerender } = render(<SalesOrderStatusDetailPanel order={null} {...props} />);
    rerender(<SalesOrderStatusDetailPanel order={base} {...props} />);
    expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-reload-key', '0');
    rerender(<SalesOrderStatusDetailPanel order={{ ...base }} {...props} />);
    expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-reload-key', '1');
  });

  it('detailPanel_rendersOwnerCommentsSection_withOwnerTypeAndId', () => {
    const props = { loading: false, error: '', canEdit: false, orderStatusOptions: [], progressStatusOptions: [],
      deliveryMethodOptions: [], onClose: () => undefined, onView: () => undefined, onEdit: () => undefined };
    const { rerender } = render(<SalesOrderStatusDetailPanel order={null} {...props} />);
    expect(screen.queryByTestId('owner-comments')).not.toBeInTheDocument();
    rerender(<SalesOrderStatusDetailPanel order={createOrderItem()} {...props} />);
    expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-owner-type', 'SALES_ORDER');
    expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-preview-type', 'function');
    expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-owner-id', '300');
  });

  it('statusPage_opensDetailFromQueryParam', async () => {
    renderStatusPage(undefined, '/?salesOrderId=300');
    const panel = await screen.findByRole('region', { name: '수주 상세' }, { timeout: 5000 });
    expect(await within(panel).findByTestId('owner-comments')).toHaveAttribute('data-owner-id', '300');
    expect(apiGetMock).toHaveBeenCalledWith('/api/v1/sales/orders/300');
  });

  it('statusPage_invalidParam_showsNoCrash', async () => {
    renderStatusPage(undefined, '/?salesOrderId=abc');
    await screen.findByRole('button', { name: 'SO-20261027-0001 상세 보기' }, { timeout: 5000 });
    expect(screen.queryByRole('region', { name: '수주 상세' })).not.toBeInTheDocument();
  });

  it('statusPage_missingDocument_showsPanelError', async () => {
    apiGetMock.mockImplementation((path: string) => {
      if (path.includes('/common/system-date')) return Promise.resolve({ today: SYSTEM_TODAY });
      if (path === '/api/v1/sales/orders/999') return Promise.reject(new ApiResponseError('수주를 찾을 수 없습니다.', 403));
      return Promise.resolve({ resultList: [statusRow], resultCnt: 1 });
    });
    renderStatusPage(undefined, '/?salesOrderId=999');
    const panel = await screen.findByRole('region', { name: '수주 상세' }, { timeout: 5000 });
    expect(await within(panel).findByText('조회 권한이 없습니다. 접근 권한을 확인해 주세요.')).toBeInTheDocument();
    expect(within(panel).queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByTestId('owner-comments')).not.toBeInTheDocument();
  });

  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
    orderItem = createOrderItem();
    apiGetMock.mockReset();
    apiPutMock.mockReset();
    fetchSalesOrderCommonCodesMock.mockReset();
    fetchSalesOrderCommonCodesMock.mockResolvedValue({
      orderStatusOptions: [
        { value: '수주등록', label: '신규 접수' },
        { value: '취소', label: '취소됨' },
      ],
      progressStatusOptions: [
        { value: '대기', label: '대기 중' },
        { value: '수주등록', label: '신규 접수' },
      ],
      deliveryMethodOptions: [{ value: '택배', label: '택배 배송' }],
    });
    apiGetMock.mockImplementation((path: string) => {
      if (path.includes('/common/system-date')) {
        return Promise.resolve({ today: SYSTEM_TODAY });
      }
      if (path === '/api/v1/sales/orders/300') {
        return Promise.resolve({ item: orderItem });
      }
      return Promise.resolve({ resultList: [statusRow], resultCnt: 1 });
    });

    apiPutMock.mockImplementation(() => Promise.resolve({ item: orderItem }));
  });

  it('publishes order request-start state in the first commit without changing cancellation or same-ID behavior', async () => {
    const requests: Array<{
      resolve: (value: { item: SalesOrderItem }) => void;
      reject: (error: Error) => void;
    }> = [];
    apiGetMock.mockImplementation(() => new Promise<{ item: SalesOrderItem }>((resolve, reject) => {
      requests.push({ resolve, reject });
    }));
    const commits: Array<{ id: number | null; loading: boolean; error: string | null }> = [];
    const { result } = renderHook(() => {
      const detail = useSalesOrderStatusDetail();
      useLayoutEffect(() => {
        commits.push({ id: detail.selectedOrderId, loading: detail.loading, error: detail.loadError });
      });
      return detail;
    });

    act(() => result.current.openDetail(300));
    expect(commits.find(({ id }) => id === 300)).toEqual({ id: 300, loading: true, error: null });
    await act(async () => requests[0].reject(new ApiResponseError('Owned order detail failure', 403)));
    expect(result.current.loadError).toBe('forbidden');
    commits.length = 0;
    act(() => result.current.refreshDetail());
    expect(commits[0]).toEqual({ id: 300, loading: true, error: null });
    await act(async () => requests[1].resolve({ item: createOrderItem() }));
    expect(result.current.order?.salesOrderId).toBe(300);
    expect(result.current.loading).toBe(false);

    act(() => result.current.openDetail(300));
    expect(requests).toHaveLength(2);
    expect(result.current.loading).toBe(false);
    expect(result.current.order?.salesOrderId).toBe(300);
    commits.length = 0;
    act(() => result.current.refreshDetail());
    expect(commits[0]).toEqual({ id: 300, loading: true, error: null });
    expect(result.current.order?.salesOrderId).toBe(300);
    await act(async () => requests[2].resolve({ item: createOrderItem() }));
    act(() => result.current.openDetail(301));
    act(() => result.current.closeDetail());
    commits.length = 0;
    act(() => result.current.openDetail(300));
    expect(commits[0]).toEqual({ id: 300, loading: true, error: null });
    expect(requests).toHaveLength(5);
    await act(async () => requests[3].resolve({ item: createOrderItem({ salesOrderId: 301 }) }));
    expect(result.current.selectedOrderId).toBe(300);
    expect(result.current.order).toBeNull();
    expect(result.current.loading).toBe(true);
    await act(async () => requests[4].resolve({ item: createOrderItem() }));
    expect(result.current.order?.salesOrderId).toBe(300);
    expect(result.current.loading).toBe(false);
    act(() => result.current.closeDetail());
    act(() => result.current.refreshDetail());
    expect(requests).toHaveLength(5);
    expect(result.current.selectedOrderId).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it.each([false, true])('publishes order list-start commits while preserving quiet reloads and paused request versions (initially ready: %s)', async (initiallyReady) => {
    const requests: Array<{
      resolve: (value: { resultList: SalesOrderStatusRow[] }) => void;
      reject: (error: Error) => void;
    }> = [];
    apiGetMock.mockImplementation(() => new Promise<{ resultList: SalesOrderStatusRow[] }>((resolve, reject) => {
      requests.push({ resolve, reject });
    }));
    const filters: SalesOrderStatusFilters = { orderDtFrom: '2026-10-01', orderDtTo: '2026-10-31' };
    const initialProps: { filters: SalesOrderStatusFilters | null } = { filters: initiallyReady ? filters : null };
    const commits: Array<{ loading: boolean; hasLoaded: boolean; error: string; initialLoading: boolean }> = [];
    const { result, rerender } = renderHook(({ filters: current }) => {
      const list = useSalesOrderStatusList(current);
      useLayoutEffect(() => {
        commits.push({ loading: list.loading, hasLoaded: list.hasLoaded, error: list.error, initialLoading: list.initialLoad.loading });
      });
      return list;
    }, { initialProps });
    if (!initiallyReady) {
      expect(requests).toHaveLength(0);
      commits.length = 0;
      rerender({ filters });
    }
    const normalStart = { loading: true, hasLoaded: false, error: '', initialLoading: true };
    const quietStart = { ...normalStart, loading: false };
    expect(commits[0]).toEqual(normalStart);
    await act(async () => requests[0].reject(new Error('Owned order list failure')));
    expect(result.current.error).toBe('Owned order list failure');
    commits.length = 0;
    act(() => result.current.retry());
    expect(commits[0]).toEqual(normalStart);
    await act(async () => requests[1].resolve({ resultList: [statusRow] }));
    expect(result.current.hasLoaded).toBe(true);

    commits.length = 0;
    act(() => result.current.refreshQuietly());
    expect(commits[0]).toEqual(quietStart);
    expect(result.current.rows).toEqual([statusRow]);
    await act(async () => requests[2].resolve({ resultList: [statusRow] }));
    commits.length = 0;
    rerender({ filters: { ...filters, keyword: 'Owned changed' } });
    expect(commits[0]).toEqual(normalStart);
    rerender({ filters: { ...filters, keyword: 'Owned latest' } });
    expect(requests).toHaveLength(5);
    await act(async () => requests[3].resolve({ resultList: [{ ...statusRow, salesOrderId: 301 }] }));
    expect(result.current.rows).toEqual([statusRow]);
    expect(result.current.loading).toBe(true);
    await act(async () => requests[4].resolve({ resultList: [statusRow] }));
    expect(result.current.loading).toBe(false);
    expect(result.current.hasLoaded).toBe(true);

    rerender({ filters: null });
    act(() => result.current.refreshQuietly());
    expect(requests).toHaveLength(5);
    expect(result.current.loading).toBe(false);
    commits.length = 0;
    rerender({ filters });
    expect(commits[0]).toEqual(quietStart);
    expect(result.current.rows).toEqual([statusRow]);
    await act(async () => requests[5].resolve({ resultList: [statusRow] }));
    rerender({ filters });
    expect(requests).toHaveLength(6);
    expect(result.current.loading).toBe(false);
    expect(result.current.hasLoaded).toBe(true);
  });

  it('displays totals for order quantity and amounts in the status grid', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000);
    render(<SalesOrderStatusGrid rows={[
      statusRow,
      { ...statusRow, salesOrderDetailId: 451, orderQty: 3, supplyAmt: 300, vatAmt: 30, totalAmt: 330 },
    ]} loading={false} canExportExcel onOpenOrder={() => {}} />);
    const summary = screen.getByTestId('f1-grid-summary-bottom');
    expect(within(summary).getByRole('gridcell', { name: '주문수량 집계' })).toHaveTextContent(/^5$/);
    expect(within(summary).getByRole('gridcell', { name: '공급가 집계' })).toHaveTextContent('500');
    expect(within(summary).getByRole('gridcell', { name: '부가세 집계' })).toHaveTextContent('50');
    expect(within(summary).getByRole('gridcell', { name: '합계 집계' })).toHaveTextContent('550');
    expect(within(summary).getByRole('gridcell', { name: '단가 집계' })).toBeEmptyDOMElement();
    width.mockRestore();
  });

  it('shows the empty result message only after success and hides it during retry and errors', async () => {
    let resolveList!: (value: { resultList: SalesOrderStatusRow[]; resultCnt: number }) => void;
    let rejectList!: (reason: Error) => void;
    apiGetMock.mockImplementation((path: string) =>
      path.includes('/common/system-date')
        ? Promise.resolve({ today: SYSTEM_TODAY })
        : new Promise((resolve, reject) => {
          resolveList = resolve;
          rejectList = reject;
        }),
    );
    renderStatusPage();
    await waitFor(() => expect(listRequests()).toHaveLength(1));
    expect(screen.queryByText(/조회 결과가 없습니다/)).not.toBeInTheDocument();

    await act(async () => resolveList({ resultList: [], resultCnt: 0 }));
    const message = (await screen.findByText(/조회 결과가 없습니다/)).closest('[role="status"]')!;
    expect(message).toHaveClass('MuiAlert-colorInfo');
    expect(
      message.compareDocumentPosition(screen.getByRole('grid', { name: '수주현황 목록' }))
        & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(within(message).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(message).queryByRole('button', { name: '검색 조건 초기화' })).not.toBeInTheDocument();
    fireEvent.click(within(message).getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(/조회 결과가 없습니다/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(listRequests()).toHaveLength(2));
    expect(screen.queryByText(/조회 결과가 없습니다/)).not.toBeInTheDocument();
    expect(listRequests().at(-1)?.get('orderDtFrom')).toBe('2026-09-27');
    expect(listRequests().at(-1)?.get('orderDtTo')).toBe(SYSTEM_TODAY);

    await act(async () => rejectList(new Error('Fixture list unavailable')));
    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('Fixture list unavailable');
    expect(screen.queryByText(/조회 결과가 없습니다/)).not.toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button'));
    expect(screen.queryByText(/조회 결과가 없습니다/)).not.toBeInTheDocument();
  });

  it('shows and retries a common-code load error', async () => {
    fetchSalesOrderCommonCodesMock
      .mockRejectedValueOnce(new Error('공통코드 연결 오류'))
      .mockResolvedValueOnce({
        orderStatusOptions: [{ value: '수주등록', label: '신규 접수' }],
        progressStatusOptions: [{ value: '대기', label: '대기 중' }],
        deliveryMethodOptions: [],
      });
    renderStatusPage();

    expect(await screen.findByText('공통코드 연결 오류')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '공통코드 다시 불러오기' }));

    expect(await screen.findByRole('grid', { name: '수주현황 목록' })).toBeInTheDocument();
    expect(fetchSalesOrderCommonCodesMock).toHaveBeenCalledTimes(2);
  });

  it('announces positive result counts and shows the message again after a reload', async () => {
    renderStatusPage();

    expect(await screen.findByRole('status')).toHaveTextContent(
      '조회 결과 총 1건입니다.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByTestId('sales-status-content')).toHaveStyle({
      paddingTop: '16px',
      paddingLeft: '16px',
      paddingRight: '16px',
      paddingBottom: '16px',
    });

    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      '조회 결과 총 1건입니다.',
    );
    expect(screen.getByTestId('sales-status-content')).toHaveStyle({
      paddingTop: '0px',
    });
  });

  it('keeps equal vertical spacing around the search result message', async () => {
    renderStatusPage();
    const message = await screen.findByRole('status');
    expect(message.parentElement).toHaveStyle({
      paddingTop: '16px',
      paddingBottom: '16px',
    });

    const gridArea = screen.getByRole('grid', { name: '수주현황 목록' })
      .parentElement?.parentElement;
    expect(gridArea).toHaveStyle({ paddingTop: '0px' });
    expect(screen.getByTestId('sales-status-content')).toHaveStyle({
      paddingTop: '0px',
      paddingBottom: '16px',
    });
  });

  it('uses the dashboard month instead of an unrelated saved search', async () => {
      window.sessionStorage.setItem('s-erp:page:sales-order-status', JSON.stringify({
        version: 1, value: { keyword: '이전 검색', detailValues: { status: '완료' } },
      }));
      window.history.replaceState(null, '', '/sales/order/status?dashboardMonth=2026-02');
      renderStatusPage();
      await waitFor(() => {
        const request = listRequests().at(-1)!;
        expect(request?.get('orderDtFrom')).toBe('2026-02-01');
        expect(request?.get('orderDtTo')).toBe('2026-02-28');
        expect(request?.get('keyword')).toBeNull();
        expect(request?.get('status')).toBeNull();
      });
    });

    it('drills down to due dates without accidentally restricting order dates', async () => {
      window.history.replaceState(null, '', '/sales/order/status?dashboardDueFrom=2026-10-28&dashboardDueTo=2026-11-03&dashboardOrderNo=SO-FIXTURE');
      renderStatusPage();
      await waitFor(() => {
        const request = listRequests().at(-1)!;
        expect(request?.get('deliveryDtFrom')).toBe('2026-10-28');
        expect(request?.get('deliveryDtTo')).toBe('2026-11-03');
        expect(request?.get('orderNo')).toBe('SO-FIXTURE');
        expect(request?.get('orderDtFrom')).toBeNull();
      });
    });
  it('restores the last search conditions after returning to the page', async () => {
    const first = renderStatusPage();
    await screen.findByText('SO-20261027-0001');
    fireEvent.change(screen.getByRole('textbox', { name: '수주현황 빠른 검색' }), {
      target: { value: '볼트' },
    });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => {
      expect(listRequests().at(-1)?.get('keyword')).toBe('볼트');
    });
    first.unmount();
    apiGetMock.mockClear();

    renderStatusPage();

    expect(screen.getByRole('textbox', { name: '수주현황 빠른 검색' })).toHaveValue('볼트');
    await waitFor(() => {
      const request = listRequests().at(-1)!;
      expect(request.get('keyword')).toBe('볼트');
      expect(request.get('orderDtFrom')).toBe('2026-09-27');
    });
  });

  it('opens a detail panel with header and detail lines when 수주번호 is clicked', async () => {
    renderStatusPage();

    const panel = await openOrderDetailPanel();

    expect(await within(panel).findByText('홍길동')).toBeInTheDocument();
    expect(within(panel).getByRole('img', { name: '홍길동' })).toHaveAttribute(
      'src',
      'data:image/png;base64,cHJvZmlsZQ==',
    );
    expect(within(panel).getByText('작성자 · 등록 2026-10-27 13:38')).toBeInTheDocument();
    expect(within(panel).getByText('수주번호: SO-20261027-0001')).toBeInTheDocument();
    expect(within(panel).getByText('거래처 10')).toBeInTheDocument();
    expect(within(panel).getByText('본사 창고')).toBeInTheDocument();
    expect(within(panel).getByText('품목 20')).toBeInTheDocument();
    expect(within(panel).getByText('신규 접수')).toBeInTheDocument();

    fireEvent.click(within(panel).getByRole('button', { name: '상세 닫기' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: '수주 상세' })).not.toBeInTheDocument();
    });
  });

  it('groups the order information and makes the order summary and item table easier to scan', async () => {
    renderStatusPage();
    const panel = await openOrderDetailPanel();

    expect(within(panel).getByText('거래처 10')).toBeInTheDocument();
    expect(within(panel).getByText('총 합계')).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { name: '수주 정보' })).toBeInTheDocument();
    expect(within(panel).getByText('Q-1')).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { name: '납품 정보' })).toBeInTheDocument();
    expect(within(panel).getByText('본사 창고')).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { name: '수주 품목' })).toBeInTheDocument();
    expect(within(panel).getByRole('table', { name: '수주 품목 목록' })).toBeInTheDocument();
    expect(within(panel).getByText('품목 20')).toBeInTheDocument();
    expect(within(panel).getByText('M-20')).toBeInTheDocument();
  });

  it('shows an explicit empty state when an order has no detail lines', async () => {
    orderItem = createOrderItem({ details: [], deliveryPlace: '', remark: '' });
    renderStatusPage();
    const panel = await openOrderDetailPanel();

    expect(within(panel).getByText('0건')).toBeInTheDocument();
    expect(within(panel).getByText('등록된 수주 품목이 없습니다.')).toBeInTheDocument();
  });

  it('offers only 자세히보기 for orders written by someone else', async () => {
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');
    expect(
      within(panel).getByText('수주번호: SO-20261027-0001'),
    ).toBeInTheDocument();

    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));

    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
  });

  it('opens the print preview from the 더보기 menu 출력 item', async () => {
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');

    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '출력' }));

    const dialog = await screen.findByRole('dialog', { name: '출력 미리보기' });
    expect(dialog.textContent).toContain('SO-20261027-0001');
  });

  it('copies the order document link from the 더보기 menu 문서 공유하기 item', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.mocked(createShortLink).mockResolvedValue(`${window.location.origin}/s/${'A'.repeat(22)}`);
    Object.assign(navigator, { clipboard: { writeText } });
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');

    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '문서 공유하기' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/s/${'A'.repeat(22)}`,
    ));
    expect(createShortLink).toHaveBeenCalledWith('SALES_ORDER', 300);
  });

  it('offers 이력보기 in the 더보기 menu for any order, and opens the document change history', async () => {
    const historyPath = '/api/v1/system/history/change/documents/SALES_ORDER/300?page=1&size=20';
    const defaultGet = apiGetMock.getMockImplementation()!;
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve({
        resultList: [{
          changeHistoryId: 7, moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeNm: '수주', docId: 300,
          docNo: 'SO-20261027-0001', actionCd: 'UPDATE', changedBy: 'user02', changedByNm: '김변경',
          changedByLoginId: 'user02',
          changedAt: '2026-10-28T09:00:00', beforeSnapshot: { remark: '긴급' }, afterSnapshot: { remark: '일반' },
        }],
        resultCnt: 1,
      })
      : defaultGet(path));
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');

    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('수주번호: SO-20261027-0001')).toBeInTheDocument();
    expect(await within(dialog).findByText('김변경(user02)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '변경 이력' })).not.toBeInTheDocument());
    // 이력 대화상자만 닫히고 수주 상세 패널은 유지된다.
    expect(screen.getByRole('region', { name: '수주 상세' })).toBeInTheDocument();
  });

  it('shows the server error inside the 이력 dialog when the user lacks permission', async () => {
    const defaultGet = apiGetMock.getMockImplementation()!;
    apiGetMock.mockImplementation((path: string) => path.startsWith('/api/v1/system/history/change/')
      ? Promise.reject(new Error('접근 권한이 없습니다.'))
      : defaultGet(path));
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');

    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('접근 권한이 없습니다.');
    // 대화상자가 열려 있는 동안 뒤쪽 패널은 aria-hidden 이므로 숨김 요소까지 포함해 유지 여부를 확인한다.
    expect(screen.getByRole('region', { name: '수주 상세', hidden: true })).toBeInTheDocument();
  });

  it('opens the 수주등록 screen read-only from 자세히보기', async () => {
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');
    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '자세히보기' }));

    const dialog = await screen.findByRole('dialog', { name: '수주 상세보기' });
    await waitFor(() => {
      expect(within(dialog).getByRole('textbox', { name: '납품처' })).toHaveValue('D-90 · 납품처 90');
    });
    expect(within(dialog).getByRole('button', { name: '납품처 선택' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '신규' })).not.toBeInTheDocument();
    expect(
      within(within(dialog).getByTestId('common-dialog-actions'))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['닫기']);
  });

  it('lets the writer edit through the reused 수주등록 screen and refreshes the list', async () => {
    orderItem = createOrderItem({ writer: true });
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');
    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '수정' }));

    const dialog = await screen.findByRole('dialog', { name: '수주 수정' });
    const remark = within(dialog).getByLabelText('비고');
    await waitFor(() => {
      expect(remark).toHaveValue('긴급');
    });
    expect(within(dialog).queryByRole('button', { name: '신규' })).not.toBeInTheDocument();
    const region = within(dialog).getByRole('region', { name: '수주 입력 내용' });
    expect(within(region).queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    const footerActions = within(dialog).getByTestId('common-dialog-actions');
    expect(
      within(footerActions).getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['저장', '취소']);
    expect(
      within(within(dialog).getByTestId('common-dialog-footer-start')).getByRole('button', {
        name: '삭제',
      }),
    ).toBeInTheDocument();
    expect(within(footerActions).getByRole('button', { name: '저장' })).toBeDisabled();
    const listCallsBeforeSave = listRequests().length;
    let resolveRefetch: (value: unknown) => void = () => {};
    const defaultGet = apiGetMock.getMockImplementation()!;
    apiGetMock.mockImplementation((path: string) =>
      path.startsWith('/api/v1/sales/order-status')
        ? new Promise((resolve) => {
            resolveRefetch = resolve;
          })
        : defaultGet(path),
    );

    fireEvent.change(remark, { target: { value: '수정 비고' } });
    fireEvent.click(within(footerActions).getByRole('button', { name: '저장' }));

    await waitFor(() => {
      expect(apiPutMock).toHaveBeenCalledWith(
        '/api/v1/sales/orders/300',
        expect.objectContaining({ remark: '수정 비고', salesDestinationId: 90, billingCustomerId: 10 }),
      );
    });
    await waitFor(() => {
      expect(listRequests().length).toBeGreaterThan(listCallsBeforeSave);
    });
    // 수정 저장 후 목록 재조회는 조용한 로딩: 조회 버튼/그리드가 로딩 상태로 바뀌지 않는다.
    expect(screen.getByRole('button', { name: '조회', hidden: true })).toBeEnabled();
    resolveRefetch({ resultList: [statusRow], resultCnt: 1 });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: '수주 수정' })).not.toBeInTheDocument();
    });
    expect(await screen.findByRole('region', { name: '수주 상세' })).toBeInTheDocument();
  }, 15000);

  it('closes the edit dialog with the footer 취소 button without saving', async () => {
    orderItem = createOrderItem({ writer: true });
    renderStatusPage();
    const panel = await openOrderDetailPanel();
    await within(panel).findByText('홍길동');
    fireEvent.click(within(panel).getByRole('button', { name: '수주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '수정' }));

    const dialog = await screen.findByRole('dialog', { name: '수주 수정' });
    await waitFor(() => {
      expect(within(dialog).getByRole('textbox', { name: '납품처' })).toHaveValue('D-90 · 납품처 90');
    });
    fireEvent.click(
      within(within(dialog).getByTestId('common-dialog-actions')).getByRole('button', {
        name: '취소',
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: '수주 수정' })).not.toBeInTheDocument();
    });
    expect(apiPutMock).not.toHaveBeenCalled();
  });

  it('loads the last month of orders and shows header and detail columns in one grid', async () => {
    renderStatusPage();

    const grid = await screen.findByRole('grid', { name: '수주현황 목록' });
    expect(await within(grid).findByText('SO-20261027-0001')).toBeInTheDocument();
    expect(within(grid).getByText('수주번호')).toBeInTheDocument();
    expect(within(grid).getByText('거래처 10')).toBeInTheDocument();
    expect(within(grid).getByText('Q-1')).toBeInTheDocument();
    expect(createSalesOrderStatusColumns().map((column) => column.headerName)).toEqual([
      'No', '수주번호', '수주일자', '거래처코드', '거래처명', '견적번호', '수주상태', '납품장소', '배송방법',
      '행', '진행상태', '품목코드', '품목명', '단위', '주문수량', '단가', '공급가', '부가세', '합계',
      '납기일자', '출하수량', '비고',
    ]);
    expect(within(grid).queryByText('수주상태')).not.toBeInTheDocument();
    fireEvent.scroll(within(grid).getByTestId('f1-grid-body-scroll'), {
      target: { scrollLeft: 800 },
    });
    expect(await within(grid).findByText('진행상태')).toBeInTheDocument();
    expect(within(grid).getByText('대기 중')).toBeInTheDocument();

    const request = listRequests().at(-1)!;
    expect(request.get('orderDtFrom')).toBe('2026-09-27');
    expect(request.get('orderDtTo')).toBe(SYSTEM_TODAY);
  });

  it('searches with the quick keyword through the 조회 action', async () => {
    renderStatusPage();
    await screen.findByText('SO-20261027-0001');

    fireEvent.change(screen.getByRole('textbox', { name: '수주현황 빠른 검색' }), {
      target: { value: '볼트' },
    });

    fireEvent.click(screen.getByRole('button', { name: '조회' }));

    await waitFor(() => {
      expect(listRequests().at(-1)?.get('keyword')).toBe('볼트');
    });
  });

  it('highlights the whole selected status row instead of an individual cell', async () => {
    renderStatusPage();
    const cell = await screen.findByRole('gridcell', { name: 'SO-20261027-0001' });
    fireEvent.click(cell);
    expect(cell.closest('[role="row"]')).toHaveAttribute('aria-selected', 'true');
    expect(cell.closest('[role="row"]')?.querySelector('[data-row-selection-overlay]')).not.toBeNull();
    expect(getComputedStyle(cell).outline).toBe('none');
  });

  it('sends detail search conditions generated from grid columns', async () => {
    renderStatusPage();
    await screen.findByText('SO-20261027-0001');

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const detail = screen.getByRole('dialog', { name: '상세 검색' });
    expect(within(detail).getByRole('combobox', { name: '수주상태' })).toBeInTheDocument();
    expect(within(detail).getByRole('combobox', { name: '진행상태' })).toBeInTheDocument();
    fireEvent.change(within(detail).getByRole('textbox', { name: '거래처' }), {
      target: { value: '거래처 10' },
    });
    fireEvent.change(within(detail).getByRole('textbox', { name: '품목' }), {
      target: { value: 'M-20' },
    });
    fireEvent.mouseDown(within(detail).getByRole('combobox', { name: '진행상태' }));
    fireEvent.click(await screen.findByRole('option', { name: '대기 중' }));
    fireEvent.click(within(detail).getByRole('button', { name: '조회' }));

    await waitFor(() => {
      const request = listRequests().at(-1)!;
      expect(request.get('customerKeyword')).toBe('거래처 10');
      expect(request.get('materialKeyword')).toBe('M-20');
      expect(request.get('orderDtFrom')).toBe('2026-09-27');
      expect(request.get('lineStatus')).toBe('대기');
    });
  });

  it('displays common-code labels in the order detail panel', async () => {
    renderStatusPage();
    const detail = await openOrderDetailPanel();

    expect(await within(detail).findByText('신규 접수')).toBeInTheDocument();
    expect(within(detail).getByText('택배 배송')).toBeInTheDocument();
    expect(within(detail).getByText('대기 중')).toBeInTheDocument();
  });

  it('keeps applied detail filters when a keyword search follows unsubmitted edits', async () => {
    renderStatusPage();
    await screen.findByText('SO-20261027-0001');

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const detail = screen.getByRole('dialog', { name: '상세 검색' });
    expect(screen.getByLabelText('수주일자 시작일')).toBeRequired();
    expect(screen.getByLabelText('수주일자 종료일')).toBeRequired();
    fireEvent.mouseDown(within(detail).getByRole('combobox', { name: '수주상태' }));
    fireEvent.click(await screen.findByRole('option', { name: '신규 접수' }));
    fireEvent.click(within(detail).getByRole('button', { name: '조회' }));

    await waitFor(() => {
      expect(listRequests().at(-1)?.get('status')).toBe('수주등록');
    });

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const reopenedDetail = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.mouseDown(
      within(reopenedDetail).getByRole('combobox', { name: '수주상태' }),
    );
    fireEvent.click(await screen.findByRole('option', { name: '취소됨' }));
    fireEvent.click(screen.getByRole('button', { name: '상세 검색 닫기' }));

    fireEvent.change(screen.getByRole('textbox', { name: '수주현황 빠른 검색' }), {
      target: { value: '볼트' },
    });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));

    await waitFor(() => {
      const request = listRequests().at(-1)!;
      expect(request.get('keyword')).toBe('볼트');
      expect(request.get('status')).toBe('수주등록');
    });

    fireEvent.change(screen.getByRole('textbox', { name: '수주현황 빠른 검색' }), {
      target: { value: '너트' },
    });
    fireEvent.keyDown(
      screen.getByRole('textbox', { name: '수주현황 빠른 검색' }),
      { key: 'Enter', code: 'Enter' },
    );

    await waitFor(() => {
      const request = listRequests().at(-1)!;
      expect(request.get('keyword')).toBe('너트');
      expect(request.get('status')).toBe('수주등록');
    });
  }, 15000);

  it('hides the 조회 action without read permission', async () => {
    renderStatusPage({ read: false, create: false, update: false, delete: false, excel: false });

    await screen.findByRole('grid', { name: '수주현황 목록' });
    expect(screen.queryByRole('button', { name: '조회' })).not.toBeInTheDocument();
  });
});

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StockLedgerPanel } from '../src/pages/stock/status/components/StockLedgerPanel';
import { createStockStatusColumns, StockExpireCell } from '../src/pages/stock/status/data/stockStatusColumns';
import {
  fetchStockLedger,
  normalizeStockStatusRow,
  searchStockStatus,
  stockLedgerLink,
  toStockStatusFilters,
} from '../src/pages/stock/status/services/stockStatus.service';
import { StockStatusPage } from '../src/pages/stock/status/StockStatusPage';
import type { StockLedgerResult, StockLedgerRow, StockStatusRow } from '../src/pages/stock/status/types/stockStatus.types';
import { toPageSearchFields } from '../src/shared/components/page-search/searchFields';
import { GridDecimalModuleProvider } from '../src/shared/grid-decimal-policy/GridDecimalPolicy';
import { resetGridDecimalPolicyCache } from '../src/shared/services/gridDecimalPolicy.service';
import { apiGet } from '../src/shared/services/apiClient';
import { readLinkedId } from '../src/shared/utils/linkedId';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

vi.mock('../src/shared/services/warehouseQuery.service', () => ({
  fetchWarehouses: vi.fn(async () => [{ warehouseId: 1, warehouseName: '자재창고' }]),
}));

vi.mock('../src/shared/hooks/usePageSearchDefaults', () => ({
  usePageSearchDefaults: () => ({
    values: { expireDt: { from: '', to: '' } },
    loading: false,
    error: null,
    retry: vi.fn(),
    initialLoad: { loading: false, error: null, hasLoaded: true },
  }),
}));

const apiGetMock = vi.mocked(apiGet);

function rawRow(overrides: Record<string, unknown> = {}) {
  return {
    warehouseId: 1, warehouseName: '자재창고', locationCode: 'A-01', locationName: '선반 A-01',
    materialId: 101, materialCode: 'M-101', materialName: '품목 101', materialSpec: null, unit: 'KG',
    lotId: 7, lotNo: 'L-001', manufactureDt: '2026-10-01', expireDt: '2026-12-20', expireStatus: 'NEAR',
    stockQty: '120.500000', lotCount: 1, ...overrides,
  } as Parameters<typeof normalizeStockStatusRow>[0];
}

function ledgerRow(overrides: Partial<StockLedgerRow> = {}): StockLedgerRow {
  return {
    ledgerId: 1, postingDt: '2026-12-05', ioType: 'OPENING', ioTypeName: '기초재고', ioSign: 1, ioQty: 10,
    signedQty: 10, runningQty: 10, locationCode: 'A-01', lotNo: 'L-001', sourceType: 'STOCK_OPENING',
    sourceNo: 'SB-20261205-0001', reverseOf: null, linkType: 'OPENING', linkId: 55, remark: null, createdAt: null,
    ...overrides,
  };
}

describe('재고현황 서비스', () => {
  beforeEach(() => vi.clearAllMocks());

  it('조회 조건을 기본값(LOT별·임박 30일)과 함께 서버 필터로 바꾼다', () => {
    expect(toStockStatusFilters('  밀가루 ', {
      groupBy: 'LOT', warehouseId: '1', locationCode: ' A-01 ', lotNo: 'L-', includeZero: 'Y',
      expireDt: { from: '2026-12-01', to: '2026-12-31' }, nearDays: '10',
    })).toEqual({
      groupBy: 'LOT', warehouseId: '1', locationCode: 'A-01', materialKeyword: '밀가루', lotNo: 'L-',
      expireFrom: '2026-12-01', expireTo: '2026-12-31', includeZero: true, nearDays: 10,
    });
    expect(toStockStatusFilters('', {})).toEqual({ groupBy: 'LOT', nearDays: 30 });
  });

  it('합산 보기에서는 Location 조건을 보내지 않고, 잘못된 보기·기준일수는 기본값으로 돌린다', () => {
    expect(toStockStatusFilters('', { groupBy: 'ITEM', locationCode: 'A-01' })).toEqual({ groupBy: 'ITEM', nearDays: 30 });
    expect(toStockStatusFilters('', { groupBy: 'X', nearDays: '-3' })).toEqual({ groupBy: 'LOT', nearDays: 30 });
  });

  it('행을 숫자·위치 표시·소비기한 문구로 바꾼다', () => {
    const row = normalizeStockStatusRow(rawRow(), 'LOT');
    expect(row).toMatchObject({ stockQty: 120.5, locationLabel: 'A-01 선반 A-01', expireLabel: '임박', lotCount: 1 });
    const grouped = normalizeStockStatusRow(rawRow({ warehouseId: null, locationCode: null, lotId: null, lotCount: '3' }), 'ITEM');
    expect(grouped.locationLabel).toBe('');
    expect(grouped.lotCount).toBe(3);
    expect(new Set([row.rowKey, grouped.rowKey]).size).toBe(2);
    expect(normalizeStockStatusRow(rawRow({ expireStatus: 'EXPIRED' }), 'LOT').expireLabel).toBe('경과');
    expect(normalizeStockStatusRow(rawRow({ expireStatus: 'NORMAL' }), 'LOT').expireLabel).toBe('');
  });

  it('목록 조회는 필터를 쿼리로 보내고 총수량을 돌려준다', async () => {
    apiGetMock.mockResolvedValue({ item: { rows: [rawRow()], totalQty: '120.5' } });
    const result = await searchStockStatus({ groupBy: 'LOT', warehouseId: '1', includeZero: true, nearDays: 30 });
    const url = apiGetMock.mock.calls[0][0];
    expect(url).toContain('/api/v1/stock/status?');
    expect(url).toContain('groupBy=LOT');
    expect(url).toContain('warehouseId=1');
    expect(url).toContain('includeZero=true');
    expect(result.totalQty).toBe(120.5);
    expect(result.rows[0].stockQty).toBe(120.5);
  });

  it('수불 이력 조회는 LOT를 지정할 때만 Location·LOT를 보내고 품목 합산은 창고도 생략한다', async () => {
    apiGetMock.mockResolvedValue({ item: { rows: [], balanceQty: '0', truncated: false } });
    await fetchStockLedger({ warehouseId: 1, materialId: 101, lotId: 7, locationCode: '' });
    expect(apiGetMock.mock.calls[0][0]).toBe(
      '/api/v1/stock/status/ledger?materialId=101&warehouseId=1&lotId=7&locationCode=',
    );
    await fetchStockLedger({ materialId: 101 });
    expect(apiGetMock.mock.calls[1][0]).toBe('/api/v1/stock/status/ledger?materialId=101');
  });

  it('근거 문서 이동 주소를 종류별로 만든다', () => {
    expect(stockLedgerLink({ linkType: 'RECEIPT', linkId: 9 })).toEqual({
      path: '/materials/receipt/receipt-status', state: { receiptId: 9 },
    });
    expect(stockLedgerLink({ linkType: 'OUTBOUND_REQUEST', linkId: 3 })).toEqual({
      path: '/materials/outbound/outbound-request-status', state: { requestId: 3 },
    });
    expect(stockLedgerLink({ linkType: 'OPENING', linkId: 55 })).toEqual({
      path: '/stock/opening-status', state: { openingId: 55 },
    });
    expect(stockLedgerLink({ linkType: 'OUTBOUND_REQUEST', linkId: 3, linkOutboundId: 7 })).toEqual({
      path: '/materials/outbound/outbound-request-status', state: { requestId: 3, outboundId: 7 },
    });
    expect(stockLedgerLink({ linkType: 'RECEIPT', linkId: 9, linkOutboundId: 7 })?.state).toEqual({ receiptId: 9 });
    expect(stockLedgerLink({ linkType: null, linkId: null })).toBeNull();
  });

  it('이동해 온 화면은 state의 대상 ID가 양의 정수일 때만 읽는다', () => {
    expect(readLinkedId({ receiptId: 9 }, 'receiptId')).toBe(9);
    expect(readLinkedId({ receiptId: '9' }, 'receiptId')).toBeNull();
    expect(readLinkedId({ receiptId: 0 }, 'receiptId')).toBeNull();
    expect(readLinkedId({ receiptId: 1.5 }, 'receiptId')).toBeNull();
    expect(readLinkedId(null, 'receiptId')).toBeNull();
    expect(readLinkedId({}, 'receiptId')).toBeNull();
  });
});

describe('재고현황 컬럼', () => {
  const fields = (view: Parameters<typeof createStockStatusColumns>[0] = {}) =>
    toPageSearchFields(createStockStatusColumns(view)).map((field) => field.field);

  it('조회 조건: 보기·창고·Location·LOT·소비기한·임박 기준일수·재고 0 포함', () => {
    expect(fields({ view: 'LOT' })).toEqual(
      expect.arrayContaining(['groupBy', 'warehouseId', 'locationCode', 'lotNo', 'expireDt', 'nearDays', 'includeZero']),
    );
    const warehouse = toPageSearchFields(
      createStockStatusColumns({ warehouseOptions: [{ value: '1', label: '자재창고' }] }),
    ).find((field) => field.field === 'warehouseId');
    expect(warehouse?.options).toEqual([{ value: '1', label: '자재창고' }]);
  });

  it('보기 단위에 따라 그리드 컬럼이 바뀐다', () => {
    const visible = (view: 'LOT' | 'ITEM' | 'WAREHOUSE_ITEM') =>
      createStockStatusColumns({ view }).filter((column) => !column.hidden).map((column) => column.field);
    expect(visible('LOT')).toEqual(expect.arrayContaining(['warehouseName', 'locationLabel', 'lotNo', 'manufactureDt']));
    expect(visible('WAREHOUSE_ITEM')).toEqual(expect.arrayContaining(['warehouseName', 'lotCount']));
    expect(visible('WAREHOUSE_ITEM')).not.toContain('locationLabel');
    expect(visible('ITEM')).not.toContain('warehouseName');
    expect(visible('ITEM')).not.toContain('lotNo');
  });
});

describe('소비기한 칸', () => {
  const cell = (status: StockStatusRow['expireStatus'], label: string, expireDt: string | null = '2026-12-20') =>
    render(<StockExpireCell row={{ expireDt, expireStatus: status, expireLabel: label }} />);

  it('경과는 빨강, 임박은 주황으로 문구와 함께 표시하고 없으면 -', () => {
    const { container, unmount } = cell('EXPIRED', '경과');
    expect(screen.getByText('2026-12-20 (경과)')).toBeInTheDocument();
    expect(container.querySelector('[data-expire-status="EXPIRED"]')).not.toBeNull();
    unmount();
    cell('NEAR', '임박');
    expect(screen.getByText('2026-12-20 (임박)')).toBeInTheDocument();
  });

  it('정상은 문구 없이 날짜만, 소비기한이 없으면 -', () => {
    const { unmount } = cell('NORMAL', '');
    expect(screen.getByText('2026-12-20')).toBeInTheDocument();
    unmount();
    cell('NONE', '', null);
    expect(screen.getByText('-')).toBeInTheDocument();
  });
});

describe('수불 이력 창', () => {
  const baseRow = normalizeStockStatusRow(rawRow({ stockQty: '7' }), 'LOT');
  const result = (rows: StockLedgerRow[], balanceQty: number, truncated = false): StockLedgerResult => ({ rows, balanceQty, truncated });

  function renderPanel(ledger: StockLedgerResult | null, extra: Partial<Parameters<typeof StockLedgerPanel>[0]> = {}) {
    const onNavigate = vi.fn();
    render(
      <StockLedgerPanel row={baseRow} view="LOT" result={ledger} loading={false} error="" onClose={vi.fn()}
        onNavigate={onNavigate} {...extra} />,
    );
    return onNavigate;
  }

  it('이력을 최신순으로 보여 주고 증감 부호·누적·취소 표시를 붙인다', () => {
    renderPanel(result([
      ledgerRow({ ledgerId: 1 }),
      ledgerRow({ ledgerId: 2, postingDt: '2026-12-06', ioType: 'PURCHASE_OUTBOUND', ioTypeName: '구매출고', ioSign: -1, ioQty: 3, signedQty: -3, runningQty: 7, sourceNo: 'MO-1', linkType: 'OUTBOUND_REQUEST', linkId: 3 }),
      ledgerRow({ ledgerId: 3, postingDt: '2026-12-07', ioTypeName: '구매출고', ioSign: 1, ioQty: 3, signedQty: 3, runningQty: 10, reverseOf: 2, sourceNo: 'MO-1', linkType: null, linkId: null }),
    ], 10));
    const table = screen.getByLabelText('수불 이력 목록');
    const bodyRows = within(table).getAllByRole('row').slice(1);
    expect(bodyRows[0]).toHaveTextContent('2026-12-07');
    expect(bodyRows[0]).toHaveTextContent('취소');
    expect(bodyRows[1]).toHaveTextContent('-3');
    expect(bodyRows[2]).toHaveTextContent('+10');
  });

  it('누적 수량의 재고 소수점 여섯 자리를 보존한다', async () => {
    apiGetMock.mockResolvedValueOnce({ item: { STOCK: {
      number: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
      decimal: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
      currency: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' },
    } } });
    resetGridDecimalPolicyCache();
    render(
      <GridDecimalModuleProvider moduleCode="stock">
        <StockLedgerPanel row={baseRow} view="LOT"
          result={result([ledgerRow({ runningQty: 0.000001 })], 0.000001)}
          loading={false} error="" onClose={vi.fn()} onNavigate={vi.fn()} />
      </GridDecimalModuleProvider>,
    );
    const table = screen.getByLabelText('수불 이력 목록');
    expect(await within(table).findByText('0.000001')).toBeInTheDocument();
  });

  it('유형·근거 번호 셀과 모든 열 제목을 가운데 정렬한다', () => {
    renderPanel(result([ledgerRow()], 7));
    const table = screen.getByLabelText('수불 이력 목록');
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.every((header) => getComputedStyle(header).textAlign === 'center')).toBe(true);
    expect(within(table).getByText('기초재고').closest('[role="gridcell"]'))
      .toHaveStyle({ justifyContent: 'center' });
    expect(within(table).getByText('SB-20261205-0001').closest('[role="gridcell"]'))
      .toHaveStyle({ justifyContent: 'center' });
  });

  it('수불 이력 그리드가 모달의 남은 높이를 채운다', () => {
    renderPanel(result([ledgerRow()], 7));
    const grid = screen.getByRole('grid', { name: '수불 이력 목록' });
    expect(grid).toHaveStyle({ height: '100%' });
    expect(grid.parentElement).toHaveStyle({ flexGrow: '1' });
  });

  it('근거 번호 링크로 현황 화면 주소를 연다. 이동 키가 없으면 텍스트만 보인다', () => {
    const onNavigate = renderPanel(result([
      ledgerRow(),
      ledgerRow({ ledgerId: 2, sourceNo: 'MO-1', linkType: null, linkId: null }),
    ], 20));
    fireEvent.click(screen.getByRole('button', { name: 'SB-20261205-0001 문서 보기' }));
    expect(onNavigate).toHaveBeenCalledWith({ path: '/stock/opening-status', state: { openingId: 55 } });
    expect(screen.getByText('MO-1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'MO-1 문서 보기' })).not.toBeInTheDocument();
  });

  it('이력 합계가 현재고와 다르면 경고하고 같으면 경고하지 않는다', () => {
    renderPanel(result([ledgerRow()], 10));
    expect(screen.getByText(/재고수량\(7\)와 다릅니다/)).toBeInTheDocument();
  });

  it('이력 합계가 현재고와 같으면 경고가 없다', () => {
    renderPanel(result([ledgerRow({ signedQty: 7, ioQty: 7, runningQty: 7 })], 7));
    expect(screen.queryByText(/다릅니다/)).not.toBeInTheDocument();
  });

  it('1000건을 넘으면 절단 안내를 보이고, 이력이 없으면 안내 문구를 보인다', () => {
    renderPanel(result([], 0, true));
    expect(screen.getByText(/최신 1000건만/)).toBeInTheDocument();
    expect(screen.getByText('수불 이력이 없습니다.')).toBeInTheDocument();
  });

  it('조회 실패는 오류로 표시한다', () => {
    renderPanel(null, { error: '수불 이력을 불러오지 못했습니다.' });
    expect(screen.getByText('수불 이력을 불러오지 못했습니다.')).toBeInTheDocument();
  });
});

function LedgerLocation() {
  const location = useLocation();
  return <div data-testid="moved">{`${location.pathname} ${JSON.stringify(location.state)}`}</div>;
}

describe('재고현황 화면', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    apiGetMock.mockImplementation(async (url: string) => {
      if (url.includes('/stock/status/ledger')) {
        return { item: { rows: [ledgerRow({ signedQty: 120.5, ioQty: 120.5, runningQty: 120.5 })], balanceQty: '120.5', truncated: false } };
      }
      return { item: { rows: [rawRow()], totalQty: '120.5' } };
    });
  });

  function renderPage() {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <StockStatusPage
              selectedModule={{ id: 'stock', name: '재고관리', icon: null, tree: [], menus: [] }}
              currentMenuName="재고현황"
              breadcrumbItems={['구매자재', '재고관리', '재고현황']}
              content={{ title: '재고현황', description: '', cards: [], items: [] }}
              selectedMenuPermissions={{ read: true, excel: true }}
            />
          ),
        },
        { path: '/stock/opening-status', element: <LedgerLocation /> },
        { path: '/away', element: <div>다른 화면</div> },
      ],
      { initialEntries: ['/'] },
    );
    return { ...render(<RouterProvider router={router} />), router };
  }

  it('LOT별 현재고를 조회해 소비기한 문구와 총수량을 보여 준다', async () => {
    renderPage();
    const grid = await screen.findByRole('grid', { name: '재고현황 목록' });
    await within(grid).findByText('품목 101');
    expect(grid).toHaveTextContent('A-01 선반 A-01');
    expect(grid).toHaveTextContent('2026-12-20 (임박)');
    expect(screen.getByLabelText("수량 합계")).toHaveTextContent("재고 120.5");
    expect(apiGetMock.mock.calls[0][0]).toContain('groupBy=LOT');
    expect(apiGetMock.mock.calls[0][0]).not.toContain('includeZero');
  });

  it('닫은 조회 결과 메시지의 여백을 복원하고 다시 조회하면 메시지를 다시 표시한다', async () => {
    renderPage();
    const message = await screen.findByRole('status');
    const content = screen.getByRole('grid', { name: '재고현황 목록' }).parentElement?.parentElement;

    fireEvent.click(within(message).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(content).toHaveStyle({ paddingTop: '16px' });

    fireEvent.keyDown(screen.getByLabelText('재고현황 빠른 검색'), { key: 'Enter', code: 'Enter' });
    expect(await screen.findByRole('status')).toHaveTextContent('조회 결과 총 1건입니다.');
    expect(content).toHaveStyle({ paddingTop: '0px' });
  });

  it('품목코드를 누르면 수불 이력 패널이 열리고 근거 번호로 기초재고현황에 이동한다', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'M-101 수불 이력 보기' }));
    const table = await screen.findByLabelText('수불 이력 목록');
    expect(table).toHaveTextContent('기초재고');
    const ledgerUrl = apiGetMock.mock.calls.map(([url]) => url as string).find((url) => url.includes('/ledger'));
    expect(ledgerUrl).toContain('materialId=101');
    expect(ledgerUrl).toContain('warehouseId=1');
    expect(ledgerUrl).toContain('lotId=7');
    expect(screen.queryByText(/다릅니다/)).not.toBeInTheDocument();
    fireEvent.click(within(table).getByRole('button', { name: 'SB-20261205-0001 문서 보기' }));
    await waitFor(() =>
      expect(screen.getByTestId('moved')).toHaveTextContent('/stock/opening-status {"openingId":55}'),
    );
  });

  it('뒤로 돌아오면 열어 둔 수불 이력을 다시 보여 준다', async () => {
    const { router } = renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'M-101 수불 이력 보기' }));
    await screen.findByLabelText('수불 이력 목록');
    await act(async () => { await router.navigate('/away'); });
    await act(async () => { await router.navigate(-1); });
    expect(await screen.findByLabelText('수불 이력 목록')).toHaveTextContent('기초재고');
  });

  it('첫 조회가 실패하면 다시 불러오기 안내를 보이고, 다시 시도하면 목록을 보인다', async () => {
    apiGetMock.mockRejectedValueOnce(new Error('조회 실패: 서버 오류'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '재고현황 다시 불러오기' }));
    const grid = await screen.findByRole('grid', { name: '재고현황 목록' });
    await within(grid).findByText('품목 101');
  });
});

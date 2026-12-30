import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import { PurchaseArrivalCreatePage } from '../src/pages/materials/arrival/create/PurchaseArrivalCreatePage';
import {
  createPurchaseArrivalColumns,
  type PurchaseArrivalRow,
} from '../src/pages/materials/arrival/create/data/purchaseArrivalColumns';
import {
  buildArrivalPayload,
  candidateToRow,
  cancelPurchaseArrival,
  countRowsOverRemaining,
  createPurchaseArrival,
  detailToRow,
  distinctCandidateCurrencies,
  getPurchaseArrival,
  searchArrivalCandidates,
  updatePurchaseArrival,
  validateArrivalInput,
} from '../src/pages/materials/arrival/create/services/purchaseArrival.service';
import type {
  PurchaseArrivalCandidate,
  PurchaseArrivalDetailItem,
  PurchaseArrivalItem,
} from '../src/pages/materials/arrival/create/types/purchaseArrival.types';
import { getSystemDate } from '../src/shared/services/systemDateService';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

// 작성 기준일은 서버 날짜(GET /api/v1/common/system-date)로 채운다. 기본은 2026-11-17이고 테스트가 값을 바꾼다.
vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-11-17'),
}));

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() };
});

vi.mock('../src/shared/services/warehouseQuery.service', () => ({
  fetchWarehouses: vi.fn(async () => [{ warehouseId: 1, warehouseName: '자재창고' }]),
}));

vi.mock('../src/pages/co/master/common-code/services/commonCodeManagement.service', () => ({
  fetchCommonCodeGroups: vi.fn(async () => [{ id: 9, groupCode: 'PURCHASE_TAX_TYPE' }]),
  fetchCommonCodeItems: vi.fn(async () => [
    { itemCode: 'TAXABLE', itemNm: '과세', useAt: 'Y', sortOrder: 10 },
    { itemCode: 'ZERO_RATED', itemNm: '영세', useAt: 'Y', sortOrder: 20 },
    { itemCode: 'EXEMPT', itemNm: '면세', useAt: 'Y', sortOrder: 30 },
  ]),
}));

const apiGetMock = vi.mocked(apiGet);
const apiPostMock = vi.mocked(apiPost);
const apiPutMock = vi.mocked(apiPut);

function candidate(detailId: number, supplierId: number, overrides: Partial<PurchaseArrivalCandidate> = {}): PurchaseArrivalCandidate {
  return {
    purchaseOrderDetailId: detailId,
    orderNo: `PO-20261113-000${detailId % 10}`,
    orderDt: '2026-11-13',
    taxType: 'TAXABLE',
    vatIncludedAt: 'N',
    supplierId,
    supplierCode: `S${supplierId}`,
    supplierName: `구매처${supplierId}`,
    materialId: 100 + detailId,
    materialCode: `M${detailId}`,
    materialName: `품목 ${detailId}`,
    materialSpec: null,
    unit: 'KG',
    materialTypeCode: 'RAW',
    inspectAt: 'N',
    orderQty: 10,
    arrivedQty: 0,
    remainQty: 10,
    deliveryDt: '2026-11-20',
    warehouseId: 1,
    warehouseName: '자재창고',
    unitPrice: 1000,
    currencyCode: 'KRW',
    orderTypeName: '원자재',
    useTypeName: '생산',
    remark: null,
    ...overrides,
  };
}

function arrivalItem(details: PurchaseArrivalDetailItem[] = []): PurchaseArrivalItem {
  return {
    purchaseArrivalId: 1, arrivalNo: 'MP-20261116-0001', arrivalDt: '2026-11-16', supplierId: 4, supplierCode: 'S4',
    supplierName: '구매처4', currencyCode: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'N', supplyAmt: 5000, vatAmt: 500,
    totalAmt: 5500, useAt: 'Y', details,
  };
}

describe('material arrival rows and payload', () => {
  it('defaults a row to the remaining quantity and the order price with the order vat rules', () => {
    const row = candidateToRow(candidate(51, 4, { remainQty: 7 }), 'TAXABLE', false);
    expect(row).toMatchObject({
      purchaseOrderDetailId: 51, arrivalQty: 7, remainQty: 7, unitPrice: 1000, warehouseId: '1',
      inspectAt: false, lotNo: '', manufactureDt: '', expireDt: '',
      supplyAmt: 7000, vatAmt: 700, totalAmt: 7700,
    });
    const included = candidateToRow(candidate(51, 4, { unitPrice: 1100, remainQty: 1 }), 'TAXABLE', true);
    expect(included).toMatchObject({ supplyAmt: 1000, vatAmt: 100, totalAmt: 1100 });
    const exempt = candidateToRow(candidate(51, 4, { remainQty: 2 }), 'EXEMPT', false);
    expect(exempt).toMatchObject({ vatAmt: 0, totalAmt: 2000 });
  });

  it('keeps a missing order price empty so the user must enter one', () => {
    expect(candidateToRow(candidate(51, 4, { unitPrice: null }), 'TAXABLE', false).unitPrice).toBeNull();
  });

  it('validates required header and row values and allows a zero price', () => {
    const rows = [candidateToRow(candidate(51, 4), 'TAXABLE', false)];
    const input = { arrivalDt: '2026-11-16', supplierId: 4, taxType: 'TAXABLE' };
    expect(validateArrivalInput(input, rows)).toEqual([]);
    expect(validateArrivalInput(input, [{ ...rows[0], unitPrice: 0 }])).toEqual([]);
    expect(validateArrivalInput(input, [{ ...rows[0], unitPrice: null }])).toContain('가입고단가를 입력해 주세요.');
    // 잔량 초과는 오류가 아니라 저장 전 확인창 대상이다.
    expect(validateArrivalInput(input, [{ ...rows[0], arrivalQty: 10.01 }])).toEqual([]);
    expect(validateArrivalInput(input, [{ ...rows[0], arrivalQty: 0 }])).toContain('가입고수량은 0보다 커야 합니다.');
    expect(validateArrivalInput(input, [{ ...rows[0], warehouseId: '' }])).toContain('입고창고를 선택해 주세요.');
    expect(validateArrivalInput(input, [{ ...rows[0], manufactureDt: '2026-11-10', expireDt: '2026-11-01' }]))
      .toContain('소비기한은 제조일 이후여야 합니다.');
    expect(validateArrivalInput({ ...input, arrivalDt: '', supplierId: null }, []))
      .toEqual(expect.arrayContaining(['가입고일을 입력해 주세요.', '구매처를 확인해 주세요.', '가입고할 발주 품목을 불러와 주세요.']));
  });

  it('counts only the rows whose quantity is over the order remaining', () => {
    const base = candidateToRow(candidate(51, 4, { remainQty: 7 }), 'TAXABLE', false);
    expect(countRowsOverRemaining([base, { ...base, arrivalQty: 7.01 }, { ...base, arrivalQty: 3 }])).toBe(1);
    expect(countRowsOverRemaining([])).toBe(0);
  });

  it('builds the save payload with vat, empty dates as null and the row ids', () => {
    const row = { ...candidateToRow(candidate(51, 4), 'TAXABLE', false), remark: ' 메모 ', manufactureDt: '2026-11-01' };
    expect(buildArrivalPayload({
      arrivalDt: '2026-11-16', supplierId: 4, taxType: 'TAXABLE', vatIncluded: false, remark: ' 비고 ',
    }, [row])).toEqual({
      arrivalDt: '2026-11-16', supplierId: 4, taxType: 'TAXABLE', vatIncludedAt: 'N', remark: '비고',
      details: [{
        purchaseArrivalDetailId: null, purchaseOrderDetailId: 51, arrivalQty: 10, unitPrice: 1000,
        warehouseId: 1, locationCode: '', vatAmt: 1000, manufactureDt: '2026-11-01', expireDt: null, remark: '메모',
      }],
    });
    expect(buildArrivalPayload({
      arrivalDt: '2026-11-16', supplierId: 4, taxType: 'EXEMPT', vatIncluded: true, remark: '',
    }, [row]).vatIncludedAt).toBe('N');
  });

  it('detects mixed currencies and calls the arrival endpoints', async () => {
    expect(distinctCandidateCurrencies([candidate(51, 4), candidate(52, 4, { currencyCode: 'USD' })])).toEqual(['KRW', 'USD']);
    apiGetMock.mockResolvedValue({ resultList: [candidate(51, 4)] });
    await searchArrivalCandidates({ fromDt: '2026-11-01', toDt: '2026-11-30', keyword: ' 한일 ' });
    expect(apiGetMock).toHaveBeenLastCalledWith(
      '/api/v1/materials/purchase-arrivals/candidates?fromDt=2026-11-01&toDt=2026-11-30&keyword=%ED%95%9C%EC%9D%BC',
    );
    const payload = { arrivalDt: '2026-11-16' } as never;
    apiPostMock.mockResolvedValue({ item: { purchaseArrivalId: 1, arrivalNo: 'MP-20261116-0001' } });
    await createPurchaseArrival(payload);
    expect(apiPostMock).toHaveBeenLastCalledWith('/api/v1/materials/purchase-arrivals', payload);
    apiGetMock.mockResolvedValue({ item: { purchaseArrivalId: 1 } });
    await getPurchaseArrival(1);
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/purchase-arrivals/1');
    apiPutMock.mockResolvedValue({ item: { purchaseArrivalId: 1 } });
    await updatePurchaseArrival(1, payload);
    expect(apiPutMock).toHaveBeenLastCalledWith('/api/v1/materials/purchase-arrivals/1', payload);
    apiPostMock.mockResolvedValue({ item: { purchaseArrivalId: 1 } });
    await cancelPurchaseArrival(1);
    expect(apiPostMock).toHaveBeenLastCalledWith('/api/v1/materials/purchase-arrivals/1/cancel', {});
    apiPostMock.mockResolvedValue({ item: null });
    await expect(createPurchaseArrival(payload)).rejects.toThrow('가입고 등록 응답에 가입고 정보가 없습니다.');
  });
});

describe('PurchaseArrivalCreatePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiGetMock.mockImplementation(async (path: string) => {
      if (path.startsWith('/api/v1/materials/purchase-arrivals/candidates')) {
        return { resultList: [candidate(51, 4), candidate(52, 4), candidate(61, 5), candidate(71, 4, { unitPrice: null })] };
      }
      return { resultList: [] };
    });
    apiPostMock.mockResolvedValue({ item: arrivalItem() });
  });

  async function openPicker() {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '발주 불러오기' }));
    const dialog = await screen.findByRole('dialog', { name: '발주 품목 선택' });
    const grid = within(dialog).getByRole('grid', { name: '가입고 대상 발주 품목 목록' });
    await within(grid).findByText('품목 51');
    return { dialog, grid };
  }

  it('locks the supplier of the first checked row and drops other suppliers from the selection', async () => {
    const { dialog, grid } = await openPicker();
    fireEvent.click(within(grid).getByLabelText('51 행 선택'));
    expect(await within(dialog).findByText('구매처: 구매처4')).toBeInTheDocument();
    fireEvent.click(within(grid).getByLabelText('61 행 선택'));
    expect(await within(dialog).findByText(/구매처 1곳만 담을 수 있습니다/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByLabelText('구매처 선택 초기화'));
    await waitFor(() => expect(within(dialog).getByText(/첫 번째로 체크한 품목의 구매처로 고정/)).toBeInTheDocument());
  });

  it('loads rows of one supplier, shows totals with vat and saves the arrival', async () => {
    const { dialog, grid } = await openPicker();
    fireEvent.click(within(grid).getByLabelText('51 행 선택'));
    fireEvent.click(within(grid).getByLabelText('52 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (2)' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '발주 품목 선택' })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByLabelText('공급가액')).toHaveValue('20,000'));
    expect(screen.getByLabelText('부가세액')).toHaveValue('2,000');
    expect(screen.getByLabelText('합계액')).toHaveValue('22,000');
    expect(screen.getByLabelText('구매처')).toHaveValue('구매처4 (S4)');

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPostMock).toHaveBeenCalledTimes(1));
    const [path, payload] = apiPostMock.mock.calls[0];
    expect(path).toBe('/api/v1/materials/purchase-arrivals');
    expect(payload).toMatchObject({
      supplierId: 4, taxType: 'TAXABLE', vatIncludedAt: 'N',
      details: [
        { purchaseOrderDetailId: 51, arrivalQty: 10, unitPrice: 1000, warehouseId: 1 },
        { purchaseOrderDetailId: 52, arrivalQty: 10, unitPrice: 1000, warehouseId: 1 },
      ],
    });
    expect(await screen.findByText(/가입고번호: MP-20261116-0001/)).toBeInTheDocument();
  });

  it('tells the user which receipt was registered automatically for the no-inspection rows', async () => {
    apiPostMock.mockResolvedValue({
      item: {
        ...arrivalItem(), arrivalNo: 'MP-20261117-0001', autoReceiptNo: 'MI-20261117-0001', autoReceiptCount: 1,
      },
    });
    const { dialog, grid } = await openPicker();
    fireEvent.click(within(grid).getByLabelText('51 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '발주 품목 선택' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText(
      /가입고번호: MP-20261117-0001 무검사 품목 1건은 입고 MI-20261117-0001에 자동 등록되었습니다/,
    )).toBeInTheDocument();
  });

  it('blocks saving when a row has no unit price', async () => {
    const { dialog, grid } = await openPicker();
    fireEvent.click(within(grid).getByLabelText('71 행 선택'));
    fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '발주 품목 선택' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('가입고단가를 입력해 주세요.')).toBeInTheDocument();
    expect(apiPostMock).not.toHaveBeenCalled();
  });

  it('exempt tax type disables the vat-included switch', async () => {
    renderPage();
    const taxSelect = await screen.findByRole('combobox', { name: /부가세구분/ });
    fireEvent.mouseDown(taxSelect);
    fireEvent.click(await screen.findByRole('option', { name: '면세' }));
    await waitFor(() => expect(screen.getByLabelText('부가세 포함')).toBeDisabled());
  });

  it('shows no save or load button without update permission', async () => {
    renderPage({ read: true });
    await screen.findByText('가입고 기본정보');
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '발주 불러오기' })).not.toBeInTheDocument();
  });
});

function renderPage(permissions: { read: boolean; update?: boolean } = { read: true, update: true }) {
  const router = createMemoryRouter([{
    path: '/',
    element: (
      <PurchaseArrivalCreatePage
        selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
        currentMenuName="가입고등록"
        breadcrumbItems={['구매자재', '입고관리', '가입고등록']}
        content={{ title: '가입고등록', description: '', cards: [], items: [] }}
        selectedMenuPermissions={permissions}
      />
    ),
  }], { initialEntries: ['/'] });
  return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
}

describe('가입고등록 server date default', () => {
  it('fills the 가입고일 from the server date, not the browser clock', async () => {
    vi.mocked(getSystemDate).mockResolvedValueOnce('2031-05-06');
    renderPage();
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^가입고일/ })).toHaveValue('2031-05-06'));
  });

  it('leaves the 가입고일 empty and shows the error when the server date cannot be loaded', async () => {
    vi.mocked(getSystemDate).mockRejectedValueOnce(new Error('연결 실패'));
    renderPage();
    expect(await screen.findByText(/서버 기준일을 불러오지 못했습니다\. 연결 실패/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^가입고일/ })).toHaveValue('');
  });
});

// 보관위치(Location) 연동: docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md (가입고 확장)
describe('가입고 Location(보관위치)', () => {
  const DEFAULTS = [{ warehouseId: 1, materialId: 151, locationCode: 'A-01', locationName: 'A구역 1열' }];
  const PICKER_ROWS = [
    { locationCode: 'A-01', locationName: 'A구역 1열', assignedAt: 'Y', defaultAt: 'Y' },
    { locationCode: 'B-02', locationName: 'B구역 2열', assignedAt: 'N', defaultAt: 'N' },
  ];
  const DEFAULTS_PATH = '/api/v1/co/master/locations/defaults';
  const PICKER_PATH = '/api/v1/co/master/locations/picker';
  const WAREHOUSE_OPTIONS = [{ value: '1', label: '자재창고' }, { value: '2', label: '제품창고' }];

  function detail(id: number, overrides: Partial<PurchaseArrivalDetailItem> = {}): PurchaseArrivalDetailItem {
    return {
      purchaseArrivalDetailId: id, lineNo: id, purchaseOrderDetailId: 50 + id, orderNo: 'PO-20261113-0001',
      materialId: 150 + id, materialCode: `M${50 + id}`, materialName: `품목 ${50 + id}`, materialSpec: null, unit: 'KG',
      orderQty: 10, remainQty: 10, orderUnitPrice: 1000, orderWarehouseId: 1, arrivalQty: 5, unitPrice: 1000,
      supplyAmt: 5000, vatAmt: 500, totalAmt: 5500, warehouseId: 1, warehouseName: '자재창고', manufactureDt: null,
      expireDt: null, lotNo: null, inspectAt: 'Y', remark: null, receiptNo: null, inspectionNo: null,
      locationCode: 'A-01', locationName: 'A구역 1열', ...overrides,
    };
  }

  const row = (overrides: Partial<PurchaseArrivalRow> = {}): PurchaseArrivalRow => ({
    ...candidateToRow(candidate(51, 4), 'TAXABLE', false, undefined, DEFAULTS), ...overrides,
  });

  function columnsOf(options: Partial<Parameters<typeof createPurchaseArrivalColumns>[0]> = {}) {
    return createPurchaseArrivalColumns({
      editable: true, taxType: 'TAXABLE', vatIncluded: false, warehouseOptions: WAREHOUSE_OPTIONS, ...options,
    });
  }

  describe('rows, payload and columns', () => {
    it('fills the default of the row warehouse and material for order rows, otherwise 미지정', () => {
      expect(row()).toMatchObject({ materialId: 151, warehouseId: '1', locationCode: 'A-01', locationName: 'A구역 1열' });
      expect(candidateToRow(candidate(52, 4), 'TAXABLE', false, undefined, DEFAULTS))
        .toMatchObject({ locationCode: '', locationName: '미지정' });
      expect(candidateToRow(candidate(51, 4), 'TAXABLE', false)).toMatchObject({ locationCode: '', locationName: '미지정' });
    });

    it('maps the saved location of a detail and shows 미지정 for an empty code', () => {
      expect(detailToRow(detail(1))).toMatchObject({ locationCode: 'A-01', locationName: 'A구역 1열' });
      expect(detailToRow(detail(1, { locationCode: '', locationName: '미지정' }))).toMatchObject({ locationCode: '', locationName: '미지정' });
      expect(detailToRow(detail(1, { locationCode: undefined, locationName: undefined }))).toMatchObject({ locationCode: '', locationName: '미지정' });
    });

    it('sends the row location in create and update payloads, or an empty code when WMS is not used', () => {
      const input = { arrivalDt: '2026-11-16', supplierId: 4, taxType: 'TAXABLE' as const, vatIncluded: false, remark: '' };
      const created = row({ locationCode: 'B-02', locationName: 'B구역 2열' });
      const saved = detailToRow(detail(1));
      const payload = buildArrivalPayload({ ...input, wmsEnabled: true }, [created, saved]);
      expect(payload.details.map((line) => [line.purchaseArrivalDetailId, line.locationCode])).toEqual([[null, 'B-02'], [1, 'A-01']]);
      expect(buildArrivalPayload({ ...input, wmsEnabled: false }, [created, saved]).details.map((line) => line.locationCode))
        .toEqual(['', '']);
      expect(buildArrivalPayload(input, [created]).details[0].locationCode).toBe('B-02');
    });

    it('puts the Location column right after the warehouse column only with WMS', () => {
      expect(columnsOf().some((column) => column.field === 'locationCode')).toBe(false);
      const fields = columnsOf({ wmsEnabled: true }).map((column) => column.field);
      expect(fields.indexOf('locationCode')).toBe(fields.indexOf('warehouseId') + 1);
    });

    it('shows "코드 이름", the name only for locked rows, and opens the picker only on editable rows', () => {
      const onOpen = vi.fn();
      const location = columnsOf({ wmsEnabled: true, locationDefaults: DEFAULTS, onOpenLocationPicker: onOpen })
        .find((column) => column.field === 'locationCode')!;
      const locked = row({ receiptNo: 'MI-20261117-0001' });
      const inspected = row({ inspectionNo: 'QI-20261117-0001' });
      expect(location.getValue?.(row())).toBe('A-01 A구역 1열');
      expect(location.getValue?.(locked)).toBe('A구역 1열');
      expect(location.getValue?.(row({ locationCode: '', locationName: '미지정' }))).toBe('미지정');
      const editable = location.editable as (target: PurchaseArrivalRow) => boolean;
      expect(editable(row())).toBe(true);
      expect(editable(locked)).toBe(false);
      expect(editable(inspected)).toBe(false);
      const apply = vi.fn();
      location.onOpenCodePicker?.(locked, apply);
      expect(onOpen).not.toHaveBeenCalled();
      location.onOpenCodePicker?.(row(), apply);
      expect(onOpen).toHaveBeenCalledWith(row(), apply);
      expect(() => location.onValueChange?.(row(), 'B-02')).toThrow('Location은 위치 선택 도움창에서 선택해 주세요.');
      const viewLocation = columnsOf({ wmsEnabled: true, locationNameOnly: true }).find((column) => column.field === 'locationCode')!;
      expect(viewLocation.getValue?.(row())).toBe('A구역 1열');
    });

    it('fills the default again when the row warehouse changes', () => {
      const warehouse = columnsOf({ wmsEnabled: true, locationDefaults: DEFAULTS }).find((column) => column.field === 'warehouseId')!;
      expect(warehouse.onValueChange?.(row(), '2')).toEqual({ warehouseId: '2', locationCode: '', locationName: '미지정' });
      expect(warehouse.onValueChange?.(row({ warehouseId: '2', locationCode: '' }), '1'))
        .toEqual({ warehouseId: '1', locationCode: 'A-01', locationName: 'A구역 1열' });
      expect(warehouse.onValueChange?.(row({ locationCode: 'B-02' }), '1')).toEqual({ warehouseId: '1' });
    });
  });

  describe('가입고등록 화면', () => {
    let current: PurchaseArrivalItem;

    // F1Grid 는 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 오른쪽 Location 칸까지 그리게 한다.
    const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
    beforeAll(() => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
    });
    afterAll(() => {
      if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    });

    function mockApi(wmsEnabled: boolean) {
      apiGetMock.mockImplementation(async (path: string) => {
        if (path.startsWith('/api/v1/materials/purchase-arrivals/candidates')) return { resultList: [candidate(51, 4), candidate(52, 4)] };
        if (path.startsWith(DEFAULTS_PATH)) return { wmsEnabled, defaults: wmsEnabled ? DEFAULTS : [] };
        if (path.startsWith(PICKER_PATH)) return { resultList: PICKER_ROWS };
        if (path === '/api/v1/materials/purchase-arrivals/1') return { item: current };
        return { resultList: [] };
      });
    }

    beforeEach(() => {
      vi.clearAllMocks();
      current = arrivalItem([detail(1), detail(2, { receiptNo: 'MI-20261117-0001', locationCode: 'B-02', locationName: 'B구역 2열' })]);
      apiPostMock.mockResolvedValue({ item: arrivalItem([detail(1)]) });
      apiPutMock.mockImplementation(async () => ({ item: current }));
    });

    const detailGrid = () => within(screen.getByRole('grid', { name: '가입고 상세 목록' }));
    // 행을 담거나 저장하면 그리드를 새로 만들므로 기다리는 동안 매번 그리드를 다시 찾는다.
    const detailCell = (name: string) => waitFor(() => detailGrid().getByRole('gridcell', { name }), { timeout: 4000 });
    const defaultsCalls = () => apiGetMock.mock.calls.map(([path]) => path).filter((path) => path.startsWith(DEFAULTS_PATH));

    function renderSaved(mode: 'edit' | 'view') {
      const router = createMemoryRouter([{
        path: '/',
        element: (
          <PurchaseArrivalCreatePage
            selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
            currentMenuName="가입고현황"
            breadcrumbItems={['구매자재', '입고관리', '가입고현황']}
            content={{ title: '가입고현황', description: '', cards: [], items: [] }}
            selectedMenuPermissions={{ read: true, update: true }}
            mode={mode}
            purchaseArrivalId={1}
          />
        ),
      }], { initialEntries: ['/'] });
      return render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
    }

    async function loadOrderRow51() {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: '발주 불러오기' }));
      const dialog = await screen.findByRole('dialog', { name: '발주 품목 선택' });
      const grid = within(dialog).getByRole('grid', { name: '가입고 대상 발주 품목 목록' });
      await within(grid).findByText('품목 51');
      fireEvent.click(within(grid).getByLabelText('51 행 선택'));
      fireEvent.click(within(dialog).getByRole('button', { name: '선택 불러오기 (1)' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '발주 품목 선택' })).not.toBeInTheDocument());
    }

    async function openLocationPicker(cellName: string) {
      fireEvent.doubleClick(await detailCell(cellName));
      fireEvent.click(await screen.findByRole('button', { name: 'Location 선택' }));
      const dialog = await screen.findByRole('dialog', { name: '위치 선택' });
      await within(dialog).findByRole('gridcell', { name: 'B구역 2열' }, { timeout: 4000 });
      return dialog;
    }

    it('asks for the defaults of the order rows, fills the default and saves it', async () => {
      mockApi(true);
      await loadOrderRow51();
      expect(defaultsCalls()[0]).toBe(DEFAULTS_PATH);
      expect(defaultsCalls().at(-1)).toBe(`${DEFAULTS_PATH}?materialIds=151`);
      expect(await detailCell('A-01 A구역 1열')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(apiPostMock).toHaveBeenCalledTimes(1));
      expect(apiPostMock.mock.calls[0][1]).toMatchObject({ details: [{ purchaseOrderDetailId: 51, locationCode: 'A-01' }] });
      expect(await screen.findByDisplayValue('MP-20261116-0001')).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /^가입고일/ })).toHaveValue('2026-11-16');
    });

    it('hides the Location column and sends an empty code when WMS is not used', async () => {
      mockApi(false);
      await loadOrderRow51();
      await detailCell('품목 51');
      expect(detailGrid().queryByRole('columnheader', { name: 'Location' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(apiPostMock).toHaveBeenCalledTimes(1));
      expect(apiPostMock.mock.calls[0][1]).toMatchObject({ details: [{ locationCode: '' }] });
    });

    it('applies a picked location, keeps it when closed and sets 미지정 with its button', async () => {
      mockApi(true);
      await loadOrderRow51();
      let dialog = await openLocationPicker('A-01 A구역 1열');
      expect(apiGetMock.mock.calls.map(([path]) => path).find((path) => path.startsWith(PICKER_PATH)))
        .toBe(`${PICKER_PATH}?warehouseId=1&materialId=151`);
      fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '위치 선택' })).not.toBeInTheDocument());
      expect(await detailCell('A-01 A구역 1열')).toBeInTheDocument();

      dialog = await openLocationPicker('A-01 A구역 1열');
      fireEvent.doubleClick(within(dialog).getByRole('gridcell', { name: 'B구역 2열' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '위치 선택' })).not.toBeInTheDocument());
      expect(await detailCell('B-02 B구역 2열')).toHaveStyle({ fontWeight: '700' });

      dialog = await openLocationPicker('B-02 B구역 2열');
      fireEvent.click(within(dialog).getByRole('button', { name: '미지정' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '위치 선택' })).not.toBeInTheDocument());
      expect(await detailCell('미지정')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(apiPostMock).toHaveBeenCalledTimes(1));
      expect(apiPostMock.mock.calls[0][1]).toMatchObject({ details: [{ locationCode: '' }] });
    });

    it('shows the saved name of a row that already has a receipt and does not open the picker for it, but sends both rows on update', async () => {
      mockApi(true);
      renderSaved('edit');
      await waitFor(() => expect(defaultsCalls().at(-1)).toBe(`${DEFAULTS_PATH}?materialIds=151,152`));
      // 입고가 생긴 행은 이름만 보이고 도움창이 열리지 않는다.
      fireEvent.doubleClick(await detailCell('B구역 2열'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByRole('button', { name: 'Location 선택' })).not.toBeInTheDocument();
      // 잠기지 않은 행은 도움창으로 바꿀 수 있다.
      const dialog = await openLocationPicker('A-01 A구역 1열');
      fireEvent.doubleClick(within(dialog).getByRole('gridcell', { name: 'B구역 2열' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: '위치 선택' })).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(apiPutMock).toHaveBeenCalledTimes(1));
      const payload = apiPutMock.mock.calls[0][1] as { details: { purchaseArrivalDetailId: number; locationCode: string }[] };
      expect(payload.details.map((line) => [line.purchaseArrivalDetailId, line.locationCode])).toEqual([[1, 'B-02'], [2, 'B-02']]);
    });

    it('shows only the saved names in view mode and does not open the picker', async () => {
      mockApi(true);
      renderSaved('view');
      fireEvent.doubleClick(await detailCell('A구역 1열'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByRole('button', { name: 'Location 선택' })).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: '위치 선택' })).not.toBeInTheDocument();
    });
  });
});

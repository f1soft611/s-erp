import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SalesDeliveryCreatePage } from '../src/pages/sales/shipment/delivery/create/SalesDeliveryCreatePage';
import {
  createDelivery, getDelivery, processDeliveryStock, StockShortageConflict, updateDelivery,
} from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import { fetchStockLots, fetchStockSuggestion } from '../src/shared/components/stock-pick/stockPick.service';
import { NotificationContext } from '../src/shared/context/notification';
import { getSystemDate } from '../src/shared/services/systemDateService';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';
import type { DeliveryItem } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

vi.mock('../src/shared/services/systemDateService', async (original) => ({
  ...await original<object>(),
  getSystemDate: vi.fn(),
}));
vi.mock('../src/pages/sales/shipment/delivery/create/services/salesDelivery.service', async (original) => ({
  ...await original<object>(), createDelivery: vi.fn(), getDelivery: vi.fn(), updateDelivery: vi.fn(), processDeliveryStock: vi.fn(),
}));
vi.mock('../src/pages/sales/order/create/services/salesOrderMaster.service', () => ({
  searchOrderCustomers: vi.fn(async () => [{ id: 10, code: 'C10', name: '거래처' }]),
  searchOrderMaterials: vi.fn(async () => [{ id: 20, code: 'M20', name: '품목' }]),
}));
vi.mock('../src/pages/sales/order/services/salesOrderCommonCode.service', async (original) => ({
  ...await original<object>(),
  fetchSalesOrderCommonCodes: vi.fn(async () => ({ orderStatusOptions: [], progressStatusOptions: [], deliveryMethodOptions: [] })),
}));
// 제품창고(PRODUCTS)가 목록 첫 번째가 아니어도 헤더 기본 출고창고가 된다.
vi.mock('../src/shared/services/warehouseQuery.service', async (original) => ({
  ...await original<object>(),
  fetchWarehouses: vi.fn(async () => [
    { warehouseId: 2, warehouseName: '제2창고', warehouseType: 'EXTERNAL' },
    { warehouseId: 1, warehouseName: '본사 완제품창고', warehouseType: 'PRODUCTS' },
  ]),
}));
vi.mock('../src/shared/components/stock-pick/stockPick.service', () => ({
  fetchStockLots: vi.fn(), fetchStockSuggestion: vi.fn(),
}));

const LOTS = [
  { lotId: 11, lotNo: 'LOT241105', locationCode: 'A-01-02', availableQty: '70', expireDt: '2027-05-01', manufactureDt: null, receiptDt: '2026-11-05' },
  { lotId: 12, lotNo: 'LOT241201', locationCode: 'A-01-03', availableQty: '240', expireDt: '2027-06-10', manufactureDt: null, receiptDt: '2026-12-01' },
];
const props = {
  selectedModule: { id: 'sales', tree: [] } as unknown as ModuleItem,
  currentMenuName: '출하등록', content: { title: '출하등록', description: '', cards: [], items: [] },
  breadcrumbItems: ['영업관리', '출하등록'],
  selectedMenuPermissions: { read: true, create: true, update: true, delete: true, excel: false },
};
const detail = {
  salesDeliveryDetailId: 2, lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
  salesOrderId: null, salesOrderDetailId: null, salesDeliveryPlanDetailId: null,
  deliveryQty: '120', unitPrice: '100', supplyAmt: '12000', vatAmt: '1200', totalAmt: '13200',
  warehouseId: 1, warehouseName: '본사 완제품창고', stockStatus: 'APPLIED' as const,
  lots: [
    { salesDeliveryLotId: 1, lotSeq: 1, locationCode: 'A-01-02', lotId: 11, lotNo: 'LOT241105', expireDt: '2027-05-01', deliveryQty: '70' },
    { salesDeliveryLotId: 2, lotSeq: 2, locationCode: 'A-01-03', lotId: 12, lotNo: 'LOT241201', expireDt: '2027-06-10', deliveryQty: '50' },
  ],
};
const pendingDetail = {
  ...detail, salesDeliveryDetailId: 3, lineNo: 2, materialId: 21, materialCode: 'M21', materialName: '품목2',
  deliveryQty: '30', supplyAmt: '3000', vatAmt: '300', totalAmt: '3300', stockStatus: 'PENDING' as const, lots: [],
};
const item: DeliveryItem = {
  salesDeliveryId: 1, deliveryNo: 'SD-1', deliveryDt: '2026-12-09', deliveryType: 'DIRECT',
  customerId: 10, customerCode: 'C10', customerName: '거래처', salesOrderId: null, orderNo: null,
  deliveryPlace: '원래 장소', deliveryMethod: '', remark: '', totalAmt: '13200', details: [detail],
};
const showSuccess = vi.fn();
const showWarning = vi.fn();

function mount(node: React.ReactNode) {
  render(
    <NotificationContext.Provider value={{ showSuccess, showWarning, showError: vi.fn() }}>
      <RouterProvider router={createMemoryRouter([{ path: '/', element: node }], { initialEntries: ['/'] })} />
    </NotificationContext.Provider>,
  );
}

const deliveryRow = (name: RegExp = /delivery-.*행 선택/) => screen.getByRole('row', { name });
function editQuantity(value: string, name?: RegExp, cell = 4) {
  fireEvent.doubleClick(within(deliveryRow(name)).getAllByRole('gridcell')[cell]);
  const input = screen.getByRole('spinbutton');
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
}
async function addDirectRow(qty: string, wrap: (node: React.ReactNode) => React.ReactNode = (node) => node) {
  mount(wrap(<SalesDeliveryCreatePage {...props} />));
  await waitFor(() => expect(screen.getByRole('button', { name: '거래처 선택' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: '거래처 선택' }));
  fireEvent.click(screen.getByRole('button', { name: '검색', exact: true }));
  fireEvent.click(await screen.findByRole('button', { name: 'C10 거래처 선택' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole('combobox', { name: '출고창고' })).toHaveTextContent('본사 완제품창고'));
  fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
  fireEvent.click(screen.getByRole('button', { name: '품목 선택', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: '검색', exact: true }));
  fireEvent.click(await screen.findByRole('button', { name: 'M20 품목 선택' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  editQuantity(qty);
  // 신규 행의 단가는 빈칸으로 시작하므로 저장하려면 직접 입력해야 한다.
  editQuantity('100', undefined, 5);
}

beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear(); localStorage.clear();
  vi.mocked(getSystemDate).mockResolvedValue('2026-12-09');
  vi.mocked(getDelivery).mockResolvedValue(item);
  vi.mocked(fetchStockLots).mockResolvedValue(LOTS);
});
afterEach(() => {
  // 자동 배정은 LOT 목록으로 화면에서 계산한다(사양 20261210_001 4.1, 오너 결정 2). 서버 제안 API는 부르지 않는다.
  expect(fetchStockSuggestion).not.toHaveBeenCalled();
});

it('fills FEFO allocations from the header warehouse and resets dirty with success feedback after saving', async () => {
  vi.mocked(createDelivery).mockResolvedValue(item);
  await addDirectRow('120');
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledWith(
    expect.objectContaining({ materialId: 20, warehouseId: 1, excludeSource: undefined }), expect.anything()));
  expect(await screen.findByRole('button', { name: 'LOT 2개 배정 변경' })).toBeInTheDocument();
  expect(within(deliveryRow()).getByText('본사 완제품창고')).toBeInTheDocument();
  expect(within(deliveryRow()).getByText('310')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(createDelivery).toHaveBeenCalledWith(expect.objectContaining({
    allowStockPending: false,
    details: [expect.objectContaining({ deliveryQty: 120, warehouseId: 1, lots: [
      { locationCode: 'A-01-02', lotId: 11, qty: '70' }, { locationCode: 'A-01-03', lotId: 12, qty: '50' },
    ] })],
  })));
  await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('출하가 저장되었습니다. 출하번호: SD-1'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: '저장', exact: true })).toBeDisabled());
  expect(screen.getByDisplayValue('SD-1')).toBeInTheDocument();
}, 15000);

it('re-applies a changed header warehouse to rows and requests a new FEFO suggestion', async () => {
  await addDirectRow('30');
  await screen.findByRole('button', { name: 'LOT 1개 배정 변경' });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: '출고창고' }));
  fireEvent.click(await screen.findByRole('option', { name: '제2창고' }));
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledWith(
    expect.objectContaining({ materialId: 20, warehouseId: 2 }), expect.anything()));
  expect(within(deliveryRow()).getByText('제2창고')).toBeInTheDocument();
}, 15000);

it('keeps manual LOTs and trims only the last LOT when an edited quantity decreases (120 → 100)', async () => {
  vi.mocked(updateDelivery).mockResolvedValue(item);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  // 수정 모드의 가용재고는 이 납품의 출고분을 되돌려 계산한다.
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledWith(expect.objectContaining({
    materialId: 20, warehouseId: 1, excludeSource: { sourceType: 'SALES_DELIVERY', sourceId: 1 },
  }), expect.anything()));
  fireEvent.click(await screen.findByRole('button', { name: 'LOT 2개 배정 변경' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M20 품목/ });
  expect(within(lotDialog).getByLabelText('LOT241105 배정수량')).toHaveValue('70');
  expect(within(lotDialog).getByLabelText('LOT241201 배정수량')).toHaveValue('50');
  fireEvent.click(within(lotDialog).getByRole('button', { name: '닫기' }));
  editQuantity('100', /delivery-2 행 선택/);
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(updateDelivery).toHaveBeenCalledWith(1, expect.objectContaining({
    allowStockPending: false,
    details: [expect.objectContaining({ deliveryQty: 100, warehouseId: 1, lots: [
      { locationCode: 'A-01-02', lotId: 11, qty: '70' }, { locationCode: 'A-01-03', lotId: 12, qty: '30' },
    ] })],
  })));
}, 15000);

it('marks a shortage row red, warns before saving and sends allowStockPending only after confirmation', async () => {
  vi.mocked(fetchStockLots).mockResolvedValue([{ ...LOTS[0], availableQty: '60' }]);
  vi.mocked(createDelivery).mockResolvedValue(item);
  await addDirectRow('80');
  expect(await screen.findByRole('button', { name: '재고 부족 20. LOT 배정 열기' })).toBeInTheDocument();
  expect(within(deliveryRow()).getAllByRole('gridcell')[0]).toHaveStyle({ backgroundColor: 'rgba(211, 47, 47, 0.08)' });

  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  let warning = await screen.findByRole('dialog', { name: '⚠ 재고가 부족한 품목이 있습니다' });
  expect(warning).toHaveTextContent('M20 품목 — 필요 80 / 가용 60 (부족 20)');
  expect(warning).toHaveTextContent('납품·거래명세서에는 반영되지만 재고에서는 차감되지 않습니다.');
  fireEvent.click(within(warning).getByRole('button', { name: '돌아가서 수정' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(createDelivery).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  warning = await screen.findByRole('dialog', { name: '⚠ 재고가 부족한 품목이 있습니다' });
  fireEvent.click(within(warning).getByRole('button', { name: '경고 확인, 재고 미처리로 저장' }));
  await waitFor(() => expect(createDelivery).toHaveBeenCalledWith(expect.objectContaining({
    allowStockPending: true,
    details: [expect.objectContaining({ deliveryQty: 80, warehouseId: 1, lots: [] })],
  })));
}, 15000);

it('keeps input and reloads availability when the server rejects with the stock shortage marker (409)', async () => {
  vi.mocked(createDelivery).mockRejectedValue(new StockShortageConflict('1행 품목의 재고가 부족합니다.'));
  await addDirectRow('30');
  await screen.findByRole('button', { name: 'LOT 1개 배정 변경' });
  fireEvent.change(screen.getByLabelText('출하장소'), { target: { value: '입력 유지' } });
  const lotFetches = vi.mocked(fetchStockLots).mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  expect(await screen.findByText(/재고가 부족해 저장하지 못했습니다\. 다른 사용자가 먼저 출고했을 수 있습니다/)).toBeInTheDocument();
  expect(screen.getByLabelText('출하장소')).toHaveValue('입력 유지');
  expect(within(deliveryRow()).getByText('M20')).toBeInTheDocument();
  await waitFor(() => expect(vi.mocked(fetchStockLots).mock.calls.length).toBeGreaterThan(lotFetches));
  expect(showSuccess).not.toHaveBeenCalled();
}, 15000);

it('shows no stock UI for a legacy (NA) delivery and sends no warehouse or LOTs', async () => {
  const legacy = { ...item, details: [{ ...detail, warehouseId: null, warehouseName: null, stockStatus: 'NA' as const, lots: [] }] };
  vi.mocked(getDelivery).mockResolvedValue(legacy);
  vi.mocked(updateDelivery).mockResolvedValue(legacy);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  expect(screen.queryByRole('combobox', { name: '출고창고' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'LOT 배정' })).not.toBeInTheDocument();
  expect(screen.queryByText(/재고 미처리/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('출하장소'), { target: { value: '수정 장소' } });
  fireEvent.click(await screen.findByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(updateDelivery).toHaveBeenCalled());
  const payload = vi.mocked(updateDelivery).mock.calls[0][1];
  expect(payload).not.toHaveProperty('allowStockPending');
  expect(payload.details[0]).not.toHaveProperty('warehouseId');
  expect(payload.details[0]).not.toHaveProperty('lots');
  expect(fetchStockLots).not.toHaveBeenCalled();
}, 15000);

it('allows only stock processing on a statement-locked delivery and posts it through the stock-process endpoint', async () => {
  const locked = { ...item, details: [{ ...detail, detailStatus: '명세서발행' }, { ...pendingDetail, detailStatus: '명세서발행' }] };
  vi.mocked(getDelivery).mockResolvedValue(locked);
  vi.mocked(processDeliveryStock).mockResolvedValue(locked);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  expect(screen.getByLabelText('출하장소')).toBeDisabled();
  expect(screen.getByRole('button', { name: '저장', exact: true })).toBeDisabled();
  expect(screen.getByText(/재고 미처리 품목 1건/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'LOT 2개 내역 보기' })).toBeInTheDocument();
  // 재고 처리가 실제로 가능할 때만 안내한다.
  expect(screen.getByText(/재고 미처리 품목의 재고 처리는 할 수 있습니다/)).toBeInTheDocument();
  // 재고 처리 API는 제외 원천 없이 판단하므로 미처리 행의 제안은 이 납품의 출고분을 되돌리지 않는다.
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledWith(expect.objectContaining({
    materialId: 21, warehouseId: 1, excludeSource: undefined,
  }), expect.anything()));

  fireEvent.click(screen.getByRole('button', { name: '재고 미처리. LOT를 배정하고 재고 처리' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M21 품목2/ });
  await waitFor(() => expect(within(lotDialog).getByRole('button', { name: '적용' })).toBeEnabled());
  fireEvent.click(within(lotDialog).getByRole('button', { name: '적용' }));
  const confirm = await screen.findByRole('dialog', { name: '재고 처리' });
  expect(confirm).toHaveTextContent('오늘 날짜로 재고에서 출고합니다');
  fireEvent.click(within(confirm).getByRole('button', { name: '재고 처리하기' }));
  await waitFor(() => expect(processDeliveryStock).toHaveBeenCalledWith(1, { details: [{
    salesDeliveryDetailId: 3, warehouseId: 1, lots: [{ locationCode: 'A-01-02', lotId: 11, qty: '30' }],
  }] }));
  expect(updateDelivery).not.toHaveBeenCalled();
  await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('재고 처리되었습니다. 출하번호: SD-1'));
  expect(getDelivery).toHaveBeenCalledTimes(2);
}, 15000);

it('processes a PENDING row with the saved quantity and says so when the edited grid quantity differs', async () => {
  const withPending = { ...item, details: [detail, pendingDetail] };
  vi.mocked(getDelivery).mockResolvedValue(withPending);
  vi.mocked(processDeliveryStock).mockResolvedValue(withPending);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  await screen.findByRole('button', { name: 'LOT 2개 배정 변경' });
  fireEvent.doubleClick(within(screen.getAllByRole('row', { name: /행 선택/ })[1]).getAllByRole('gridcell')[4]);
  const input = screen.getByRole('spinbutton');
  fireEvent.change(input, { target: { value: '45' } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

  fireEvent.click(await screen.findByRole('button', { name: '재고 미처리. LOT를 배정하고 재고 처리' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M21 품목2/ });
  expect(within(lotDialog).getByText(/저장된 수량 30 기준으로 재고 처리합니다\. 수량 변경은 저장 후 반영됩니다\./)).toBeInTheDocument();
  // 화면 자동 배정은 편집 중인 수량(45) 기준이므로, 저장된 수량으로 FEFO를 다시 채워 처리한다.
  await waitFor(() => expect(within(lotDialog).getByLabelText('LOT241105 배정수량')).toHaveValue('45'));
  fireEvent.click(within(lotDialog).getByRole('button', { name: /FEFO 자동 배정으로 되돌리기/ }));
  await waitFor(() => expect(within(lotDialog).getByRole('button', { name: '적용' })).toBeEnabled());
  fireEvent.click(within(lotDialog).getByRole('button', { name: '적용' }));
  const confirm = await screen.findByRole('dialog', { name: '재고 처리' });
  expect(confirm).toHaveTextContent('30');
  fireEvent.click(within(confirm).getByRole('button', { name: '재고 처리하기' }));
  await waitFor(() => expect(processDeliveryStock).toHaveBeenCalledWith(1, { details: [{
    salesDeliveryDetailId: 3, warehouseId: 1, lots: [{ locationCode: 'A-01-02', lotId: 11, qty: '30' }],
  }] }));
}, 15000);

it('keeps existing PENDING rows without LOTs on a normal edit save', async () => {
  const withPending = { ...item, details: [detail, pendingDetail] };
  vi.mocked(getDelivery).mockResolvedValue(withPending);
  vi.mocked(updateDelivery).mockResolvedValue(withPending);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  await screen.findByRole('button', { name: 'LOT 2개 배정 변경' });
  fireEvent.change(screen.getByLabelText('출하장소'), { target: { value: '수정 장소' } });
  fireEvent.click(await screen.findByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(updateDelivery).toHaveBeenCalled());
  expect(screen.queryByRole('dialog', { name: '⚠ 재고가 부족한 품목이 있습니다' })).not.toBeInTheDocument();
  const payload = vi.mocked(updateDelivery).mock.calls[0][1];
  expect(payload.details[1]).toMatchObject({ warehouseId: 1, lots: [] });
  expect(processDeliveryStock).not.toHaveBeenCalled();
}, 15000);

it('warns instead of reporting plain success when a row sent with LOTs comes back PENDING', async () => {
  const withPending = { ...item, details: [detail, pendingDetail] };
  vi.mocked(getDelivery).mockResolvedValueOnce(withPending)
    .mockResolvedValue({ ...withPending, details: [{ ...detail, stockStatus: 'PENDING' as const, lots: [] }, pendingDetail] });
  vi.mocked(updateDelivery).mockResolvedValue(withPending);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  await screen.findByRole('button', { name: 'LOT 2개 배정 변경' });
  fireEvent.change(screen.getByLabelText('출하장소'), { target: { value: '수정 장소' } });
  fireEvent.click(await screen.findByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(showWarning).toHaveBeenCalledWith(
    '출하가 저장되었습니다. 출하번호: SD-1. 다음 품목은 저장 중 재고가 부족해 재고 미처리로 저장되었습니다: M20 품목'));
  expect(vi.mocked(updateDelivery).mock.calls[0][1].details[0].lots).toHaveLength(2);
  expect(showSuccess).not.toHaveBeenCalled();
  // 화면은 서버에 저장된 상태(미처리 2건)로 갱신된다. 원래 미처리였던 품목2는 경고 대상이 아니다.
  expect(await screen.findByText(/재고 미처리 품목 2건/)).toBeInTheDocument();
  expect(showWarning.mock.calls[0][0]).not.toContain('품목2');
}, 15000);

it('shows other warehouses for a shortage row and switches the row warehouse when one is chosen', async () => {
  vi.mocked(fetchStockLots).mockImplementation(async ({ warehouseId }) => (warehouseId === 2
    ? [{ ...LOTS[1], availableQty: '120.000000' }]
    : [{ ...LOTS[0], availableQty: '60' }]));
  vi.mocked(createDelivery).mockResolvedValue(item);
  await addDirectRow('80');
  fireEvent.click(await screen.findByRole('button', { name: '재고 부족 20. LOT 배정 열기' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M20 품목/ });
  const others = await within(lotDialog).findByRole('group', { name: '다른 창고 재고' });
  const choice = await within(others).findByRole('button', { name: '출고창고를 제2창고(으)로 변경, 가용 120' });
  expect(choice).toHaveTextContent('제2창고 120');
  expect(fetchStockLots).toHaveBeenCalledWith(expect.objectContaining({ materialId: 20, warehouseId: 2 }), expect.anything());
  fireEvent.click(choice);
  // 창은 열린 채 새 창고의 FEFO 배정으로 다시 채워진다.
  const switched = screen.getByRole('dialog', { name: /LOT 배정 — M20 품목/ });
  await waitFor(() => expect(within(switched).getByLabelText('LOT241201 배정수량')).toHaveValue('80'));
  expect(switched).toHaveTextContent('출고창고: 제2창고');
  expect(within(switched).queryByRole('group', { name: '다른 창고 재고' })).not.toBeInTheDocument();
  fireEvent.click(within(switched).getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: /LOT 배정/ })).not.toBeInTheDocument());
  expect(await screen.findByRole('button', { name: 'LOT 1개 배정 변경' })).toBeInTheDocument();
  expect(within(deliveryRow()).getByText('제2창고')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(createDelivery).toHaveBeenCalledWith(expect.objectContaining({
    allowStockPending: false,
    details: [expect.objectContaining({ warehouseId: 2, lots: [{ locationCode: 'A-01-03', lotId: 12, qty: '80' }] })],
  })));
}, 15000);

it('lists only other warehouses with available stock and says so when none have any', async () => {
  vi.mocked(fetchStockLots).mockImplementation(async ({ warehouseId }) => (warehouseId === 2
    ? [{ ...LOTS[1], availableQty: '0.000000' }] : [{ ...LOTS[0], availableQty: '60' }]));
  await addDirectRow('80');
  fireEvent.click(await screen.findByRole('button', { name: '재고 부족 20. LOT 배정 열기' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M20 품목/ });
  const others = await within(lotDialog).findByRole('group', { name: '다른 창고 재고' });
  expect(await within(others).findByText('다른 창고에도 가용 재고가 없습니다.')).toBeInTheDocument();
  expect(within(others).queryByText(/제2창고/)).not.toBeInTheDocument();
}, 15000);

it('only shows other warehouse stock without a switch when the row is read-only', async () => {
  vi.mocked(getDelivery).mockResolvedValue({ ...item, details: [pendingDetail] });
  vi.mocked(fetchStockLots).mockImplementation(async ({ warehouseId }) => (warehouseId === 2
    ? [{ ...LOTS[1], availableQty: '40' }] : [{ ...LOTS[0], availableQty: '10' }]));
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1}
    selectedMenuPermissions={{ ...props.selectedMenuPermissions, update: false }} />);
  await screen.findByDisplayValue('SD-1');
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalled());
  fireEvent.click(await screen.findByRole('button', { name: '재고 미처리 품목의 LOT 내역 보기' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M21 품목2/ });
  const others = await within(lotDialog).findByRole('group', { name: '다른 창고 재고' });
  expect(await within(others).findByText('제2창고 40')).toBeInTheDocument();
  expect(within(others).queryByRole('button')).not.toBeInTheDocument();
  expect(fetchStockLots).toHaveBeenCalledWith(expect.objectContaining({
    materialId: 21, warehouseId: 2, excludeSource: undefined,
  }), expect.anything());
}, 15000);

it('sends no excludeSource for a PENDING row while APPLIED rows in edit mode still exclude this delivery', async () => {
  // 같은 품목이 반영 행(L1 소비)과 미처리 행에 있으면, 미처리 행 제안이 이 납품의 출고분(L1)을 가용으로 보면 안 된다.
  const samePending = { ...pendingDetail, materialId: 20, materialCode: 'M20', materialName: '품목' };
  vi.mocked(getDelivery).mockResolvedValue({ ...item, details: [detail, samePending] });
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} />);
  await screen.findByDisplayValue('SD-1');
  const excluded = { sourceType: 'SALES_DELIVERY', sourceId: 1 };
  await waitFor(() => expect(fetchStockLots).toHaveBeenCalledTimes(2));
  const lotCalls = vi.mocked(fetchStockLots).mock.calls.map(([query]) => query.excludeSource);
  expect(lotCalls).toContainEqual(excluded);
  expect(lotCalls).toContainEqual(undefined);
  expect(lotCalls).toHaveLength(2);
}, 15000);

it('does not promise stock processing in the lock notice of the read-only view mode', async () => {
  const locked = { ...item, details: [{ ...detail, detailStatus: '명세서발행' }, { ...pendingDetail, detailStatus: '명세서발행' }] };
  vi.mocked(getDelivery).mockResolvedValue(locked);
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} mode="view" />);
  await screen.findByDisplayValue('SD-1');
  expect(screen.getByText(/수정\/삭제할 수 없습니다/)).toBeInTheDocument();
  expect(screen.queryByText(/재고 처리는 할 수 있습니다/)).not.toBeInTheDocument();
}, 15000);

it('shows read-only LOT chips and dialog in view mode', async () => {
  vi.mocked(getDelivery).mockResolvedValue({ ...item, details: [detail, pendingDetail] });
  mount(<SalesDeliveryCreatePage {...props} salesDeliveryId={1} mode="view" />);
  await screen.findByDisplayValue('SD-1');
  expect(screen.getByText(/재고 미처리 품목 1건/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '재고 처리하기' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: '출고창고' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '재고 미처리 품목의 LOT 내역 보기' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'LOT 2개 내역 보기' }));
  const lotDialog = await screen.findByRole('dialog', { name: /LOT 배정 — M20 품목/ });
  expect(within(lotDialog).getByText('LOT241105')).toBeInTheDocument();
  expect(within(lotDialog).queryByRole('button', { name: '적용' })).not.toBeInTheDocument();
  expect(within(lotDialog).queryByRole('textbox')).not.toBeInTheDocument();
  expect(fetchStockLots).not.toHaveBeenCalled();
}, 15000);

const ROUNDING_POLICY = { SALES: {
  number: { places: 0, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
  decimal: { places: 6, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
  currency: { places: 0, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
} };

it('C-5 rounds LOT assignment down to the delivery quantity places and explains the leftover in the warning', async () => {
  const strict = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(ROUNDING_POLICY);
  const standard = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(ROUNDING_POLICY);
  vi.mocked(fetchStockLots).mockResolvedValue([{ ...LOTS[0], availableQty: '1.5' }, { ...LOTS[1], availableQty: '2.7' }]);
  vi.mocked(createDelivery).mockResolvedValue(item);
  try {
    await addDirectRow('4', (node) => <GridDecimalModuleProvider moduleCode="SALES">{node}</GridDecimalModuleProvider>);
    expect(await screen.findByRole('button', { name: '재고 부족 1. LOT 배정 열기' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
    const warning = await screen.findByRole('dialog', { name: '⚠ 재고가 부족한 품목이 있습니다' });
    expect(warning).toHaveTextContent('M20 품목 — 필요 4 / 가용 4.2 (부족 1)');
    expect(warning).toHaveTextContent('소수 0자리 단위로 나눌 수 없는 잔량이 있어 1 부족합니다.');
  } finally { strict.mockRestore(); standard.mockRestore(); }
}, 15000);

async function addSecondRow(qty: string) {
  fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
  await waitFor(() => expect(screen.getAllByRole('row', { name: /delivery-.*행 선택/ })).toHaveLength(2));
  const editSecond = (value: string, cell: number) => {
    const second = screen.getAllByRole('row', { name: /delivery-.*행 선택/ })[1];
    fireEvent.doubleClick(within(second).getAllByRole('gridcell')[cell]);
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  };
  await waitFor(() => expect(screen.getByRole('button', { name: '품목 선택', exact: true })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: '품목 선택', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: '검색', exact: true }));
  fireEvent.click(await screen.findByRole('button', { name: 'M20 품목 선택' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  editSecond(qty, 4);
  editSecond('100', 5);
}

it('B-6 two rows of the same material and warehouse never take a LOT beyond its availability and re-plan after a 409', async () => {
  vi.mocked(createDelivery).mockRejectedValueOnce(new StockShortageConflict('1행 품목의 재고가 부족합니다.')).mockResolvedValue(item);
  await addDirectRow('100');
  await screen.findByRole('button', { name: 'LOT 2개 배정 변경' });
  await addSecondRow('100');
  await waitFor(() => expect(screen.getAllByRole('button', { name: /LOT \d개 배정 변경/ })).toHaveLength(2));
  const lotFetches = vi.mocked(fetchStockLots).mock.calls.length;

  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  expect(await screen.findByText(/재고가 부족해 저장하지 못했습니다/)).toBeInTheDocument();
  // 409 뒤에는 그룹 LOT를 한 번 다시 받아 재계획한다.
  await waitFor(() => expect(vi.mocked(fetchStockLots).mock.calls.length).toBe(lotFetches + 1));

  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(createDelivery).toHaveBeenCalledTimes(2));
  const details = vi.mocked(createDelivery).mock.calls[1][0].details;
  expect(details.map((detail) => detail.lots)).toEqual([
    [{ locationCode: 'A-01-02', lotId: 11, qty: '70' }, { locationCode: 'A-01-03', lotId: 12, qty: '30' }],
    [{ locationCode: 'A-01-03', lotId: 12, qty: '100' }],
  ]);
}, 20000);

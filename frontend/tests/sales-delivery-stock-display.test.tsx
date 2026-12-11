import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { SalesDeliveryStatusPage } from '../src/pages/sales/shipment/delivery/status/SalesDeliveryStatusPage';
import { DeliveryStatusDetailPanel } from '../src/pages/sales/shipment/delivery/status/components/DeliveryStatusDetailPanel';
import { getDeliveryStatus } from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';
import type { F1GridColumn } from '../src/shared/components/f1-grid';
import type { DeliveryItem, DeliveryStatusRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

const captured: { columns?: F1GridColumn<DeliveryStatusRow>[] } = {};
vi.mock('../src/shared/components/f1-grid', async (original) => ({
  ...await original<object>(),
  F1Grid: (props: { columns: F1GridColumn<DeliveryStatusRow>[] }) => { captured.columns = props.columns; return null; },
}));
vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({ ChangeHistoryPanel: () => <div /> }));
vi.mock('../src/shared/components/feed/OwnerCommentsSection', async () => {
  const { useEffect } = await import('react');
  return { OwnerCommentsSection: ({ ownerId, onSettled }: { ownerId: number; onSettled?: (id: number) => void }) => {
    useEffect(() => { onSettled?.(ownerId); }, [ownerId, onSettled]);
    return <div />;
  } };
});
vi.mock('../src/shared/services/systemDateService', async (original) => ({ ...await original<object>(), getSystemDate: vi.fn(async () => '2026-12-09') }));
vi.mock('../src/pages/sales/shipment/delivery/create/services/salesDelivery.service', async (original) => ({
  ...await original<object>(), getDeliveryStatus: vi.fn(), getDelivery: vi.fn(),
}));
vi.mock('../src/pages/sales/order/services/salesOrderCommonCode.service', async (original) => ({
  ...await original<object>(),
  fetchSalesOrderCommonCodes: vi.fn(async () => ({ orderStatusOptions: [], progressStatusOptions: [], deliveryMethodOptions: [] })),
}));

const lot = (id: number, qty: string) => ({
  salesDeliveryLotId: id, lotSeq: id, locationCode: `A-01-0${id}`, lotId: 10 + id, lotNo: `LOT-${id}`, expireDt: '2027-05-01', deliveryQty: qty,
});
const base = {
  salesDeliveryDetailId: 2, lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
  salesOrderId: null, salesOrderDetailId: null, salesDeliveryPlanDetailId: null,
  deliveryQty: '120', unitPrice: '100', supplyAmt: '12000', vatAmt: '1200', totalAmt: '13200',
};
function makeItem(details: object[]): DeliveryItem {
  return {
    salesDeliveryId: 1, deliveryNo: 'SD-1', deliveryDt: '2026-12-09', deliveryType: 'DIRECT',
    customerId: 10, customerCode: 'C10', customerName: '거래처', salesOrderId: null, orderNo: null,
    deliveryPlace: '', deliveryMethod: '', remark: '', totalAmt: '13200', details,
  } as unknown as DeliveryItem;
}
const handlers = { loading: false, loadError: null, onRetry: vi.fn(), onClose: vi.fn(), onView: vi.fn() };
const applied = { ...base, warehouseName: '본사 완제품창고', stockStatus: 'APPLIED', lots: [lot(1, '70.000000'), lot(2, '50')] };
const pending = { ...base, salesDeliveryDetailId: 3, lineNo: 2, materialName: '미처리품목', stockStatus: 'PENDING', warehouseName: '본사 완제품창고', lots: [] };
const legacy = { ...base, salesDeliveryDetailId: 4, lineNo: 3, materialName: '레거시품목', stockStatus: 'NA', warehouseName: null, lots: [] };

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); });

it('shows the warehouse and LOT lines under an applied row with the stock decimal policy', async () => {
  render(<DeliveryStatusDetailPanel item={makeItem([applied])} canEdit={false} onEdit={vi.fn()} {...handlers} />);
  const lines = await screen.findByTestId('delivery-stock-lines');
  expect(within(lines).getByText('📦 본사 완제품창고')).toBeInTheDocument();
  expect(within(lines).getByText('LOT-1 · A-01-01 · 소비기한 2027-05-01 · 70')).toBeInTheDocument();
  expect(within(lines).getByText('LOT-2 · A-01-02 · 소비기한 2027-05-01 · 50')).toBeInTheDocument();
  expect(screen.queryByText(/재고 미처리/)).not.toBeInTheDocument();
});
it('shows the stock processing date only for an applied row converted from pending', async () => {
  const converted = { ...applied, salesDeliveryDetailId: 7, lineNo: 2, stockProcessedAt: '2026-12-11T09:30:00' };
  render(<DeliveryStatusDetailPanel item={makeItem([applied, converted])} canEdit={false} onEdit={vi.fn()} {...handlers} />);
  const lines = await screen.findAllByTestId('delivery-stock-lines');
  expect(lines).toHaveLength(2);
  expect(within(lines[0]).queryByText(/재고 처리/)).not.toBeInTheDocument();
  expect(within(lines[1]).getByText('재고 처리 2026-12-11')).toBeInTheDocument();
});
it('shows the processor name after the processing date and never the raw user id', async () => {
  const named = { ...applied, salesDeliveryDetailId: 7, lineNo: 2, stockProcessedAt: '2026-12-11T09:30:00', stockProcessedBy: 'u1', stockProcessedByName: '홍길동' };
  const unnamed = { ...applied, salesDeliveryDetailId: 8, lineNo: 3, stockProcessedAt: '2026-12-11T09:30:00', stockProcessedBy: 'u1', stockProcessedByName: null };
  render(<DeliveryStatusDetailPanel item={makeItem([named, unnamed])} canEdit={false} onEdit={vi.fn()} {...handlers} />);
  const lines = await screen.findAllByTestId('delivery-stock-lines');
  expect(within(lines[0]).getByText('재고 처리 2026-12-11 · 홍길동')).toBeInTheDocument();
  expect(within(lines[1]).getByText('재고 처리 2026-12-11')).toBeInTheDocument();
  expect(screen.queryByText(/u1/)).not.toBeInTheDocument();
});
it('omits an empty Location and an empty expiry from the LOT line instead of showing dashes', async () => {
  const bare = { ...lot(1, '1234.5'), locationCode: '', expireDt: null };
  render(<DeliveryStatusDetailPanel item={makeItem([{ ...applied, lots: [bare] }])} canEdit={false} onEdit={vi.fn()} {...handlers} />);
  const lines = await screen.findByTestId('delivery-stock-lines');
  expect(within(lines).getByText('LOT-1 · 1,234.5')).toBeInTheDocument();
});
it('collapses LOT lines beyond four behind an expandable "외 N개" toggle', async () => {
  const lots = [1, 2, 3, 4, 5, 6].map((id) => lot(id, '10'));
  render(<DeliveryStatusDetailPanel item={makeItem([{ ...applied, lots }])} canEdit={false} onEdit={vi.fn()} {...handlers} />);
  const lines = await screen.findByTestId('delivery-stock-lines');
  expect(within(lines).getByText(/^LOT-4 /)).toBeInTheDocument();
  expect(within(lines).queryByText(/^LOT-5 /)).not.toBeInTheDocument();
  fireEvent.click(within(lines).getByRole('button', { name: '외 2개 ▸' }));
  expect(within(lines).getByText(/^LOT-6 /)).toBeInTheDocument();
});
it('shows no stock lines for NA and legacy rows', async () => {
  render(<DeliveryStatusDetailPanel item={makeItem([legacy, { ...base, salesDeliveryDetailId: 5, lineNo: 4 }])} canEdit onEdit={vi.fn()} {...handlers} />);
  await screen.findByRole('table', { name: '출하 품목 목록' });
  expect(screen.queryByTestId('delivery-stock-lines')).not.toBeInTheDocument();
  expect(screen.queryByText(/재고 미처리/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '재고 처리하기' })).not.toBeInTheDocument();
});
it('marks a pending row with a chip, counts it in the banner and offers the process button only when editable', async () => {
  const onEdit = vi.fn();
  const target = makeItem([applied, pending, { ...pending, salesDeliveryDetailId: 6, lineNo: 4 }]);
  const { rerender } = render(<DeliveryStatusDetailPanel item={target} canEdit={false} onEdit={onEdit} {...handlers} />);
  await screen.findByRole('table', { name: '출하 품목 목록' });
  expect(screen.getByText(/재고 미처리 품목 2건/)).toBeInTheDocument();
  expect(screen.getAllByText('⚠ 재고 미처리').length).toBe(2);
  expect(screen.queryByRole('button', { name: '재고 처리하기' })).not.toBeInTheDocument();
  // 미처리 행에는 LOT 줄이 없고, 반영 완료 행만 있다.
  expect(screen.getAllByTestId('delivery-stock-lines').length).toBe(1);
  rerender(<DeliveryStatusDetailPanel item={target} canEdit onEdit={onEdit} {...handlers} />);
  fireEvent.click(screen.getByRole('button', { name: '재고 처리하기' }));
  expect(onEdit).toHaveBeenCalledTimes(1);
});
it('renders no banner when nothing is pending', async () => {
  render(<DeliveryStatusDetailPanel item={makeItem([applied])} canEdit onEdit={vi.fn()} {...handlers} />);
  await screen.findByRole('table', { name: '출하 품목 목록' });
  expect(screen.queryByText(/재고 미처리 품목/)).not.toBeInTheDocument();
});

const pageProps = {
  selectedModule: { id: 'sales', tree: [] } as unknown as ModuleItem,
  currentMenuName: '출하현황', content: { title: '출하현황', description: '', cards: [], items: [] },
  breadcrumbItems: ['영업관리', '출하현황'],
  selectedMenuPermissions: { read: true, create: false, update: false, delete: false, excel: false },
};
function mountStatus() {
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <SalesDeliveryStatusPage {...pageProps} /> }], { initialEntries: ['/'] })} />);
}
it('adds a row-level stock column to the status grid and searches by stock status', async () => {
  vi.mocked(getDeliveryStatus).mockResolvedValue([]);
  mountStatus();
  await waitFor(() => expect(getDeliveryStatus).toHaveBeenCalled());
  const column = captured.columns?.find((item) => item.field === 'stockStatus');
  expect(column).toMatchObject({ headerName: '재고', align: 'center' });
  expect(column?.mergeRows).toBeFalsy();
  const cell = (row: object) => render(<div>{column?.renderCell?.({ row } as never)}</div>).container;
  expect(cell({ stockStatus: 'APPLIED' })).toHaveTextContent('반영 완료');
  expect(cell({ stockStatus: 'PENDING' })).toHaveTextContent('⚠ 재고 미처리');
  expect(cell({ stockStatus: 'NA' }).textContent).toBe('');
  expect(cell({}).textContent).toBe('');
  expect(column?.getCellStyle?.({ row: { stockStatus: 'PENDING' } } as never)).toMatchObject({ backgroundColor: expect.any(String) });
  expect(column?.getCellStyle?.({ row: { stockStatus: 'APPLIED' } } as never)).toBeUndefined();
  // 병합 열을 포함해 모든 열이 현재 행이 PENDING일 때만 배경을 칠한다(병합 열 배경 회귀 방지).
  const merged = captured.columns?.filter((item) => item.mergeRows) ?? [];
  expect(merged.length).toBeGreaterThan(0);
  (captured.columns ?? []).forEach((item) => {
    expect(item.getCellStyle?.({ row: { stockStatus: 'PENDING' } } as never), item.field).toMatchObject({ backgroundColor: expect.any(String) });
    expect(item.getCellStyle?.({ row: { stockStatus: 'APPLIED' } } as never), item.field).toBeUndefined();
  });
  const plain = captured.columns?.find((item) => item.field === 'materialCode');
  expect(plain?.mergeRows).toBeFalsy();
  expect(plain?.getCellStyle?.({ row: { stockStatus: 'PENDING' } } as never)).toMatchObject({ backgroundColor: expect.any(String) });

  fireEvent.click(await screen.findByRole('button', { name: '상세 검색 열기' }));
  const detailSearch = await screen.findByRole('dialog', { name: '상세 검색' });
  fireEvent.mouseDown(within(detailSearch).getByRole('combobox', { name: /재고상태/ }));
  // 빈 값 '전체'는 검색 영역이 자동으로 한 번만 넣는다(옵션에 따로 두면 두 번 나온다).
  expect(screen.getAllByRole('option', { name: '전체' })).toHaveLength(1);
  fireEvent.click(await screen.findByRole('option', { name: '재고 미처리' }));
  await waitFor(() => expect(screen.queryByRole('option', { name: '재고 미처리' })).not.toBeInTheDocument());
  fireEvent.click(await within(detailSearch).findByRole('button', { name: '조회', exact: true }));
  await waitFor(() => expect(getDeliveryStatus).toHaveBeenLastCalledWith(expect.objectContaining({ stockStatus: 'PENDING' })));
});

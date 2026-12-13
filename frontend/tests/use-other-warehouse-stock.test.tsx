import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useOtherWarehouseStock } from '../src/pages/sales/shipment/delivery/create/hooks/useOtherWarehouseStock';
import { reservationsByWarehouse } from '../src/pages/sales/shipment/delivery/create/data/deliveryStock';
import { fetchStockLots } from '../src/shared/components/stock-pick/stockPick.service';

vi.mock('../src/shared/components/stock-pick/stockPick.service', () => ({ fetchStockLots: vi.fn(), fetchStockSuggestion: vi.fn() }));

const lot = (lotId: number, availableQty: string) => ({
  lotId, lotNo: `L${lotId}`, locationCode: 'A', availableQty, expireDt: null, manufactureDt: null, receiptDt: null,
});
const options = [{ value: '1', label: '제1창고' }, { value: '2', label: '제2창고' }, { value: '3', label: '제3창고' }];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchStockLots).mockImplementation(async ({ warehouseId }) => (warehouseId === 2 ? [lot(21, '10.5')] : [lot(31, '4')]));
});

it('subtracts what other rows of the same delivery reserved in that warehouse (exact decimal, floored at 0) and hides empty warehouses', async () => {
  const { result } = renderHook(() => useOtherWarehouseStock({
    enabled: true, materialId: 20, warehouseId: '1', warehouseOptions: options,
    reservations: { '2': { '21|A': '4.25' }, '3': { '31|A': '9' } },
  }));
  await waitFor(() => expect(result.current.checked).toBe(true));
  expect(result.current.items).toEqual([{ warehouseId: '2', label: '제2창고', availableQty: '6.25' }]);
});

it('shows the raw availability when no other row reserved anything', async () => {
  const { result } = renderHook(() => useOtherWarehouseStock({ enabled: true, materialId: 20, warehouseId: '1', warehouseOptions: options }));
  await waitFor(() => expect(result.current.checked).toBe(true));
  expect(result.current.items.map((item) => [item.warehouseId, item.availableQty])).toEqual([['2', '10.5'], ['3', '4']]);
});

it('collects only fully allocated, applied rows of the same material in other warehouses as reservations', () => {
  const allocations = [{ locationCode: 'A', lotId: 21, qty: '3' }];
  const rows = [
    { rowId: 'self', materialId: 20, warehouseId: '2', stockStatus: 'APPLIED' as const },
    { rowId: 'full', materialId: 20, warehouseId: '2', stockStatus: 'APPLIED' as const },
    { rowId: 'short', materialId: 20, warehouseId: '2', stockStatus: 'APPLIED' as const },
    { rowId: 'pending', materialId: 20, warehouseId: '2', stockStatus: 'PENDING' as const },
    { rowId: 'other-material', materialId: 99, warehouseId: '2', stockStatus: 'APPLIED' as const },
  ];
  const entries = Object.fromEntries(rows.map((row) => [row.rowId, { allocations, shortageQty: row.rowId === 'short' ? '1' : '0' }]));
  expect(reservationsByWarehouse(rows, entries, 'self', 20)).toEqual({ '2': { '21|A': '3' } });
});

it('returns no reservations when the viewing row is a stock-pending row (its availability already excludes posted rows)', () => {
  const rows = [
    { rowId: 'self', materialId: 20, warehouseId: '1', stockStatus: 'PENDING' as const },
    { rowId: 'full', materialId: 20, warehouseId: '2', stockStatus: 'APPLIED' as const },
  ];
  const entries = { full: { allocations: [{ locationCode: 'A', lotId: 21, qty: '3' }], shortageQty: '0' } };
  expect(reservationsByWarehouse(rows, entries, 'self', 20, 'PENDING')).toEqual({});
  expect(reservationsByWarehouse(rows, entries, 'self', 20, 'APPLIED')).toEqual({ '2': { '21|A': '3' } });
});

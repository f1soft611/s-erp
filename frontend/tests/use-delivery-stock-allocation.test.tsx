import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useDeliveryStockAllocation } from '../src/pages/sales/shipment/delivery/create/hooks/useDeliveryStockAllocation';
import type { DeliveryRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';
import { fetchStockLots, fetchStockSuggestion } from '../src/shared/components/stock-pick/stockPick.service';

vi.mock('../src/shared/components/stock-pick/stockPick.service', () => ({
  fetchStockLots: vi.fn(), fetchStockSuggestion: vi.fn(),
}));

const LOTS = [{ lotId: 11, lotNo: 'L1', locationCode: 'A', availableQty: '100', expireDt: null, manufactureDt: null, receiptDt: null }];
const row = (patch: Partial<DeliveryRow> = {}): DeliveryRow => ({
  rowId: 'r1', materialId: 20, warehouseId: '1', deliveryQty: '5', allocations: [], shortageQty: '0', manualLot: false,
  stockStatus: undefined, ...patch,
} as unknown as DeliveryRow);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchStockLots).mockResolvedValue(LOTS);
  vi.mocked(fetchStockSuggestion).mockResolvedValue({ allocations: [{ locationCode: 'A', lotId: 11, qty: '5' }], shortageQty: '0' });
});

it('clears the row allocations and cached key when the auto fetch fails after the warehouse changed', async () => {
  const onError = vi.fn();
  const { result } = renderHook(() => useDeliveryStockAllocation({ enabled: true, onError }));
  act(() => { result.current.reset([row({ stockStatus: 'PENDING' })], true, true); });
  await waitFor(() => expect(result.current.entries.r1.allocations).toHaveLength(1));

  vi.mocked(fetchStockLots).mockRejectedValue(new Error('boom'));
  act(() => { result.current.sync([row({ warehouseId: '2', stockStatus: 'PENDING' })]); });
  await waitFor(() => expect(onError).toHaveBeenCalled());
  expect(result.current.entries.r1.allocations).toEqual([]);
  expect(result.current.entries.r1.shortageQty).toBe('0');
  expect(result.current.entries.r1.availableQty).toBeNull();

  // 키를 버렸으므로 같은 입력으로 다시 동기화하면 재조회한다.
  vi.mocked(fetchStockLots).mockResolvedValue(LOTS);
  act(() => { result.current.sync([row({ warehouseId: '2', stockStatus: 'PENDING' })]); });
  await waitFor(() => expect(result.current.entries.r1.allocations).toHaveLength(1));
});

it('keeps the previous allocations when the fetch fails but only the quantity changed', async () => {
  const onError = vi.fn();
  const { result } = renderHook(() => useDeliveryStockAllocation({ enabled: true, onError }));
  act(() => { result.current.reset([row({ stockStatus: 'PENDING' })], true, true); });
  await waitFor(() => expect(result.current.entries.r1.allocations).toHaveLength(1));

  vi.mocked(fetchStockSuggestion).mockRejectedValue(new Error('boom'));
  act(() => { result.current.sync([row({ deliveryQty: '6', stockStatus: 'PENDING' })]); });
  await waitFor(() => expect(onError).toHaveBeenCalled());
  expect(result.current.entries.r1.allocations).toHaveLength(1);
});

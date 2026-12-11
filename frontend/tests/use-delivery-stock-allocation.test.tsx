import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDeliveryStockAllocation } from '../src/pages/sales/shipment/delivery/create/hooks/useDeliveryStockAllocation';
import type { DeliveryRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';
import type { StockLotOption } from '../src/shared/components/stock-pick';
import { fetchStockLots, fetchStockSuggestion } from '../src/shared/components/stock-pick/stockPick.service';

vi.mock('../src/shared/components/stock-pick/stockPick.service', () => ({
  fetchStockLots: vi.fn(), fetchStockSuggestion: vi.fn(),
}));

const lot = (lotId: number, availableQty: string, locationCode = 'A'): StockLotOption => ({
  lotId, lotNo: `L${lotId}`, locationCode, availableQty, expireDt: null, manufactureDt: null, receiptDt: null,
});
const LOTS = [lot(11, '100')];
const row = (patch: Partial<DeliveryRow> = {}): DeliveryRow => ({
  rowId: 'r1', materialId: 20, warehouseId: '1', deliveryQty: '5', allocations: [], shortageQty: '0', manualLot: false,
  stockStatus: undefined, ...patch,
} as unknown as DeliveryRow);
const qtys = (allocations: { lotId: number; qty: string }[] | undefined) => (allocations ?? []).map((item) => [item.lotId, item.qty]);

type HookProps = { qtyPlaces?: number; excludeSource?: { sourceType: string; sourceId: number } };
function mountHook(initial: HookProps = {}) {
  const onError = vi.fn();
  const hook = renderHook((props: HookProps) => useDeliveryStockAllocation({ enabled: true, onError, ...props }), { initialProps: initial });
  return { ...hook, onError };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchStockLots).mockResolvedValue(LOTS);
});

describe('C: client FEFO from the fetched LOT list', () => {
  it('clears the row allocations and cached key when the fetch fails after the warehouse changed', async () => {
    const { result, onError } = mountHook();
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
    expect(fetchStockSuggestion).not.toHaveBeenCalled();
  });

  it('keeps the previous allocations when the fetch fails but only the quantity changed', async () => {
    const { result, onError } = mountHook();
    act(() => { result.current.reset([row({ stockStatus: 'APPLIED' })], true, true); });
    await waitFor(() => expect(result.current.entries.r1.allocations).toHaveLength(1));

    vi.mocked(fetchStockLots).mockRejectedValue(new Error('boom'));
    act(() => { result.current.sync([row({ deliveryQty: '6', stockStatus: 'APPLIED' })]); });
    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[11, '5']]);
    expect(result.current.entries.r1.loading).toBe(false);
  });

  it('assigns from the fetched LOTs rounding down to qtyPlaces and carrying the remainder (10.125 at 2 places)', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '10.125'), lot(2, '5.000')]);
    const { result } = mountHook({ qtyPlaces: 2 });
    act(() => { result.current.sync([row({ deliveryQty: '12.5' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '10.12'], [2, '2.38']]));
    expect(result.current.entries.r1.shortageQty).toBe('0');
    expect(result.current.entries.r1.availableQty).toBe('15.125');
    expect(fetchStockSuggestion).not.toHaveBeenCalled();
  });

  it('keeps the exact split when the stock places are not longer than the sales places', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '1.5'), lot(2, '2.7')]);
    const { result } = mountHook({ qtyPlaces: 6 });
    act(() => { result.current.sync([row({ deliveryQty: '3' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '1.5'], [2, '1.5']]));
  });

  it('reports a shortage left by rounding at places 0', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '1.5'), lot(2, '2.7')]);
    const { result } = mountHook({ qtyPlaces: 0 });
    act(() => { result.current.sync([row({ deliveryQty: '4' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '1'], [2, '2']]));
    expect(result.current.entries.r1.shortageQty).toBe('1');
  });

  it('extends a manual row by whole units when its quantity grows (places 0)', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '1.5'), lot(2, '2.7')]);
    const { result } = mountHook({ qtyPlaces: 0 });
    act(() => { result.current.reset([row({ deliveryQty: '1', stockStatus: 'APPLIED', manualLot: true,
      allocations: [{ locationCode: 'A', lotId: 1, qty: '1' }] })], true, true); });
    await waitFor(() => expect(result.current.entries.r1.lots).toHaveLength(2));
    act(() => { result.current.sync([row({ deliveryQty: '3', stockStatus: 'APPLIED' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '1'], [2, '2']]));
    expect(result.current.entries.r1.manualLot).toBe(true);
  });

  it('ignores a stale response that arrives after a newer quantity', async () => {
    let resolveFirst: (lots: StockLotOption[]) => void = () => undefined;
    vi.mocked(fetchStockLots)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce([lot(11, '100')]);
    const { result } = mountHook();
    act(() => { result.current.sync([row({ deliveryQty: '5' })]); });
    act(() => { result.current.sync([row({ deliveryQty: '7' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[11, '7']]));
    await act(async () => { resolveFirst([lot(11, '100')]); });
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[11, '7']]);
  });

  it('fetches a PENDING row without excludeSource and other rows with it in edit mode', async () => {
    const excludeSource = { sourceType: 'SALES_DELIVERY', sourceId: 1 };
    const { result } = mountHook({ excludeSource });
    act(() => { result.current.reset([
      row({ rowId: 'a', stockStatus: 'APPLIED', manualLot: true, allocations: [{ locationCode: 'A', lotId: 11, qty: '5' }] }),
      row({ rowId: 'p', stockStatus: 'PENDING' }),
    ], true, true, excludeSource); });
    await waitFor(() => expect(result.current.entries.p.allocations).toHaveLength(1));
    const sources = vi.mocked(fetchStockLots).mock.calls.map(([query]) => query.excludeSource);
    expect(sources).toHaveLength(2);
    expect(sources).toContainEqual(excludeSource);
    expect(sources).toContainEqual(undefined);
  });
});

describe('B: rows with the same material and warehouse share one availability pool', () => {
  const POOL = [lot(1, '70'), lot(2, '240', 'B')];
  const two = (patch: Partial<DeliveryRow> = {}) => [
    row({ rowId: 'r1', deliveryQty: '100', ...patch }), row({ rowId: 'r2', deliveryQty: '100', ...patch }),
  ];

  beforeEach(() => { vi.mocked(fetchStockLots).mockResolvedValue(POOL); });

  it('B-1 assigns sequentially in row order with one LOT fetch per group', async () => {
    const { result } = mountHook();
    act(() => { result.current.sync(two()); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[2, '100']]));
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '70'], [2, '30']]);
    expect(fetchStockLots).toHaveBeenCalledTimes(1);
    // 가용재고 = 그룹 가용 합계 − 다른 행 예약, 배정 창 LOT 가용도 다른 행 예약을 뺀다.
    expect(result.current.entries.r1.availableQty).toBe('210');
    expect(result.current.entries.r2.availableQty).toBe('210');
    expect(result.current.entries.r2.reservedQty).toBe('100');
    expect(result.current.entries.r2.lots?.map((item) => item.availableQty)).toEqual(['0', '210']);
  });

  it('B-2 a manual LOT edit in one row reduces what the other auto rows see', async () => {
    const { result } = mountHook();
    act(() => { result.current.sync(two()); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[2, '100']]));
    act(() => { result.current.applyManual('r1', [{ locationCode: 'B', lotId: 2, qty: '100' }]); });
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[2, '100']]);
    expect(result.current.entries.r1.manualLot).toBe(true);
    expect(qtys(result.current.entries.r2.allocations)).toEqual([[1, '70'], [2, '30']]);
    expect(result.current.entries.r2.lots?.map((item) => item.availableQty)).toEqual(['70', '140']);
    expect(fetchStockLots).toHaveBeenCalledTimes(1);
  });

  it('B-3 re-plans the group once when a quantity changes, a row is removed or the warehouse changes', async () => {
    const { result } = mountHook();
    act(() => { result.current.sync(two()); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[2, '100']]));

    act(() => { result.current.sync([row({ rowId: 'r1', deliveryQty: '50' }), row({ rowId: 'r2', deliveryQty: '100' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[1, '20'], [2, '80']]));
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '50']]);
    expect(fetchStockLots).toHaveBeenCalledTimes(2);

    act(() => { result.current.sync([row({ rowId: 'r2', deliveryQty: '100' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[1, '70'], [2, '30']]));
    expect(fetchStockLots).toHaveBeenCalledTimes(3);

    vi.mocked(fetchStockLots).mockResolvedValue([lot(9, '150', 'W2')]);
    act(() => { result.current.sync([row({ rowId: 'r1', deliveryQty: '100', warehouseId: '2' }), row({ rowId: 'r2', deliveryQty: '100', warehouseId: '2' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[9, '50']]));
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[9, '100']]);
    expect(result.current.entries.r2.shortageQty).toBe('50');
    expect(fetchStockLots).toHaveBeenCalledTimes(4);
    expect(fetchStockLots).toHaveBeenLastCalledWith(expect.objectContaining({ materialId: 20, warehouseId: 2 }), expect.anything());
  });

  it('B-4 leaves PENDING rows out of the pool and fetches them without excludeSource', async () => {
    const excludeSource = { sourceType: 'SALES_DELIVERY', sourceId: 1 };
    const { result } = mountHook({ excludeSource });
    act(() => { result.current.reset([
      row({ rowId: 'a', deliveryQty: '100', stockStatus: 'APPLIED', manualLot: true,
        allocations: [{ locationCode: 'A', lotId: 1, qty: '70' }, { locationCode: 'B', lotId: 2, qty: '30' }] }),
      row({ rowId: 'p', deliveryQty: '100', stockStatus: 'PENDING' }),
    ], true, true, excludeSource); });
    await waitFor(() => expect(result.current.entries.p.allocations).toHaveLength(2));
    // 미처리 행은 반영 행의 예약을 빼지 않고(서버 재고 처리가 따로 판단) 반영 행도 미처리 행을 빼지 않는다.
    expect(qtys(result.current.entries.p.allocations)).toEqual([[1, '70'], [2, '30']]);
    expect(result.current.entries.a.availableQty).toBe('310');
    expect(result.current.entries.p.availableQty).toBe('310');
    expect(qtys(result.current.entries.a.allocations)).toEqual([[1, '70'], [2, '30']]);
    expect(result.current.dirty).toBe(false);
    expect(vi.mocked(fetchStockLots).mock.calls.map(([query]) => query.excludeSource)).toEqual(
      expect.arrayContaining([excludeSource, undefined]));
  });

  it('B-5 does not reserve for an auto row that is short', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '70')]);
    const { result } = mountHook();
    act(() => { result.current.sync([row({ rowId: 'r1', deliveryQty: '100' }), row({ rowId: 'r2', deliveryQty: '50' })]); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[1, '50']]));
    expect(qtys(result.current.entries.r1.allocations)).toEqual([[1, '70']]);
    expect(result.current.entries.r1.shortageQty).toBe('30');
    expect(result.current.entries.r2.shortageQty).toBe('0');
    expect(result.current.entries.r1.availableQty).toBe('20');
  });

  it('B keeps manual rows when the group is re-fetched after a conflict (refreshAll)', async () => {
    const { result } = mountHook();
    act(() => { result.current.sync(two()); });
    await waitFor(() => expect(qtys(result.current.entries.r2.allocations)).toEqual([[2, '100']]));
    act(() => { result.current.applyManual('r2', [{ locationCode: 'A', lotId: 1, qty: '60' }, { locationCode: 'B', lotId: 2, qty: '40' }]); });
    vi.mocked(fetchStockLots).mockResolvedValue([lot(1, '60'), lot(2, '140', 'B')]);
    act(() => { result.current.refreshAll(two()); });
    await waitFor(() => expect(qtys(result.current.entries.r1.allocations)).toEqual([[2, '100']]));
    expect(result.current.entries.r1.shortageQty).toBe('0');
    expect(qtys(result.current.entries.r2.allocations)).toEqual([[1, '60'], [2, '40']]);
    expect(fetchStockLots).toHaveBeenCalledTimes(2);
  });

  it('does not reserve the partial LOTs of a short manual row, so a later auto row can still use them', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(11, '6')]);
    const { result } = mountHook();
    act(() => { result.current.reset([
      row({ rowId: 'a', deliveryQty: '10', stockStatus: 'APPLIED', manualLot: true, allocations: [{ locationCode: 'A', lotId: 11, qty: '4' }] }),
      row({ rowId: 'b', deliveryQty: '5' }),
    ], true, true); });
    await waitFor(() => expect(result.current.entries.b.allocations).toHaveLength(1));
    // a는 4 + 남은 2 = 6까지 늘려도 10에 못 미쳐 부족(예약 안 함) → b는 6 중 5를 그대로 받는다.
    expect(result.current.entries.a.shortageQty).toBe('4');
    expect(qtys(result.current.entries.b.allocations)).toEqual([[11, '5']]);
    expect(result.current.entries.b.shortageQty).toBe('0');
    expect(result.current.entries.b.availableQty).toBe('6');
  });

  it('plans and keys a PENDING row by its saved quantity, not the edited one', async () => {
    vi.mocked(fetchStockLots).mockResolvedValue([lot(11, '100')]);
    const { result } = mountHook();
    act(() => { result.current.reset([row({ rowId: 'p', deliveryQty: '30', stockStatus: 'PENDING' })], true, true); });
    await waitFor(() => expect(result.current.entries.p.allocations).toHaveLength(1));
    expect(qtys(result.current.entries.p.allocations)).toEqual([[11, '30']]);
    // 화면에서 수량을 45로 고쳐도 재고 처리는 저장 수량(30)으로 하므로 배정은 30 그대로이고 다시 조회하지 않는다.
    act(() => { result.current.sync([row({ rowId: 'p', deliveryQty: '45', stockStatus: 'PENDING' })]); });
    expect(qtys(result.current.entries.p.allocations)).toEqual([[11, '30']]);
    expect(result.current.entries.p.shortageQty).toBe('0');
    expect(fetchStockLots).toHaveBeenCalledTimes(1);
  });
});

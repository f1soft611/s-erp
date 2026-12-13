import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGetWithExactDecimals } from '../src/shared/services/apiClient';
import { renderHook } from '@testing-library/react';
import { fetchStockLots, fetchStockSuggestion } from '../src/shared/components/stock-pick/stockPick.service';
import { useStockAllocation } from '../src/shared/components/stock-pick/useStockAllocation';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGetWithExactDecimals: vi.fn() };
});

const getMock = vi.mocked(apiGetWithExactDecimals);

const LOT = {
  lotId: 11, lotNo: 'LOT241105', locationCode: 'A-01-02', availableQty: '70.500',
  expireDt: '2027-05-01', manufactureDt: null, receiptDt: '2026-11-05',
};

describe('stock-pick service', () => {
  beforeEach(() => { getMock.mockReset(); });

  it('serializesLotQueryWithExcludeSource', async () => {
    getMock.mockResolvedValue({ resultList: [LOT] });
    const signal = new AbortController().signal;
    const lots = await fetchStockLots({
      materialId: 5, warehouseId: 2, locationCode: 'A-01-02',
      excludeSource: { sourceType: 'SALES_DELIVERY', sourceId: 77 },
    }, signal);
    expect(lots).toEqual([LOT]);
    const [path, fields, passedSignal] = getMock.mock.calls[0];
    const url = new URL(path, 'http://x');
    expect(url.pathname).toBe('/api/v1/stock/lots');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      materialId: '5', warehouseId: '2', locationCode: 'A-01-02',
      excludeSourceType: 'SALES_DELIVERY', excludeSourceId: '77',
    });
    expect(fields).toEqual(expect.arrayContaining(['availableQty']));
    expect(passedSignal).toBe(signal);
  });

  it('omitsOptionalLotParams', async () => {
    getMock.mockResolvedValue({});
    const lots = await fetchStockLots({ materialId: 5, warehouseId: 2 });
    expect(lots).toEqual([]);
    const url = new URL(getMock.mock.calls[0][0], 'http://x');
    expect([...url.searchParams.keys()].sort()).toEqual(['materialId', 'warehouseId']);
  });

  it('serializesSuggestionQuery', async () => {
    getMock.mockResolvedValue({ item: { allocations: [{ locationCode: '', lotId: 3, qty: '120' }], shortageQty: '0' } });
    const result = await fetchStockSuggestion({
      materialId: 5, warehouseId: 2, qty: '120.250',
      excludeSource: { sourceType: 'SALES_DELIVERY', sourceId: 77 },
    });
    expect(result).toEqual({ allocations: [{ locationCode: '', lotId: 3, qty: '120' }], shortageQty: '0' });
    const [path, fields] = getMock.mock.calls[0];
    const url = new URL(path, 'http://x');
    expect(url.pathname).toBe('/api/v1/stock/lot-suggestions');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      materialId: '5', warehouseId: '2', qty: '120.250',
      excludeSourceType: 'SALES_DELIVERY', excludeSourceId: '77',
    });
    expect(fields).toEqual(expect.arrayContaining(['qty', 'shortageQty']));
  });

  it('serializesOptionalQtyScale', async () => {
    getMock.mockResolvedValue({ item: { allocations: [], shortageQty: '0' } });
    await fetchStockSuggestion({ materialId: 5, warehouseId: 2, qty: '3', qtyScale: 0 });
    const url = new URL(getMock.mock.calls[0][0], 'http://x');
    expect(Object.fromEntries(url.searchParams)).toEqual({ materialId: '5', warehouseId: '2', qty: '3', qtyScale: '0' });
  });

  it('omitsExcludeSourceFromSuggestionWhenAbsent', async () => {
    getMock.mockResolvedValue({ item: { allocations: [], shortageQty: '5' } });
    await fetchStockSuggestion({ materialId: 5, warehouseId: 2, qty: '5' });
    const url = new URL(getMock.mock.calls[0][0], 'http://x');
    expect([...url.searchParams.keys()].sort()).toEqual(['materialId', 'qty', 'warehouseId']);
  });

  it('propagatesServerErrorMessage', async () => {
    getMock.mockRejectedValue(new Error('재고 조회 권한이 없습니다.'));
    await expect(fetchStockLots({ materialId: 1, warehouseId: 1 })).rejects.toThrow('재고 조회 권한이 없습니다.');
    await expect(fetchStockSuggestion({ materialId: 1, warehouseId: 1, qty: '1' })).rejects.toThrow('재고 조회 권한이 없습니다.');
  });

  it('rejectsSuggestionResponseWithoutItem', async () => {
    getMock.mockResolvedValue({ item: null });
    await expect(fetchStockSuggestion({ materialId: 1, warehouseId: 1, qty: '1' })).rejects.toThrow(/제안/);
  });
});

describe('useStockAllocation', () => {
  beforeEach(() => { getMock.mockReset(); });

  it.each(['0', '0.000', '', 'abc', '-1'])('doesNotRequestForNonPositiveQty %s', async (qty) => {
    const { result } = renderHook(() => useStockAllocation());
    await expect(result.current.suggest({ materialId: 1, warehouseId: 1, qty })).resolves.toEqual({ allocations: [], shortageQty: '0' });
    expect(getMock).not.toHaveBeenCalled();
  });

  it('requestsForPositiveQty', async () => {
    getMock.mockResolvedValue({ item: { allocations: [{ locationCode: '', lotId: 3, qty: '0.5' }], shortageQty: '0' } });
    const { result } = renderHook(() => useStockAllocation());
    await expect(result.current.suggest({ materialId: 1, warehouseId: 1, qty: '0.5' })).resolves.toEqual({
      allocations: [{ locationCode: '', lotId: 3, qty: '0.5' }], shortageQty: '0',
    });
    expect(getMock).toHaveBeenCalledOnce();
  });
});

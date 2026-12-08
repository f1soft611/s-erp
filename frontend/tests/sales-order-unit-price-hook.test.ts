import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSalesUnitPrice } from '../src/pages/sales/order/create/services/salesOrder.service';
import { useSalesOrderUnitPrice } from '../src/pages/sales/order/create/hooks/useSalesOrderUnitPrice';
import {
  CUSTOMER_CHANGED_PRICE_MESSAGE,
  FOREIGN_UNIT_PRICE_MESSAGE,
  UNIT_PRICE_LOOKUP_FAILED_MESSAGE,
} from '../src/pages/sales/order/create/data/salesOrderUnitPrice';
import type { SalesOrderDetailRow } from '../src/pages/sales/order/create/data/salesOrderDetail';

vi.mock('../src/pages/sales/order/create/services/salesOrder.service', () => ({
  fetchSalesUnitPrice: vi.fn(),
}));
const fetchMock = vi.mocked(fetchSalesUnitPrice);
const customer = { id: 10, code: 'C-10', name: '거래처 10' };

function row(rowId: string, materialId: number | null, overrides: Partial<SalesOrderDetailRow> = {}): SalesOrderDetailRow {
  return { rowId, materialId, materialCode: materialId ? `M-${materialId}` : '', materialName: '', orderQty: 2, unitPrice: 100,
    supplyAmount: 200, vatAmount: 20, totalAmount: 220, deliveryDt: '', shippedQty: 0, lineStatus: '대기', ...overrides };
}

function setup(rows: SalesOrderDetailRow[], overrides: Record<string, unknown> = {}) {
  const commit = vi.fn();
  const onHeaderTaxChange = vi.fn();
  const setError = vi.fn();
  const showWarning = vi.fn();
  const gridRef = { current: { getActiveRows: () => rows } } as never;
  const initial = { gridRef, gridRows: rows, orderDate: '2026-12-08', customer, taxType: 'TAXABLE' as const,
    vatIncludedAt: 'N' as const, orderKey: null as number | null,
    commitRecalculatedRows: commit, onHeaderTaxChange, setError, showWarning, ...overrides };
  const hook = renderHook((props: typeof initial) => useSalesOrderUnitPrice(props), { initialProps: initial });
  return { hook, initial, commit, onHeaderTaxChange, setError, showWarning };
}

describe('useSalesOrderUnitPrice', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fills a found price and recalculates the row amounts', async () => {
    fetchMock.mockResolvedValue({ unitPrice: 1500, currency: 'KRW' });
    const { hook, commit, showWarning } = setup([row('a', 20)]);
    await act(async () => { hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(fetchMock).toHaveBeenCalledWith(20, 10, '2026-12-08');
    const next = commit.mock.calls[0][0] as SalesOrderDetailRow[];
    expect(next[0]).toMatchObject({ unitPrice: 1500, supplyAmount: 3000, vatAmount: 300, totalAmount: 3300 });
    expect(showWarning).not.toHaveBeenCalled();
  });

  it('keeps the entered price when no price is found', async () => {
    fetchMock.mockResolvedValue(null);
    const { hook, commit, showWarning } = setup([row('a', 20)]);
    await act(async () => { hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(commit).not.toHaveBeenCalled();
    expect(showWarning).not.toHaveBeenCalled();
  });

  it('does not fill a foreign-currency price and shows the designated warning', async () => {
    fetchMock.mockResolvedValue({ unitPrice: 5, currency: 'USD' });
    const { hook, commit, showWarning } = setup([row('a', 20)]);
    await act(async () => { hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(commit).not.toHaveBeenCalled();
    expect(showWarning).toHaveBeenCalledWith('외화 단가는 수주에서 사용하지 않습니다. 직접 입력해 주세요');
    expect(FOREIGN_UNIT_PRICE_MESSAGE).toBe('외화 단가는 수주에서 사용하지 않습니다. 직접 입력해 주세요');
  });

  it('does not look up without a customer and warns without a base date', async () => {
    const noCustomer = setup([row('a', 20)], { customer: null });
    await act(async () => { noCustomer.hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(fetchMock).not.toHaveBeenCalled();
    const noDate = setup([row('a', 20)], { orderDate: '' });
    await act(async () => { noDate.hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(noDate.showWarning).toHaveBeenCalledTimes(1);
  });

  it('treats an API error as a non-blocking warning', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { hook, commit, showWarning } = setup([row('a', 20)]);
    await act(async () => { hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(commit).not.toHaveBeenCalled();
    expect(showWarning).toHaveBeenCalledWith(UNIT_PRICE_LOOKUP_FAILED_MESSAGE);
    expect(hook.result.current.priceBusy).toBe(false);
  });

  it('adopts header tax defaults only when the order had no rows before the addition', async () => {
    fetchMock.mockResolvedValue({ unitPrice: 1000, currency: 'KRW', taxType: 'ZERO_RATED', vatIncludedAt: 'N' });
    const first = setup([row('a', 20)]);
    await act(async () => { first.hook.result.current.fillUnitPriceForMaterial('a', 20); });
    expect(first.onHeaderTaxChange).toHaveBeenCalledWith('ZERO_RATED', 'N');
    const replacing = setup([row('a', 20)]);
    await act(async () => { replacing.hook.result.current.fillUnitPriceForMaterial('a', 20, { replacingMaterial: true }); });
    expect(replacing.onHeaderTaxChange).not.toHaveBeenCalled();
    const second = setup([row('a', 21), row('b', 20)]);
    await act(async () => { second.hook.result.current.fillUnitPriceForMaterial('b', 20); });
    expect(second.onHeaderTaxChange).not.toHaveBeenCalled();
  });

  it('re-fetches only rows with a material on customer change and leaves unfound rows unchanged', async () => {
    fetchMock.mockImplementation(async (materialId: number) => (materialId === 1 ? { unitPrice: 700, currency: 'KRW' }
      : materialId === 3 ? { unitPrice: 9, currency: 'USD' } : null));
    const rows = [row('a', 1), row('b', null), row('c', 2), row('d', 3)];
    const { hook, commit, showWarning } = setup(rows);
    await act(async () => { hook.result.current.refreshUnitPricesForCustomer({ id: 11, code: 'C-11', name: '거래처 11' }); });
    expect(fetchMock.mock.calls.map((call) => call[0]).sort()).toEqual([1, 2, 3]);
    expect(fetchMock).toHaveBeenCalledWith(1, 11, '2026-12-08');
    const next = commit.mock.calls[0][0] as SalesOrderDetailRow[];
    expect(next[0].unitPrice).toBe(700);
    expect(next[1]).toBe(rows[1]);
    expect(next[2]).toBe(rows[2]);
    expect(next[3]).toBe(rows[3]);
    const message = showWarning.mock.calls[0][0] as string;
    expect(message).toContain(CUSTOMER_CHANGED_PRICE_MESSAGE);
    expect(message).toContain(FOREIGN_UNIT_PRICE_MESSAGE);
  });

  it('warns instead of silently skipping the re-fetch when the order date is empty', () => {
    const { hook, showWarning } = setup([row('a', 1)], { orderDate: '' });
    act(() => { hook.result.current.refreshUnitPricesForCustomer({ id: 11, code: 'C-11', name: '거래처 11' }); });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(showWarning).toHaveBeenCalledTimes(1);
  });

  it('discards a late response after the order changes or the page unmounts', async () => {
    let resolve!: (value: { unitPrice: number; currency: string }) => void;
    fetchMock.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const switched = setup([row('a', 20)]);
    await act(async () => { switched.hook.result.current.fillUnitPriceForMaterial('a', 20); });
    switched.hook.rerender({ ...switched.initial, orderKey: 999 });
    await act(async () => { resolve({ unitPrice: 1, currency: 'KRW' }); });
    expect(switched.commit).not.toHaveBeenCalled();

    const unmounted = setup([row('a', 20)]);
    await act(async () => { unmounted.hook.result.current.fillUnitPriceForMaterial('a', 20); });
    unmounted.hook.unmount();
    await act(async () => { resolve({ unitPrice: 1, currency: 'KRW' }); });
    expect(unmounted.commit).not.toHaveBeenCalled();
    expect(unmounted.showWarning).not.toHaveBeenCalled();
  });
});

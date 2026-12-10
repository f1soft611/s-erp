import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clampStockQty,
  DEFAULT_STOCK_DECIMAL_RULE,
  formatStockQty,
  parseStockDecimal,
  plainStockQtyText,
} from '../src/shared/components/stock-pick/stockDecimal';
import { useStockDecimalRule } from '../src/shared/components/stock-pick/useStockDecimalRule';
import { fetchGridDecimalPolicy } from '../src/shared/services/gridDecimalPolicy.service';
import { getDecimalColumnContract } from '../src/shared/services/decimalColumnContract';

vi.mock('../src/shared/services/gridDecimalPolicy.service', async (original) => ({
  ...await original<object>(),
  fetchGridDecimalPolicy: vi.fn(),
}));

describe('formatStockQty', () => {
  it.each([
    ['70.000000', '70'],
    ['1.500000', '1.5'],
    ['0.250000', '0.25'],
    ['0.000000', '0'],
    ['120', '120'],
    ['-0.500000', '-0.5'],
  ])('shows %s as %s under the default stock rule (AUTO, 6 places)', (value, expected) => {
    expect(formatStockQty(value)).toBe(expected);
  });
  it('groups the integer part with thousands separators for display only (exact decimal strings)', () => {
    expect(formatStockQty('2900')).toBe('2,900');
    expect(formatStockQty('1234567.500000')).toBe('1,234,567.5');
    expect(formatStockQty('-12345.25')).toBe('-12,345.25');
    expect(formatStockQty('999')).toBe('999');
    expect(formatStockQty('12345678901234567.123456')).toBe('12,345,678,901,234,567.123456');
    expect(formatStockQty('12345.5', { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' })).toBe('12,345.500');
    // 입력칸 값(exact)은 구분 기호 없이 그대로
    expect(formatStockQty('12345.5', DEFAULT_STOCK_DECIMAL_RULE, { exact: true })).toBe('12345.5');
  });
  it('uses the policy places, rounding and trailing zeros', () => {
    expect(formatStockQty('1.5', { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' })).toBe('1.500');
    expect(formatStockQty('1.2345', { places: 3, trailingZeros: 'AUTO', rounding: 'HALF_UP' })).toBe('1.235');
    expect(formatStockQty('1.2341', { places: 3, trailingZeros: 'AUTO', rounding: 'UP' })).toBe('1.235');
    expect(formatStockQty('1.2349', { places: 3, trailingZeros: 'AUTO', rounding: 'DOWN' })).toBe('1.234');
    expect(formatStockQty('7', { places: 0, trailingZeros: 'FIXED', rounding: 'HALF_UP' })).toBe('7');
  });
  it('never rounds an exact input value', () => {
    expect(formatStockQty('1.2345', { places: 2, trailingZeros: 'FIXED', rounding: 'HALF_UP' }, { exact: true })).toBe('1.2345');
    expect(formatStockQty('1.5', { places: 2, trailingZeros: 'FIXED', rounding: 'HALF_UP' }, { exact: true })).toBe('1.50');
  });
  it('keeps empty and unparseable values readable', () => {
    expect(formatStockQty(null)).toBe('-');
    expect(formatStockQty('')).toBe('-');
    expect(formatStockQty('abc')).toBe('abc');
  });
});

describe('clampStockQty', () => {
  it('limits fraction digits to the stock policy places (default 6)', () => {
    expect(clampStockQty('1.123456', '10')).toBe('1.123456');
    expect(clampStockQty('1.1234567', '10')).toBeUndefined();
    expect(clampStockQty('1.12', '10', 2)).toBe('1.12');
    expect(clampStockQty('1.123', '10', 2)).toBeUndefined();
    expect(clampStockQty('3', '10', 0)).toBe('3');
    expect(clampStockQty('3.', '10', 0)).toBeUndefined();
    expect(clampStockQty('11', '10', 0)).toBe('10');
  });
});

describe('useStockDecimalRule', () => {
  beforeEach(() => vi.mocked(fetchGridDecimalPolicy).mockReset());
  it('reads the number rule of the STOCK module policy, not the screen module', async () => {
    vi.mocked(fetchGridDecimalPolicy).mockResolvedValue({
      SALES: { number: { places: 0, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
        decimal: { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' }, currency: { places: 3, trailingZeros: 'FIXED', rounding: 'HALF_UP' } },
      STOCK: { number: { places: 4, trailingZeros: 'AUTO', rounding: 'DOWN' },
        decimal: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' }, currency: { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' } },
    });
    const { result } = renderHook(() => useStockDecimalRule());
    await waitFor(() => expect(result.current).toEqual({ places: 4, trailingZeros: 'AUTO', rounding: 'DOWN' }));
  });
  it('falls back to the default stock rule when the policy is missing', async () => {
    vi.mocked(fetchGridDecimalPolicy).mockResolvedValue({});
    const { result } = renderHook(() => useStockDecimalRule());
    await waitFor(() => expect(fetchGridDecimalPolicy).toHaveBeenCalled());
    expect(result.current).toEqual(DEFAULT_STOCK_DECIMAL_RULE);
  });
});

describe('stock-linked quantity contract', () => {
  it('declares delivery quantity as a number column like stock quantities', () => {
    expect(getDecimalColumnContract('sales.delivery').deliveryQty.type).toBe('number');
    expect(getDecimalColumnContract('materials.stockStatus').stockQty.type).toBe('number');
    expect(getDecimalColumnContract('materials.stockOpening').openingQty.type).toBe('number');
  });
});

describe('plainStockQtyText', () => {
  it.each([
    [1e-7, '0.0000001'],
    [1.5e-7, '0.00000015'],
    [1e21, '1000000000000000000000'],
    [1.25e22, '12500000000000000000000'],
    [-2e-7, '-0.0000002'],
    [0.5, '0.5'],
    [120, '120'],
    ['1e-7', '0.0000001'],
    ['70.5', '70.5'],
    [null, ''],
  ])('writes %s as %s', (value, expected) => {
    expect(plainStockQtyText(value as number | string | null)).toBe(expected);
  });

  it('gives exponent-notation numbers a parseable exact decimal', () => {
    expect(parseStockDecimal(plainStockQtyText(1e-7))).toEqual({ digits: 1n, scale: 7 });
    expect(plainStockQtyText(Number.NaN)).toBe('');
  });
});

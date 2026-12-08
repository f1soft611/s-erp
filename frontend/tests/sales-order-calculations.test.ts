import { describe, expect, it } from 'vitest';
import {
  calculateExactSalesAmounts,
  calculateSalesOrderAmounts,
  formatSalesOrderAmount,
  sumSalesOrderAmounts,
} from '../src/pages/sales/order/create/data/salesOrderAmounts';

it('calculates from unrounded inputs with the configured decimal rounding rule', () => {
  expect(calculateSalesOrderAmounts(1.234, 1.235, { places: 3, rounding: 'DOWN' }))
    .toEqual({ supplyAmount: 1.523, vatAmount: 0.152, totalAmount: 1.675 });
  expect(calculateSalesOrderAmounts(1.234, 1.235, { places: 3, rounding: 'UP' }))
    .toEqual({ supplyAmount: 1.524, vatAmount: 0.153, totalAmount: 1.677 });
  expect(calculateSalesOrderAmounts(1, 1.234567, { places: 6, rounding: 'HALF_UP' }))
    .toEqual({ supplyAmount: 1.234567, vatAmount: 0.123457, totalAmount: 1.358024 });
  expect(calculateSalesOrderAmounts(1, 1234567890123.123, { places: 6, rounding: 'DOWN' }))
    .toEqual({ supplyAmount: 1234567890123.123, vatAmount: 123456789012.3123, totalAmount: 1358024679135.4353 });
});

it('formats order totals with the policy precision instead of always using two places', () => {
  expect(formatSalesOrderAmount(1.234, { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' })).toBe('1.234');
  expect(formatSalesOrderAmount(1.2, { places: 3, rounding: 'DOWN', trailingZeros: 'AUTO' })).toBe('1.2');
});

it('does not format with a hard-coded two places when no policy rule is available', () => {
  expect(formatSalesOrderAmount('1.2345', undefined)).toBe('-');
  expect(formatSalesOrderAmount(1.2345, undefined)).toBe('-');
});

describe('sales order amount calculations', () => {
  it('rounds supply and 10 percent VAT to two decimal places', () => {
    expect(calculateSalesOrderAmounts(3, 10.25)).toEqual({
      supplyAmount: 30.75,
      vatAmount: 3.08,
      totalAmount: 33.83,
    });
  });

  it('rounds half-cent supply amounts consistently for decimal inputs', () => {
    expect(calculateSalesOrderAmounts(401.5, 0.01)).toEqual({
      supplyAmount: 4.02,
      vatAmount: 0.4,
      totalAmount: 4.42,
    });
  });

  it('sums line amounts without recalculating manually overridden VAT', () => {
    expect(
      sumSalesOrderAmounts([
        { supplyAmount: 30.75, vatAmount: 2.5, totalAmount: 33.25 },
        { supplyAmount: 10, vatAmount: 1, totalAmount: 11 },
      ]),
    ).toEqual({
      supplyAmount: 40.75,
      vatAmount: 3.5,
      totalAmount: 44.25,
    });
  });

  it('rejects non-finite and negative inputs instead of producing invalid amounts', () => {
    expect(() => calculateSalesOrderAmounts(Number.POSITIVE_INFINITY, 10)).toThrow(
      '주문수량과 단가는 0 이상의 유한한 숫자여야 합니다.',
    );
    expect(() => calculateSalesOrderAmounts(1, -1)).toThrow(
      '주문수량과 단가는 0 이상의 유한한 숫자여야 합니다.',
    );
    expect(() => calculateSalesOrderAmounts(Number.MAX_VALUE, 2)).toThrow(
      '계산된 공급가 계산 결과가 지원 범위를 초과했습니다.',
    );
  });
});

describe('sales order tax type and VAT-included amounts', () => {
  const rule = { places: 2, rounding: 'HALF_UP', trailingZeros: 'FIXED' } as const;

  it('keeps the default parameters identical to the previous fixed 10 percent calculation', () => {
    expect(calculateSalesOrderAmounts(3, 10.25, undefined, undefined, 'TAXABLE', false))
      .toEqual(calculateSalesOrderAmounts(3, 10.25));
    expect(calculateExactSalesAmounts('3', '10.25', rule))
      .toEqual(calculateExactSalesAmounts('3', '10.25', rule, undefined, 'TAXABLE', false));
    expect(calculateExactSalesAmounts('100', '10', rule))
      .toEqual({ supplyAmount: '1000.00', vatAmount: '100.00', totalAmount: '1100.00' });
  });

  it('taxable and VAT-excluded: supply, 10 percent VAT, total', () => {
    expect(calculateSalesOrderAmounts(100, 10, undefined, undefined, 'TAXABLE', false))
      .toEqual({ supplyAmount: 1000, vatAmount: 100, totalAmount: 1100 });
    expect(calculateSalesOrderAmounts(100, 10, rule, undefined, 'TAXABLE', false))
      .toEqual({ supplyAmount: 1000, vatAmount: 100, totalAmount: 1100 });
  });

  it('taxable and VAT-included: splits the gross amount under the currency rule', () => {
    const expected = { supplyAmount: 909.09, vatAmount: 90.91, totalAmount: 1000 };
    expect(calculateSalesOrderAmounts(100, 10, undefined, undefined, 'TAXABLE', true)).toEqual(expected);
    expect(calculateSalesOrderAmounts(100, 10, rule, undefined, 'TAXABLE', true)).toEqual(expected);
    expect(calculateExactSalesAmounts('100', '10', rule, undefined, 'TAXABLE', true))
      .toEqual({ supplyAmount: '909.09', vatAmount: '90.91', totalAmount: '1000.00' });
    expect(calculateExactSalesAmounts('3', '10.25', rule, undefined, 'TAXABLE', true))
      .toEqual({ supplyAmount: '27.95', vatAmount: '2.80', totalAmount: '30.75' });
  });

  it('zero-rated and exempt have no VAT and cannot be VAT-included', () => {
    for (const taxType of ['ZERO_RATED', 'EXEMPT'] as const) {
      expect(calculateSalesOrderAmounts(100, 10, undefined, undefined, taxType, false))
        .toEqual({ supplyAmount: 1000, vatAmount: 0, totalAmount: 1000 });
      expect(calculateSalesOrderAmounts(100, 10, rule, undefined, taxType, false))
        .toEqual({ supplyAmount: 1000, vatAmount: 0, totalAmount: 1000 });
      expect(calculateExactSalesAmounts('100', '10', rule, undefined, taxType, false))
        .toEqual({ supplyAmount: '1000.00', vatAmount: '0.00', totalAmount: '1000.00' });
      expect(() => calculateSalesOrderAmounts(100, 10, rule, undefined, taxType, true)).toThrow();
      expect(() => calculateExactSalesAmounts('100', '10', rule, undefined, taxType, true)).toThrow();
    }
  });

  it('uses a manual VAT override for taxable rows and recomputes the total', () => {
    expect(calculateExactSalesAmounts('100', '10', rule, undefined, 'TAXABLE', true, '80.00'))
      .toEqual({ supplyAmount: '909.09', vatAmount: '80.00', totalAmount: '989.09' });
  });
});

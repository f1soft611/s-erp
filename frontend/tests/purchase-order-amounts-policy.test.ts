import { describe, expect, it } from 'vitest';
import {
  calculateOrderAmounts,
  resolvePurchaseAmountRules,
  sumOrderAmounts,
} from '../src/pages/materials/order/create/data/purchaseOrderAmounts';
import type { GridDecimalModuleRule } from '../src/shared/services/gridDecimalPolicy.service';

const policy = (currency: number): GridDecimalModuleRule => ({
  number: { places: 0, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
  decimal: { places: 2, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
  currency: { places: currency, trailingZeros: 'FIXED', rounding: 'HALF_UP' },
});

describe('구매자재 금액 계산은 정책 currency 규칙을 따른다', () => {
  it('정책이 없으면 규칙을 만들지 않는다', () => {
    expect(resolvePurchaseAmountRules(undefined, 'materials.order')).toBeUndefined();
  });

  it('금액 2자리 정책: 기존 계산과 같다', () => {
    const rules = resolvePurchaseAmountRules(policy(2), 'materials.order');
    expect(calculateOrderAmounts(3, 1200.5, 'TAXABLE', false, null, rules))
      .toEqual({ supplyAmt: 3601.5, vatAmt: 360.15, totalAmt: 3961.65 });
    expect(calculateOrderAmounts(1, 100, 'TAXABLE', true, null, resolvePurchaseAmountRules(policy(2), 'materials.arrival')))
      .toEqual({ supplyAmt: 90.91, vatAmt: 9.09, totalAmt: 100 });
  });

  it('금액 0자리 정책: 공급가·세액·합계가 정수로 반올림된다', () => {
    const rules = resolvePurchaseAmountRules(policy(0), 'materials.receipt');
    expect(calculateOrderAmounts(3, 1200.5, 'TAXABLE', false, null, rules))
      .toEqual({ supplyAmt: 3602, vatAmt: 360, totalAmt: 3962 });
    expect(calculateOrderAmounts(1, 100, 'TAXABLE', true, null, rules))
      .toEqual({ supplyAmt: 91, vatAmt: 9, totalAmt: 100 });
  });

  it('금액 3자리 정책: 3자리까지 계산한다', () => {
    const rules = resolvePurchaseAmountRules(policy(3), 'materials.order');
    expect(calculateOrderAmounts(1, 100.1234, 'TAXABLE', false, null, rules))
      .toEqual({ supplyAmt: 100.123, vatAmt: 10.012, totalAmt: 110.135 });
  });

  it('합계도 정책 자릿수로 더한다', () => {
    const rules = resolvePurchaseAmountRules(policy(0), 'materials.order');
    expect(sumOrderAmounts([
      { supplyAmt: 3602, vatAmt: 360, totalAmt: 3962 },
      { supplyAmt: 91, vatAmt: 9, totalAmt: 100 },
    ], rules)).toEqual({ supplyAmt: 3693, vatAmt: 369, totalAmt: 4062 });
  });
});

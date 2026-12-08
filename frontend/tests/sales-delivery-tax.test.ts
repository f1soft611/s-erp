import { describe, expect, it } from 'vitest';
import {
  buildDeliveryPayload, deliveryAmounts, deliveryForm, deliveryTaxLabel, recalculateDeliveryRow, sourceOrderForm, validateDelivery,
} from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import type { DeliveryItem, SourceOrderRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

const policy = {
  number: { places: 3, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
  decimal: { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' },
  currency: { places: 2, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
} as const;
const rule = policy.currency;

const source: SourceOrderRow = {
  salesOrderId: 7, salesOrderDetailId: 70, salesDeliveryPlanDetailId: 700, orderNo: 'SO-7', orderDt: '2026-11-04',
  customerId: 10, customerCode: 'C10', deliveryPlace: '창고', customerName: '거래처', planNo: 'DP-1', planDt: '2026-11-08',
  deliveryMethod: '택배', lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
  orderQty: '10', shippedQty: '0', plannedQty: '1', deliveredQty: '0', remainingQty: '1', unitPrice: '100',
};

describe('납품 부가세 - 원천 수주 설정 따르기', () => {
  it('영세 행은 세액 0', () => {
    const form = sourceOrderForm([{ ...source, taxType: 'ZERO_RATED', vatIncludedAt: 'N' }], '2026-12-08', rule, policy);
    expect(form.details[0]).toMatchObject({ supplyAmt: '100.00', vatAmt: '0.00', totalAmt: '100.00', taxType: 'ZERO_RATED' });
    expect(validateDelivery(form, policy)).toBe('');
  });
  it('과세 포함 100은 공급가 90.91 / 세액 9.09 / 합계 100.00', () => {
    const form = sourceOrderForm([{ ...source, taxType: 'TAXABLE', vatIncludedAt: 'Y' }], '2026-12-08', rule, policy);
    expect(form.details[0]).toMatchObject({ supplyAmt: '90.91', vatAmt: '9.09', totalAmt: '100.00', vatIncludedAt: 'Y' });
    expect(validateDelivery(form, policy)).toBe('');
  });
  it('여러 수주를 묶으면 행마다 자기 수주 설정을 쓴다', () => {
    const form = sourceOrderForm([
      { ...source, taxType: 'TAXABLE', vatIncludedAt: 'N' },
      { ...source, salesOrderId: 8, salesOrderDetailId: 80, salesDeliveryPlanDetailId: 800, orderNo: 'SO-8', taxType: 'EXEMPT', vatIncludedAt: 'N' },
      { ...source, salesOrderId: 9, salesOrderDetailId: 90, salesDeliveryPlanDetailId: 900, orderNo: 'SO-9', taxType: 'TAXABLE', vatIncludedAt: 'Y' },
    ], '2026-12-08', rule, policy);
    expect(form.details.map((row) => row.vatAmt)).toEqual(['10.00', '0.00', '9.09']);
    expect(form.details.map((row) => row.totalAmt)).toEqual(['110.00', '100.00', '100.00']);
  });
  it('설정이 없는 응답은 과세 미포함으로 본다', () => {
    const form = sourceOrderForm([source], '2026-12-08', rule, policy);
    expect(form.details[0]).toMatchObject({ vatAmt: '10.00', totalAmt: '110.00' });
    expect(deliveryAmounts('1', '100', undefined, rule, policy)).toEqual({ supplyAmt: '100.00', vatAmt: '10.00', totalAmt: '110.00' });
  });
  it('직납품 숫자 계산(정책 없음)은 기존과 같다', () => {
    expect(deliveryAmounts(6, 100)).toEqual({ supplyAmt: 600, vatAmt: 60, totalAmt: 660 });
  });
  it('정책이 없어도 포함·영세를 같은 규칙으로 계산한다', () => {
    expect(deliveryAmounts(1, 100, undefined, undefined, undefined, { taxType: 'TAXABLE', vatIncluded: true }))
      .toEqual({ supplyAmt: 90.91, vatAmt: 9.09, totalAmt: 100 });
    expect(deliveryAmounts(1, 100, undefined, undefined, undefined, { taxType: 'EXEMPT', vatIncluded: false }))
      .toEqual({ supplyAmt: 100, vatAmt: 0, totalAmt: 100 });
  });
  it('수량 변경 재계산은 행 설정을 유지하고 직접 수정 표시를 푼다', () => {
    const form = sourceOrderForm([{ ...source, taxType: 'TAXABLE', vatIncludedAt: 'Y' }], '2026-12-08', rule, policy);
    const patch = recalculateDeliveryRow({ ...form.details[0], vatManual: true }, { deliveryQty: '2' }, rule, policy);
    expect(patch).toMatchObject({ deliveryQty: '2', supplyAmt: '181.82', vatAmt: '18.18', totalAmt: '200.00', vatManual: false });
  });
  it('과세 행 세액 직접 수정은 표시하고 영세·면세 행은 무시한다', () => {
    const taxable = sourceOrderForm([source], '2026-12-08', rule, policy).details[0];
    expect(recalculateDeliveryRow(taxable, { vatAmt: '5' }, rule, policy))
      .toMatchObject({ vatAmt: '5', totalAmt: '105.00', vatManual: true });
    const zero = sourceOrderForm([{ ...source, taxType: 'ZERO_RATED' }], '2026-12-08', rule, policy).details[0];
    expect(recalculateDeliveryRow(zero, { vatAmt: '5' }, rule, policy))
      .toMatchObject({ vatAmt: '0.00', totalAmt: '100.00', vatManual: false });
  });
  it('payload는 직접 수정한 행만 vatAmt를 보낸다', () => {
    const form = sourceOrderForm([source, { ...source, salesOrderDetailId: 71, salesDeliveryPlanDetailId: 701 }], '2026-12-08', rule, policy);
    form.details[1] = { ...form.details[1], vatAmt: '5', totalAmt: '105.00', vatManual: true };
    const details = buildDeliveryPayload(form, policy).details;
    expect(details[0]).not.toHaveProperty('vatAmt');
    expect(details[1]).toHaveProperty('vatAmt', '5');
  });
  it('검증은 영세 행에 세액이 있으면 막는다', () => {
    const form = sourceOrderForm([{ ...source, taxType: 'ZERO_RATED' }], '2026-12-08', rule, policy);
    form.details[0] = { ...form.details[0], vatAmt: '10.00', totalAmt: '110.00' };
    expect(validateDelivery(form, policy)).toContain('재계산');
  });
  it('부가세 표시 문구', () => {
    expect(deliveryTaxLabel('TAXABLE', 'Y')).toBe('과세 포함');
    expect(deliveryTaxLabel('TAXABLE', 'N')).toBe('과세 미포함');
    expect(deliveryTaxLabel('ZERO_RATED', 'N')).toBe('영세');
    expect(deliveryTaxLabel('EXEMPT', 'N')).toBe('면세');
    expect(deliveryTaxLabel(undefined, undefined)).toBe('과세 미포함');
  });
  describe('불러온 납품 재저장', () => {
    const loaded = (taxType: string, vatIncludedAt: string, vatAmt: string, supplyAmt: string, totalAmt: string, qty = '10', price = '100'): DeliveryItem => ({
      salesDeliveryId: 1, deliveryNo: 'D-1', deliveryDt: '2026-12-08', deliveryType: 'ORDER', customerId: 10, customerCode: 'C10',
      customerName: '거래처', salesOrderId: 7, orderNo: 'SO-7', deliveryPlace: null, deliveryMethod: null, remark: null, totalAmt,
      details: [{ salesDeliveryDetailId: 5, lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
        salesOrderId: 7, salesOrderDetailId: 70, salesDeliveryPlanDetailId: 700, deliveryQty: qty, unitPrice: price,
        supplyAmt, vatAmt, totalAmt, taxType, vatIncludedAt }],
    });
    it('저장 세액이 계산값과 같으면 vatManual false이고 vatAmt를 보내지 않는다', () => {
      const form = deliveryForm(loaded('TAXABLE', 'N', '100.00', '1000.00', '1100.00'), rule, policy);
      expect(form.details[0].vatManual).toBe(false);
      expect(buildDeliveryPayload(form, policy).details[0]).not.toHaveProperty('vatAmt');
    });
    it('미포함 과세 행에 저장된 수동 세액은 다시 보낸다', () => {
      const form = deliveryForm(loaded('TAXABLE', 'N', '95.00', '1000.00', '1095.00'), rule, policy);
      expect(form.details[0].vatManual).toBe(true);
      expect(buildDeliveryPayload(form, policy).details[0]).toHaveProperty('vatAmt', '95.00');
      expect(validateDelivery(form, policy)).toBe('');
    });
    it('포함 과세 행도 같다', () => {
      const same = deliveryForm(loaded('TAXABLE', 'Y', '90.91', '909.09', '1000.00'), rule, policy);
      expect(same.details[0].vatManual).toBe(false);
      const edited = deliveryForm(loaded('TAXABLE', 'Y', '80.00', '909.09', '989.09'), rule, policy);
      expect(edited.details[0].vatManual).toBe(true);
      expect(buildDeliveryPayload(edited, policy).details[0]).toHaveProperty('vatAmt', '80.00');
    });
    it('영세 행은 항상 false이고 vatAmt를 보내지 않는다', () => {
      const form = deliveryForm(loaded('ZERO_RATED', 'N', '0.00', '1000.00', '1000.00'), rule, policy);
      expect(form.details[0].vatManual).toBe(false);
      expect(buildDeliveryPayload(form, policy).details[0]).not.toHaveProperty('vatAmt');
    });
    it('불러온 뒤 수량을 바꾸면 manual이 풀리고 재계산한다', () => {
      const form = deliveryForm(loaded('TAXABLE', 'N', '95.00', '1000.00', '1095.00'), rule, policy);
      const patch = recalculateDeliveryRow(form.details[0], { deliveryQty: '20' }, rule, policy);
      expect(patch).toMatchObject({ supplyAmt: '2000.00', vatAmt: '200.00', totalAmt: '2200.00', vatManual: false });
    });
  });
});

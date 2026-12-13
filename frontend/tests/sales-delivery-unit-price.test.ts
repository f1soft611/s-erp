import { describe, expect, it, vi } from 'vitest';
import {
  buildDeliveryPayload, deliveryAmounts, deliveryForm, newDeliveryRow, recalculateDeliveryRow, sourceOrderForm, validateDelivery,
} from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import type { DeliveryForm, DeliveryItem, SourceOrderRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: vi.fn(), apiGetWithExactDecimals: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
  apiPostWithExactDecimals: vi.fn(), apiPutWithExactDecimals: vi.fn(),
}));

const source: SourceOrderRow = {
  salesOrderId: 7, salesOrderDetailId: 70, salesDeliveryPlanDetailId: 700, orderNo: 'SO-7', orderDt: '2026-11-04',
  customerId: 10, customerCode: 'C10', deliveryPlace: '창고', customerName: '거래처', planNo: 'DP-1', planDt: '2026-11-08',
  deliveryMethod: '택배', lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
  orderQty: 10, shippedQty: 4, plannedQty: 6, deliveredQty: 0, remainingQty: 6, unitPrice: 100,
};
const direct = (unitPrice: number | string | null | undefined): DeliveryForm => {
  const base = sourceOrderForm([source], '2026-11-04');
  return { ...base, deliveryType: 'DIRECT', details: [{ ...base.details[0], unitPrice: unitPrice as number | string }] };
};
const policy = {
  number: { places: 3, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
  decimal: { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' },
  currency: { places: 2, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
} as const;

describe('delivery unit price (방안 A)', () => {
  it('starts a new row with an empty unit price', () => {
    expect(newDeliveryRow().unitPrice).toBe('');
  });
  it('blocks save when an active row price is empty, but accepts a typed 0', () => {
    for (const blank of ['', '  ', null, undefined]) {
      expect(validateDelivery(direct(blank))).toBe('단가를 입력해 주세요.');
      expect(validateDelivery(direct(blank), policy)).toBe('단가를 입력해 주세요.');
    }
    expect(validateDelivery(direct(0))).toBe('');
    const zero = direct('0');
    const amounts = deliveryAmounts('6', '0', undefined, policy.currency, policy);
    expect(validateDelivery({ ...zero, details: [{ ...zero.details[0], deliveryQty: '6', ...amounts }] }, policy)).toBe('');
  });
  it('keeps the range/digits message for non-empty values', () => {
    expect(validateDelivery(direct('1.2345'), policy)).toBe('단가의 자릿수와 범위를 확인해 주세요.');
  });
  it('sends a typed 0 and never turns an empty price into 0 in the payload', () => {
    expect(buildDeliveryPayload(direct(0)).details[0].unitPrice).toBe(0);
    expect(() => buildDeliveryPayload(direct(''))).toThrow('단가');
    expect(() => buildDeliveryPayload(direct(undefined))).toThrow('단가');
  });
  it('treats an empty price as 0 for amounts without writing 0 back', () => {
    expect(deliveryAmounts(3, '')).toMatchObject({ supplyAmt: 0, totalAmt: 0 });
    expect(deliveryAmounts('3', '', undefined, policy.currency)).toMatchObject({ supplyAmt: '0.00' });
    const row = { ...newDeliveryRow(), deliveryQty: 3 };
    expect(recalculateDeliveryRow(row, { unitPrice: '' }).unitPrice).toBe('');
    expect(recalculateDeliveryRow(row, { deliveryQty: 4 }).unitPrice).toBeUndefined();
  });
  it('keeps source order price and loaded price (including 0)', () => {
    expect(sourceOrderForm([source], '2026-11-04').details[0].unitPrice).toBe(100);
    expect(sourceOrderForm([{ ...source, unitPrice: 0 }], '2026-11-04').details[0].unitPrice).toBe(0);
    const item = { salesDeliveryId: 3, deliveryDt: '2026-11-04', deliveryType: 'DIRECT', customerId: 10, salesOrderId: null,
      details: [{ salesDeliveryDetailId: 1, materialId: 20, deliveryQty: 1, unitPrice: 0, supplyAmt: 0, vatAmt: 0, totalAmt: 0 }] } as unknown as DeliveryItem;
    expect(deliveryForm(item).details[0].unitPrice).toBe(0);
    expect(validateDelivery({ ...deliveryForm(item), customerId: 10 })).not.toBe('단가를 입력해 주세요.');
  });
});

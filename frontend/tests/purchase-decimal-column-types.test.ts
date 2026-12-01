import { describe, expect, it } from 'vitest';
import { createPurchaseArrivalStatusColumns } from '../src/pages/materials/arrival/status/data/purchaseArrivalStatusColumns';
import { createPurchaseOrderStatusColumns } from '../src/pages/materials/order/status/data/purchaseOrderStatusColumns';
import { createPurchaseReceiptStatusColumns } from '../src/pages/materials/receipt/status/data/purchaseReceiptStatusColumns';
import { createPurchaseRequestStatusColumns } from '../src/pages/materials/request/status/data/purchaseRequestStatusColumns';
import { createQualityInspectionStatusColumns } from '../src/pages/quality/inspect/status/data/qualityInspectionStatusColumns';
import { createPurchaseOutboundStatusColumns } from '../src/pages/materials/outbound/status/data/purchaseOutboundStatusColumns';

type AnyColumn = { field: unknown; type?: string; decimalPlaces?: number; decimal?: object };

/** 구매자재·품질 종류 배정: 수량·잔량·순번·건수=number, 단가·합격률=decimal, 금액·합계=currency (20261127_001). */
const typeOf = (columns: unknown, field: string) =>
  (columns as AnyColumn[]).find((column) => column.field === field)?.type;

describe('구매자재·품질 소수점 종류 배정', () => {
  it('구매요청 현황: 수량은 number', () => {
    const columns = createPurchaseRequestStatusColumns();
    expect(typeOf(columns, 'requestQty')).toBe('number');
    expect(typeOf(columns, 'confirmQty')).toBe('number');
    expect(typeOf(columns, 'lineNo')).toBe('number');
  });

  it.each([
    ['발주 현황', () => createPurchaseOrderStatusColumns(), ['orderQty', 'arrivedQty', 'remainQty']],
    ['가입고 현황', () => createPurchaseArrivalStatusColumns(), ['orderQty', 'arrivalQty']],
    ['입고 현황', () => createPurchaseReceiptStatusColumns(), ['receiptQty']],
  ])('%s: 수량 number, 단가 decimal, 금액 currency', (_name, create, quantities) => {
    const columns = create();
    quantities.forEach((field) => expect(typeOf(columns, field), field).toBe('number'));
    expect(typeOf(columns, 'unitPrice')).toBe('decimal');
    ['supplyAmt', 'vatAmt', 'totalAmt'].forEach((field) => expect(typeOf(columns, field), field).toBe('currency'));
    expect(typeOf(columns, 'lineNo')).toBe('number');
  });

  it('출고 현황: 요청량·출고량·미출고량은 number', () => {
    const columns = createPurchaseOutboundStatusColumns();
    ['requestQty', 'outboundQty', 'remainQty'].forEach((field) => expect(typeOf(columns, field), field).toBe('number'));
  });

  it('수입검사 현황: 수량 number, 합격률 decimal이며 자릿수를 직접 지정하지 않는다', () => {
    const columns = createQualityInspectionStatusColumns();
    ['arrivalQty', 'inspectQty', 'passQty', 'failQty'].forEach((field) => expect(typeOf(columns, field), field).toBe('number'));
    expect(typeOf(columns, 'passRate')).toBe('decimal');
    expect((columns as unknown as AnyColumn[]).find((column) => column.field === 'passRate')?.decimalPlaces).toBeUndefined();
  });
});

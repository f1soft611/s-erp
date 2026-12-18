import { describe, expect, it } from 'vitest';
import {
  buildDailyTotals, buildItemTimelineRows, buildSupplierTimelineRows, chipText, daysBetween, eventColor, formatQty,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 50, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('purchaseCalendarView', () => {
  it('formatQty는 천단위 구분기호를 붙인다', () => {
    expect(formatQty(1234)).toBe('1,234');
    expect(formatQty('0')).toBe('0');
  });

  it('daysBetween은 시작~끝(포함) 날짜 문자열을 돌려준다', () => {
    expect(daysBetween('2026-12-01', '2026-12-03')).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
  });

  it('eventColor 우선순위: 지연 > 마감완료 > 입고완료 > 진행중 > 대기(다섯 색이 모두 다르다)', () => {
    const late = eventColor(event({ late: true, closingStatus: 'DONE' }));
    const closed = eventColor(event({ closingStatus: 'DONE' }));
    const done = eventColor(event({ receiptStatus: 'DONE' }));
    const partial = eventColor(event({ arrivalStatus: 'PARTIAL' }));
    const planned = eventColor(event({}));
    const distinct = new Set([late.bg, closed.bg, done.bg, partial.bg, planned.bg]);
    expect(distinct.size).toBe(5);
  });

  it('chipText는 부분입고면 입고/발주 수량을 같이 보여준다', () => {
    expect(chipText(event({ receiptStatus: 'PARTIAL', receivedQty: 40, orderQty: 100 }))).toContain('40');
    expect(chipText(event({ receiptStatus: 'PARTIAL', receivedQty: 40, orderQty: 100 }))).toContain('100');
  });

  it('buildDailyTotals는 일자별 발주수량 합계를 낸다', () => {
    const days = ['2026-12-10', '2026-12-11'];
    const totals = buildDailyTotals([event({ eventDate: '2026-12-10', orderQty: 30 }), event({ eventDate: '2026-12-10', orderQty: 20 })], days);
    expect(totals['2026-12-10']).toBe(50);
    expect(totals['2026-12-11']).toBe(0);
  });

  it('buildSupplierTimelineRows는 구매처별로 행을 묶는다', () => {
    const days = ['2026-12-10'];
    const rows = buildSupplierTimelineRows(
      [event({ supplierId: 1, supplierName: '거래처A' }), event({ supplierId: 2, supplierName: '거래처B' })], days,
    );
    expect(rows.map((r) => r.supplierName).sort()).toEqual(['거래처A', '거래처B']);
  });

  it('buildItemTimelineRows는 품목별로 행을 묶고 현재고를 함께 보여준다', () => {
    const days = ['2026-12-10'];
    const rows = buildItemTimelineRows([event({ materialId: 9, materialName: '품목Z', onhandQty: 77 })], days);
    expect(rows[0].materialName).toBe('품목Z');
    expect(rows[0].onhandQty).toBe(77);
  });
});

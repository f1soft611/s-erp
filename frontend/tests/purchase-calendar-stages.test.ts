import { describe, expect, it } from 'vitest';
import { progress, stageView } from '../src/pages/materials/purchase-calendar/data/purchaseCalendarStages';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-20',
    supplierId: 1, supplierName: '거래처', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('purchaseCalendarStages', () => {
  it('5단계 라벨 순서는 발주-가입고-검사-입고-마감이다', () => {
    const steps = progress(event({}));
    expect(steps.map((s) => s.label)).toEqual(['발주', '가입고', '검사', '입고', '마감']);
    expect(steps[0].state).toBe('done');
  });

  it('무검사 라인이 가입고완료면 검사 단계 라벨을 무검사로 바꾼다', () => {
    const steps = progress(event({ inspectAt: 'N', arrivalStatus: 'DONE', inspectionStatus: 'DONE' }));
    expect(steps[2].state).toBe('done');
    expect(steps[2].displayOverride).toBe('무검사');
  });

  it('무검사 라인이 가입고 일부면 검사 단계는 무검사 라벨을 쓰지 않는다(아직 완료가 아니므로)', () => {
    const steps = progress(event({ inspectAt: 'N', arrivalStatus: 'PARTIAL', inspectionStatus: 'PARTIAL' }));
    expect(steps[2].displayOverride).toBeUndefined();
  });

  it('검사필요 라인은 무검사 라벨을 쓰지 않는다', () => {
    const steps = progress(event({ inspectAt: 'Y', arrivalStatus: 'DONE', inspectionStatus: 'DONE' }));
    expect(steps[2].displayOverride).toBeUndefined();
  });

  it('stageView는 일부 진행 중인 마지막 단계를 현재 단계로 본다', () => {
    const steps = progress(event({ arrivalStatus: 'DONE', inspectionStatus: 'PARTIAL' }));
    const { current, doneCount } = stageView(steps);
    expect(current).toBe(2);
    expect(doneCount).toBe(2);
  });
});

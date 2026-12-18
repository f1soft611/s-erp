import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarCalendarView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarCalendarView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarCalendarView', () => {
  it('범례 5개(발주대기/진행중/입고완료/마감완료/지연)를 보여준다', () => {
    render(<PurchaseCalendarCalendarView events={[event({})]} rangeStart="2026-12-01" rangeEnd="2026-12-31"
      initialDate="2026-12-15" initialViewType="dayGridMonth" onViewChange={vi.fn()} onSelect={vi.fn()} onRangeChange={vi.fn()} />);
    expect(screen.getByRole('list', { name: '범례' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });
});

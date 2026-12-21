import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarItemTimelineView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarItemTimelineView';
import { PurchaseCalendarSupplierTimelineView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarSupplierTimelineView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 55, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarSupplierTimelineView', () => {
  it('구매처명 행 머리글과 날짜 셀에 칩을 보여준다', () => {
    render(<PurchaseCalendarSupplierTimelineView events={[event({})]} startDate="2026-12-10" endDate="2026-12-11" onSelect={vi.fn()} />);
    const cell = document.querySelector('td[data-customer="1"][data-date="2026-12-10"]');
    expect(cell).not.toBeNull();
    expect(within(cell as HTMLElement).getByRole('button')).toHaveTextContent('품목A');
  });
});

describe('PurchaseCalendarItemTimelineView', () => {
  it('품목명·현재고 행 머리글과 날짜 셀에 칩을 보여준다', () => {
    render(<PurchaseCalendarItemTimelineView events={[event({})]} startDate="2026-12-10" endDate="2026-12-11" onSelect={vi.fn()} />);
    expect(screen.getByText(/현재고 55/)).toBeInTheDocument();
    const cell = document.querySelector('td[data-item="1"][data-date="2026-12-10"]');
    expect(within(cell as HTMLElement).getByRole('button')).toHaveTextContent('거래처A');
  });
});

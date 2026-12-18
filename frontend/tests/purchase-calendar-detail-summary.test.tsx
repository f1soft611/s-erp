import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarDetailSummary } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailSummary';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 40,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 60,
    arrivalStatus: 'PARTIAL', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarDetailSummary', () => {
  it('발주/가입고/잔량 수량 3칸을 보여준다', () => {
    render(<PurchaseCalendarDetailSummary selected={event({})} />);
    expect(screen.getByTestId('qty-order')).toHaveTextContent('100');
    expect(screen.getByTestId('qty-arrived')).toHaveTextContent('40');
    expect(screen.getByTestId('qty-remain')).toHaveTextContent('60');
  });

  it('구매처·발주번호·납기일·품목 정보를 보여준다', () => {
    render(<PurchaseCalendarDetailSummary selected={event({})} />);
    expect(screen.getByText('거래처A')).toBeInTheDocument();
    expect(screen.getByText('PO-1')).toBeInTheDocument();
    expect(screen.getByText('품목A (M1)')).toBeInTheDocument();
  });
});

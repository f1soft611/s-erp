import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarDetailHeader } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailHeader';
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

describe('PurchaseCalendarDetailHeader', () => {
  it('작성자 이름과 등록일시를 보여준다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({})} author={{ createdByName: '박전기', createdAt: '2026-12-01 10:00' }} />);
    expect(screen.getByText('박전기')).toBeInTheDocument();
    expect(screen.getByText(/2026-12-01 10:00/)).toBeInTheDocument();
  });

  it('지연 라인은 지연 배지를 보여준다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({ late: true })} author={null} />);
    expect(screen.getByText('지연')).toBeInTheDocument();
  });

  it('읽기 전용이라 수정·삭제 버튼이 없다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({})} author={null} />);
    expect(screen.queryByRole('button', { name: /저장|수정|삭제/ })).toBeNull();
  });
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarDetailPanel } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailPanel';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';
import type { MenuTreeNode } from '../src/shared/types/dashboard';

afterEach(() => { vi.restoreAllMocks(); });

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 9, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'N', arrivedQty: 100,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 50, receiptCount: 1, closedCount: 0, remainQty: 0,
    arrivalStatus: 'DONE', inspectionStatus: 'DONE', receiptStatus: 'PARTIAL', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

const fullReadTree: MenuTreeNode[] = [
  { id: 'a', label: '발주현황', path: '/materials/order/order-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'b', label: '가입고현황', path: '/materials/arrival/arrival-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'c', label: '수입검사현황', path: '/quality/inspect/inspect-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'd', label: '입고현황', path: '/materials/receipt/receipt-status', permissions: { read: true } } as MenuTreeNode,
];

function stubFetchItemStock() {
  vi.spyOn(service, 'fetchItemStock').mockResolvedValue({ materialId: 9, onhandQty: 0, warehouses: [], recentReceipts: [], recentOutbound: [], incoming: [] });
}

describe('PurchaseCalendarDetailPanel', () => {
  it('연결된 가입고·검사·입고를 표로 보여준다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({
      event: event({}),
      author: { createdByName: '박전기', createdAt: '2026-12-01 10:00' },
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 100, inspectAt: 'N' }],
      linkedInspections: [],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 50, closingMonth: null }],
    });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);

    await waitFor(() => expect(screen.getByText('A-1')).toBeInTheDocument());
    expect(screen.getByText('R-1')).toBeInTheDocument();
    expect(screen.getByText('연결된 수입검사가 없습니다.')).toBeInTheDocument();
  });

  it('기본 댓글·이력 대상은 가장 진행된 문서(입고)이고, 가입고 행을 고르면 대상이 바뀐다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({
      event: event({}),
      author: null,
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 100, inspectAt: 'N' }],
      linkedInspections: [],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 50, closingMonth: null }],
    });
    const onCommentTargetChange = vi.fn();

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} onCommentTargetChange={onCommentTargetChange} />);

    await waitFor(() => expect(onCommentTargetChange).toHaveBeenCalledWith({ docType: 'PURCHASE_RECEIPT', docId: 10 }));

    const arrivalRow = screen.getByText('A-1').closest('tr') as HTMLElement;
    fireEvent.click(within(arrivalRow).getByRole('radio', { name: /대상으로 보기/ }));

    await waitFor(() => expect(onCommentTargetChange).toHaveBeenLastCalledWith({ docType: 'PURCHASE_ARRIVAL', docId: 5 }));
  });

  it('STEP 진행 현황 박스를 보여준다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({ event: event({}), author: null, linkedArrivals: [], linkedInspections: [], linkedReceipts: [] });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);

    expect(await screen.findByTestId('stage-count')).toHaveTextContent('STEP');
  });

  it('읽기 전용이라 저장·수정·삭제 버튼이 없다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({ event: event({}), author: null, linkedArrivals: [], linkedInspections: [], linkedReceipts: [] });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);
    await waitFor(() => expect(screen.getByTestId('stage-count')).toBeInTheDocument());

    expect(screen.queryByRole('button', { name: /저장|수정|삭제|댓글 작성/ })).toBeNull();
  });
});

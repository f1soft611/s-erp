import { describe, expect, it } from 'vitest';
import {
  resolveDefaultCommentTarget,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarComments';
import type { PurchaseCalendarOrderLineDetail } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';
import type { MenuTreeNode } from '../src/shared/types/dashboard';

function tree(paths: string[]): MenuTreeNode[] {
  return paths.map((path, index) => ({ id: `m${index}`, label: path, path, permissions: { read: true } } as MenuTreeNode));
}

function detail(overrides: Partial<PurchaseCalendarOrderLineDetail>): PurchaseCalendarOrderLineDetail {
  return {
    event: { purchaseOrderId: 1 } as PurchaseCalendarOrderLineDetail['event'],
    linkedArrivals: [], linkedInspections: [], linkedReceipts: [], ...overrides,
  };
}

describe('purchaseCalendarComments', () => {
  it('연결된 입고가 있으면 입고 문서를 기본값으로 쓴다', () => {
    const d = detail({
      linkedReceipts: [
        { purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 5, closingMonth: null },
        { purchaseReceiptId: 11, purchaseReceiptDetailId: 2, receiptNo: 'R-2', receiptDt: '2026-12-15', receiptQty: 5, closingMonth: null },
      ],
    });
    const target = resolveDefaultCommentTarget(d, tree(['/materials/receipt/receipt-status']));
    expect(target).toEqual({ docType: 'PURCHASE_RECEIPT', docId: 11 }); // 일자가 더 늦은 R-2
  });

  it('연결 문서가 없으면 발주 자체를 기본값으로 쓴다', () => {
    const target = resolveDefaultCommentTarget(detail({}), tree(['/materials/order/order-status']));
    expect(target).toEqual({ docType: 'PURCHASE_ORDER', docId: 1 });
  });

  it('가장 진행된 문서의 읽기 권한이 없으면 그 다음으로 진행된 문서로 내려간다', () => {
    const d = detail({
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 10, inspectAt: 'N' }],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 5, closingMonth: null }],
    });
    // 입고현황 메뉴만 권한이 없다.
    const limitedTree = tree(['/materials/arrival/arrival-status']);
    const target = resolveDefaultCommentTarget(d, limitedTree);
    expect(target).toEqual({ docType: 'PURCHASE_ARRIVAL', docId: 5 });
  });

  it('아무 문서도 읽기 권한이 없으면 null(섹션 숨김)', () => {
    expect(resolveDefaultCommentTarget(detail({}), [])).toBeNull();
  });
});

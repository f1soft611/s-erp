import type { MenuTreeNode } from '../../../../shared/types/dashboard';
import type { PurchaseCalendarOrderLineDetail } from '../types/purchaseCalendar.types';

export type PurchaseCalendarDocType = 'PURCHASE_ORDER' | 'PURCHASE_ARRIVAL' | 'QUALITY_INSPECTION' | 'PURCHASE_RECEIPT';
export type PurchaseCalendarCommentTarget = { docType: PurchaseCalendarDocType; docId: number };

/** 서버 CommentOwner enum의 menuPath와 같다(backend CommentOwner.java 기준). */
export const COMMENT_TARGET_MENU_PATH: Record<PurchaseCalendarDocType, string> = {
  PURCHASE_ORDER: '/materials/order/order-status',
  PURCHASE_ARRIVAL: '/materials/arrival/arrival-status',
  QUALITY_INSPECTION: '/quality/inspect/inspect-status',
  PURCHASE_RECEIPT: '/materials/receipt/receipt-status',
};

export function canReadCommentTarget(docType: PurchaseCalendarDocType, tree: MenuTreeNode[]): boolean {
  return canReadMenu(tree, COMMENT_TARGET_MENU_PATH[docType]);
}

function canReadMenu(tree: MenuTreeNode[], path: string): boolean {
  return tree.some((node) => (node.path === path ? node.permissions?.read === true : canReadMenu(node.children ?? [], path)));
}

function latestBy<T>(rows: T[], dateOf: (row: T) => string): T {
  return rows.reduce((latest, row) => (dateOf(row) >= dateOf(latest) ? row : latest));
}

/**
 * 상세 패널의 댓글·변경이력 기본 대상. 가장 진행된 단계의 문서를 고르되(같은 단계 여러 건이면 일자가 가장 늦은 것),
 * 그 문서의 원본 메뉴 읽기 권한이 없으면 한 단계씩 낮춰 가며 다시 고른다. 아무 것도 권한이 없으면 null(섹션 숨김).
 */
export function resolveDefaultCommentTarget(detail: PurchaseCalendarOrderLineDetail, tree: MenuTreeNode[]): PurchaseCalendarCommentTarget | null {
  const candidates: PurchaseCalendarCommentTarget[] = [];
  if (detail.linkedReceipts.length > 0) {
    candidates.push({ docType: 'PURCHASE_RECEIPT', docId: latestBy(detail.linkedReceipts, (r) => r.receiptDt).purchaseReceiptId });
  }
  if (detail.linkedInspections.length > 0) {
    candidates.push({ docType: 'QUALITY_INSPECTION', docId: latestBy(detail.linkedInspections, (r) => r.inspectionDt).qualityInspectionId });
  }
  if (detail.linkedArrivals.length > 0) {
    candidates.push({ docType: 'PURCHASE_ARRIVAL', docId: latestBy(detail.linkedArrivals, (r) => r.arrivalDt).purchaseArrivalId });
  }
  candidates.push({ docType: 'PURCHASE_ORDER', docId: detail.event.purchaseOrderId });

  return candidates.find((candidate) => canReadCommentTarget(candidate.docType, tree)) ?? null;
}

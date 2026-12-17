import type { MenuTreeNode } from '../../../../shared/types/dashboard';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

/** 서버(CommentOwner·ChangeDoc)가 문서 종류별로 요구하는 읽기 권한 메뉴 경로. */
const ORDER_MENU_PATH = '/sales/order/status';
const PLAN_MENU_PATH = '/sales/delivery-plan/delivery-plan-status';

export type SalesCalendarCommentTarget =
  | { docType: 'SALES_DELIVERY_PLAN'; docId: number }
  | { docType: 'SALES_ORDER'; docId: number };

function canReadMenu(tree: MenuTreeNode[], path: string): boolean {
  return tree.some((node) => (node.path === path ? node.permissions?.read === true : canReadMenu(node.children ?? [], path)));
}

/**
 * 상세 패널이 가리키는 원본 문서(출하계획/수주)의 댓글·변경이력 대상을 정한다.
 * 원본 메뉴 읽기 권한이 없거나 문서 ID가 없으면 null — 화면에서는 섹션을 숨긴다(서버도 같은 권한으로 403).
 */
export function resolveCommentTarget(selected: SalesCalendarEvent, tree: MenuTreeNode[]): SalesCalendarCommentTarget | null {
  if (selected.kind === 'PLAN') {
    const planId = selected.salesDeliveryPlanId;
    return planId != null && canReadMenu(tree, PLAN_MENU_PATH) ? { docType: 'SALES_DELIVERY_PLAN', docId: planId } : null;
  }
  return canReadMenu(tree, ORDER_MENU_PATH) ? { docType: 'SALES_ORDER', docId: selected.salesOrderId } : null;
}

import type { NotificationItem } from '../types/notification.types';

const DOCUMENT_WRITE_PATH = '/groupware/doc/write';
const MESSAGE_INBOX_PATH = '/groupware/messages';
const WORKSPACE_PATH = '/groupware/community/workspace';

// 영업 문서 종류별 현황 화면 경로와 딥링크 파라미터(사양서 5.5)
const SALES_COMMENT_TARGETS: Record<string, { path: string; param: string }> = {
  SALES_QUOTATION: { path: '/sales/quotation/quotation-status', param: 'quotationId' },
  SALES_ORDER: { path: '/sales/order/status', param: 'salesOrderId' },
  SALES_DELIVERY_PLAN: { path: '/sales/delivery-plan/delivery-plan-status', param: 'deliveryPlanId' },
  SALES_DELIVERY: { path: '/sales/delivery/delivery-status', param: 'deliveryId' },
  SALES_STATEMENT: { path: '/sales/delivery/statement-status', param: 'statementId' },
};

export function resolvePushNotificationPath(notificationId: unknown): string | null {
  if (typeof notificationId !== 'number'
    || !Number.isSafeInteger(notificationId) || notificationId <= 0) return null;
  return `/groupware/notifications?pushNotificationId=${notificationId}`;
}

export function resolveNotificationPath(item: NotificationItem): string | null {
  if (item.sourceType === 'APPROVAL_COMMENT' || item.sourceType === 'APPROVAL_STATUS_EVENT') {
    return item.targetId === null
      ? null
      : `${DOCUMENT_WRITE_PATH}?approvalId=${item.targetId}`;
  }
  if (item.sourceType === 'WORKSPACE_COMMENT') {
    if (item.targetId === null) return null;
    const room = `${WORKSPACE_PATH}?roomId=${item.targetId}`;
    // sourceId는 댓글 ID다. 올바른 값이면 그 댓글이 달린 글 상세까지 연다.
    return Number.isSafeInteger(item.sourceId) && item.sourceId > 0 ? `${room}&commentId=${item.sourceId}` : room;
  }
  if (item.sourceType === 'SALES_COMMENT') {
    const target = typeof item.targetType === 'string'
      && Object.prototype.hasOwnProperty.call(SALES_COMMENT_TARGETS, item.targetType)
      ? SALES_COMMENT_TARGETS[item.targetType] : null;
    if (!target || typeof item.targetId !== 'number'
      || !Number.isSafeInteger(item.targetId) || item.targetId <= 0) return null;
    return `${target.path}?${target.param}=${item.targetId}`;
  }
  return `${MESSAGE_INBOX_PATH}?messageId=${item.sourceId}`;
}

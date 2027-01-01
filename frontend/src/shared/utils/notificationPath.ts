import type { NotificationItem } from '../types/notification.types';
import { searchDestination } from './searchTarget';
import { SHORT_LINK_DESTINATIONS } from './shortLinkDestinations';

const DOCUMENT_WRITE_PATH = '/groupware/doc/write';
const MESSAGE_INBOX_PATH = '/groupware/messages';
const WORKSPACE_PATH = '/groupware/community/workspace';
const OVERVIEW_PATH = '/groupware/overview';
const NOTICE = SHORT_LINK_DESTINATIONS.NOTICE;

// 영업 문서 종류별 현황 화면 경로와 딥링크 파라미터(사양서 5.5)
const SALES_COMMENT_TARGETS: Record<string, { path: string; param: string }> = {
  SALES_QUOTATION: { path: '/sales/quotation/quotation-status', param: 'quotationId' },
  SALES_ORDER: { path: '/sales/order/status', param: 'salesOrderId' },
  SALES_DELIVERY_PLAN: { path: '/sales/delivery-plan/delivery-plan-status', param: 'deliveryPlanId' },
  SALES_DELIVERY: { path: '/sales/delivery/delivery-status', param: 'deliveryId' },
  SALES_STATEMENT: { path: '/sales/delivery/statement-status', param: 'statementId' },
};

// 영업 외 문서: 상세를 여는 목적지가 없는 종류는 화면까지만 이동한다.
const SCREEN_ONLY_TARGETS: Record<string, string> = {
  SALES_DESTINATION: '/sales/master/destinations',
  PURCHASE_OUTBOUND: '/materials/outbound/outbound-request-status',
};

const DETAIL_TARGET_TYPES = [
  'PURCHASE_REQUEST', 'PURCHASE_ORDER', 'PURCHASE_ARRIVAL', 'PURCHASE_RECEIPT', 'PURCHASE_OUTBOUND_REQUEST',
  'QUALITY_INSPECTION', 'WORK_STANDARD', 'STOCK_OPENING', 'PRODUCTION_PACKAGE', 'PRODUCTION_BATCH',
] as const satisfies ReadonlyArray<keyof typeof SHORT_LINK_DESTINATIONS>;

/** 통합검색과 같은 목적지를 쓴다. 알 수 없는 종류는 null. */
function resolveDocumentCommentTarget(item: NotificationItem): NotificationTarget | null {
  const docType = item.targetType ?? '';
  const known = (DETAIL_TARGET_TYPES as readonly string[]).includes(docType)
    || Object.prototype.hasOwnProperty.call(SCREEN_ONLY_TARGETS, docType);
  if (!known || !isPositiveId(item.targetId)) return null;
  const { path, state } = searchDestination({
    path: SCREEN_ONLY_TARGETS[docType] ?? SHORT_LINK_DESTINATIONS[docType as (typeof DETAIL_TARGET_TYPES)[number]].path,
    target: { docType, id: item.targetId, openDate: item.targetDate },
  });
  return { pathname: path, state: (state ?? {}) as Record<string, unknown> };
}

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
  if (item.sourceType === 'SCHEDULE' || item.sourceType === 'TODO_REMINDER') return OVERVIEW_PATH;
  if (item.sourceType === 'WORKSPACE_EVENT') {
    if (item.targetId === null) return null;
    const room = `${WORKSPACE_PATH}?roomId=${item.targetId}`;
    return item.targetPostId ? `${room}&postId=${item.targetPostId}` : room;
  }
  if (item.sourceType === 'NOTICE') {
    return isPositiveId(item.targetId) ? `${NOTICE.path}?${NOTICE.param}=${item.targetId}` : null;
  }
  // 업무 표는 방으로 옮겨 없어졌다. 예전 알림은 내용만 보여 주고 이동하지 않는다.
  if (item.sourceType === 'WORKS_EVENT') {
    return null;
  }
  return `${MESSAGE_INBOX_PATH}?messageId=${item.sourceId}`;
}

export type NotificationTarget = { pathname: string; state: Record<string, unknown> };

const isPositiveId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/**
 * 알림 클릭 이동 목적지. 주소창에는 경로만 두고 대상 ID는 라우터 state로 전달한다(주소 노출 축소용이며 보안 기능이 아니다).
 * 값 판정은 resolveNotificationPath와 같다.
 */
export function resolveNotificationTarget(item: NotificationItem): NotificationTarget | null {
  if (item.sourceType === 'APPROVAL_COMMENT' || item.sourceType === 'APPROVAL_STATUS_EVENT') {
    return isPositiveId(item.targetId)
      ? { pathname: DOCUMENT_WRITE_PATH, state: { shortLinkDetail: { paramName: 'approvalId', contentId: item.targetId } } }
      : null;
  }
  if (item.sourceType === 'WORKSPACE_COMMENT') {
    if (!isPositiveId(item.targetId)) return null;
    const workspaceTarget: { roomId: string; commentId?: string } = { roomId: String(item.targetId) };
    if (isPositiveId(item.sourceId)) workspaceTarget.commentId = String(item.sourceId);
    return { pathname: WORKSPACE_PATH, state: { workspaceTarget } };
  }
  if (item.sourceType === 'SALES_COMMENT') {
    const target = typeof item.targetType === 'string'
      && Object.prototype.hasOwnProperty.call(SALES_COMMENT_TARGETS, item.targetType)
      ? SALES_COMMENT_TARGETS[item.targetType] : null;
    if (!target) return resolveDocumentCommentTarget(item);
    if (!isPositiveId(item.targetId)) return null;
    return { pathname: target.path, state: { shortLinkDetail: { paramName: target.param, contentId: item.targetId } } };
  }
  if (item.sourceType === 'NOTICE') {
    return isPositiveId(item.targetId)
      ? { pathname: NOTICE.path, state: { shortLinkDetail: { contentType: 'NOTICE', contentId: item.targetId, paramName: NOTICE.param } } }
      : null;
  }
  if (item.sourceType === 'SCHEDULE') {
    return { pathname: OVERVIEW_PATH, state: item.targetDate ? { scheduleTarget: { date: item.targetDate } } : {} };
  }
  if (item.sourceType === 'TODO_REMINDER') {
    return isPositiveId(item.targetId) ? { pathname: OVERVIEW_PATH, state: { todoTarget: { todoId: item.targetId } } } : null;
  }
  if (item.sourceType === 'WORKSPACE_EVENT') {
    if (!isPositiveId(item.targetId)) return null;
    const workspaceTarget: { roomId: string; postId?: string } = { roomId: String(item.targetId) };
    if (isPositiveId(item.targetPostId)) workspaceTarget.postId = String(item.targetPostId);
    return { pathname: WORKSPACE_PATH, state: { workspaceTarget } };
  }
  if (item.sourceType === 'WORKS_EVENT') {
    return null;
  }
  return { pathname: MESSAGE_INBOX_PATH, state: { messageTarget: { messageId: item.sourceId } } };
}

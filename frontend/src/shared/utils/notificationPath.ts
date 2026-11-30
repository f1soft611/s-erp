import type { NotificationItem } from '../types/notification.types';

const DOCUMENT_WRITE_PATH = '/groupware/doc/write';
const MESSAGE_INBOX_PATH = '/groupware/messages';
const WORKSPACE_PATH = '/groupware/community/workspace';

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
  return `${MESSAGE_INBOX_PATH}?messageId=${item.sourceId}`;
}

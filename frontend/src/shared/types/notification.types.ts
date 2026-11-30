export type NotificationEventType =
  | 'APPROVAL_COMMENT_MENTION'
  | 'WORKSPACE_COMMENT_MENTION'
  | 'APPROVAL_WORKFLOW'
  | 'DIRECT_MESSAGE_RECEIVED';

export type NotificationSourceType =
  | 'APPROVAL_COMMENT'
  | 'WORKSPACE_COMMENT'
  | 'APPROVAL_STATUS_EVENT'
  | 'DIRECT_MESSAGE';

export interface NotificationItem {
  notificationId: number;
  eventType: NotificationEventType;
  sourceType: NotificationSourceType;
  sourceId: number;
  targetId: number | null;
  title: string;
  summary: string;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationPage {
  resultList: NotificationItem[];
  hasNext: boolean;
  nextBeforeNotificationId: number | null;
}

export interface NotificationPageQuery {
  limit?: number;
  beforeNotificationId?: number;
  unreadOnly?: boolean;
  eventType?: NotificationEventType;
}

export interface NotificationSummary {
  unreadCount: number;
}

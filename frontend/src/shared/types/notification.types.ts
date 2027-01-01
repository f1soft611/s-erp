export type NotificationEventType =
  | 'APPROVAL_COMMENT_MENTION'
  | 'WORKSPACE_COMMENT_MENTION'
  | 'SALES_COMMENT_MENTION'
  | 'APPROVAL_WORKFLOW'
  | 'SCHEDULE_SHARED'
  | 'WORKS_ROW_CHANGED'
  | 'WORKSPACE_POST_CHANGED'
  | 'TODO_REMINDER'
  | 'NOTICE_POSTED'
  | 'DIRECT_MESSAGE_RECEIVED';

export type NotificationSourceType =
  | 'APPROVAL_COMMENT'
  | 'WORKSPACE_COMMENT'
  | 'SALES_COMMENT'
  | 'APPROVAL_STATUS_EVENT'
  | 'SCHEDULE'
  | 'WORKS_EVENT'
  | 'WORKSPACE_EVENT'
  | 'TODO_REMINDER'
  | 'NOTICE'
  | 'DIRECT_MESSAGE';

/** 알림함 유형 필터. 'MENTION'은 멘션 알림 3종을 함께 본다. */
export type NotificationTypeQuery = NotificationEventType | 'MENTION';

export interface NotificationItem {
  notificationId: number;
  eventType: NotificationEventType;
  sourceType: NotificationSourceType;
  sourceId: number;
  targetId: number | null;
  /** 영업 댓글 알림의 대상 문서 종류(SALES_ORDER 등). 다른 알림은 null 또는 없음. */
  targetType?: string | null;
  /** Works 방 알림이 글 하나를 가리킬 때의 글 ID. */
  targetPostId?: number | null;
  /** 공유 일정 알림의 일정 날짜(yyyy-MM-dd). 삭제된 일정은 null. */
  targetDate?: string | null;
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
  eventType?: NotificationTypeQuery;
}

export interface NotificationSummary {
  unreadCount: number;
}

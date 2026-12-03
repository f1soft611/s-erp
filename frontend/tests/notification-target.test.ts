import { describe, expect, it } from 'vitest';
import { resolveNotificationTarget } from '../src/shared/utils/notificationPath';
import type { NotificationItem } from '../src/shared/types/notification.types';

const item = (overrides: Partial<NotificationItem>): NotificationItem => ({
  notificationId: 1,
  eventType: 'SALES_COMMENT_MENTION',
  sourceType: 'SALES_COMMENT',
  sourceId: 77,
  targetId: 5,
  targetType: 'SALES_ORDER',
  title: '제목',
  summary: '요약',
  createdAt: '2026-12-03T10:00:00',
  readAt: null,
  ...overrides,
});

describe('resolveNotificationTarget', () => {
  it('hides the sales id from the path and passes it by state', () => {
    expect(resolveNotificationTarget(item({}))).toEqual({
      pathname: '/sales/order/status',
      state: { shortLinkDetail: { paramName: 'salesOrderId', contentId: 5 } },
    });
  });

  it('hides the approval id', () => {
    expect(resolveNotificationTarget(item({ sourceType: 'APPROVAL_COMMENT', targetType: null, targetId: 9 }))).toEqual({
      pathname: '/groupware/doc/write',
      state: { shortLinkDetail: { paramName: 'approvalId', contentId: 9 } },
    });
  });

  it('hides workspace room and comment ids', () => {
    expect(resolveNotificationTarget(item({ sourceType: 'WORKSPACE_COMMENT', targetType: null, targetId: 3, sourceId: 542 }))).toEqual({
      pathname: '/groupware/community/workspace',
      state: { workspaceTarget: { roomId: '3', commentId: '542' } },
    });
  });

  it('omits the comment id when it is not a positive integer', () => {
    const target = resolveNotificationTarget(item({ sourceType: 'WORKSPACE_COMMENT', targetType: null, targetId: 3, sourceId: 0 }));
    expect(target?.state).toEqual({ workspaceTarget: { roomId: '3' } });
  });

  it('hides the message id', () => {
    expect(resolveNotificationTarget(item({ sourceType: 'DIRECT_MESSAGE', targetType: null, targetId: null, sourceId: 12 }))).toEqual({
      pathname: '/groupware/messages',
      state: { messageTarget: { messageId: 12 } },
    });
  });

  it.each([
    ['unknown sales type', { targetType: 'SALES_UNKNOWN' }],
    ['null sales id', { targetId: null }],
    ['zero sales id', { targetId: 0 }],
    ['null approval id', { sourceType: 'APPROVAL_COMMENT', targetId: null }],
    ['null room id', { sourceType: 'WORKSPACE_COMMENT', targetId: null }],
  ])('returns null for %s', (_n, overrides) => {
    expect(resolveNotificationTarget(item(overrides as Partial<NotificationItem>))).toBeNull();
  });
});

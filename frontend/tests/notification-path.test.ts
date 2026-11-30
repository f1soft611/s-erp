import { describe, expect, it } from 'vitest';
import { resolveNotificationPath } from '../src/shared/utils/notificationPath';
import type { NotificationItem } from '../src/shared/types/notification.types';

const item = (overrides: Partial<NotificationItem>): NotificationItem => ({
  notificationId: 1,
  eventType: 'WORKSPACE_COMMENT_MENTION',
  sourceType: 'WORKSPACE_COMMENT',
  sourceId: 542,
  targetId: 1,
  title: '협업공간 댓글에 언급되었습니다.',
  summary: '확인 부탁드립니다',
  createdAt: '2026-11-30T15:00:00',
  readAt: null,
  ...overrides,
});

describe('resolveNotificationPath for workspace comments', () => {
  it('opens the room and the commented post by room and comment id', () => {
    expect(resolveNotificationPath(item({}))).toBe('/groupware/community/workspace?roomId=1&commentId=542');
  });

  it('opens only the room when the comment id is not a positive integer', () => {
    expect(resolveNotificationPath(item({ sourceId: 0 }))).toBe('/groupware/community/workspace?roomId=1');
  });

  it('has no destination without a room id', () => {
    expect(resolveNotificationPath(item({ targetId: null }))).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { listNotifications } from '../src/shared/services/notificationService';
import { resolveNotificationPath, resolveNotificationTarget } from '../src/shared/utils/notificationPath';
import { apiGet } from '../src/shared/services/apiClient';
import type { NotificationItem } from '../src/shared/types/notification.types';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn(), apiPut: vi.fn() }));

const item: NotificationItem = {
  notificationId: 1, eventType: 'SCHEDULE_SHARED', sourceType: 'SCHEDULE', sourceId: 5, targetId: 5,
  targetDate: '2027-01-04', title: '일정이 공유되었습니다.', summary: '회의', createdAt: '2026-12-28T09:00:00', readAt: null,
};

describe('shared schedule notification', () => {
  it('is accepted in the list', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultList: [item], hasNext: false, nextBeforeNotificationId: null });
    expect((await listNotifications()).resultList).toHaveLength(1);
  });

  it('opens the overview on the schedule day, or without a day once deleted', () => {
    expect(resolveNotificationPath(item)).toBe('/groupware/overview');
    expect(resolveNotificationTarget(item)).toEqual({
      pathname: '/groupware/overview', state: { scheduleTarget: { date: '2027-01-04' } },
    });
    expect(resolveNotificationTarget({ ...item, targetDate: null })).toEqual({ pathname: '/groupware/overview', state: {} });
  });
});

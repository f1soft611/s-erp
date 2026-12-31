import { describe, expect, it, vi } from 'vitest';
import { listNotifications } from '../src/shared/services/notificationService';
import { apiGet } from '../src/shared/services/apiClient';
import { resolveNotificationPath, resolveNotificationTarget } from '../src/shared/utils/notificationPath';
import type { NotificationItem } from '../src/shared/types/notification.types';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn(), apiPut: vi.fn() }));

const item: NotificationItem = {
  notificationId: 1, eventType: 'TODO_REMINDER', sourceType: 'TODO_REMINDER', sourceId: 5, targetId: 77,
  title: '할 일 알림', summary: '견적 회신 · 14:00', createdAt: '2026-12-31T14:00:00', readAt: null,
};

describe('todo reminder notification', () => {
  it('passes the list check and leads to the todo on the overview', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultList: [item], hasNext: false, nextBeforeNotificationId: null } as never);
    await expect(listNotifications()).resolves.toMatchObject({ resultList: [item] });
    expect(resolveNotificationPath(item)).toBe('/groupware/overview');
    expect(resolveNotificationTarget(item)).toEqual({ pathname: '/groupware/overview', state: { todoTarget: { todoId: 77 } } });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { listNotifications } from '../src/shared/services/notificationService';
import { resolveNotificationPath, resolveNotificationTarget } from '../src/shared/utils/notificationPath';

const item = {
  notificationId: 1, eventType: 'WORKS_ROW_CHANGED' as const, sourceType: 'WORKS_EVENT' as const, sourceId: 100,
  targetId: 5, title: 'Works 업무 알림', summary: '정비대장: 2건', createdAt: '2026-12-30T10:00:00', readAt: null,
};
const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

describe('Works row notification', () => {
  it('is still listed but no longer opens the removed table', async () => {
    api.apiGet.mockResolvedValue({ resultList: [item], hasNext: false, nextBeforeNotificationId: null });
    expect((await listNotifications({})).resultList).toHaveLength(1);
    expect(resolveNotificationTarget(item)).toBeNull();
  });
});

describe('Works 방 알림', () => {
  const room = {
    notificationId: 2, eventType: 'WORKSPACE_POST_CHANGED' as const, sourceType: 'WORKSPACE_EVENT' as const, sourceId: 5,
    targetId: 3, title: 'Works 방 알림', summary: '영업방: 등록 · 견적', createdAt: '2027-01-01T09:00:00', readAt: null,
  };

  it('글 하나면 방과 글을, 여러 건이면 방만 연다', () => {
    expect(resolveNotificationTarget({ ...room, targetPostId: 12 })).toEqual({
      pathname: '/groupware/community/workspace', state: { workspaceTarget: { roomId: '3', postId: '12' } },
    });
    expect(resolveNotificationPath({ ...room, targetPostId: 12 })).toBe('/groupware/community/workspace?roomId=3&postId=12');
    expect(resolveNotificationTarget({ ...room, targetPostId: null })).toEqual({
      pathname: '/groupware/community/workspace', state: { workspaceTarget: { roomId: '3' } },
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { listNotifications } from '../src/shared/services/notificationService';
import { resolveNotificationTarget } from '../src/shared/utils/notificationPath';

const item = {
  notificationId: 1, eventType: 'WORKS_ROW_CHANGED' as const, sourceType: 'WORKS_EVENT' as const, sourceId: 100,
  targetId: 5, title: 'Works 업무 알림', summary: '정비대장: 2건', createdAt: '2026-12-30T10:00:00', readAt: null,
};
const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

describe('Works row notification', () => {
  it('is accepted by the inbox and opens its table', async () => {
    api.apiGet.mockResolvedValue({ resultList: [item], hasNext: false, nextBeforeNotificationId: null });
    expect((await listNotifications({})).resultList).toHaveLength(1);
    expect(resolveNotificationTarget(item)).toEqual({
      pathname: '/groupware/community/workspace', state: { worksTarget: { appId: 5 } },
    });
  });
});

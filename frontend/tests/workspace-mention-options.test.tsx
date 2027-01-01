import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ listMentionCandidates: vi.fn(), listMentionUserIds: vi.fn() }));
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => ({
  listMentionCandidates: mocks.listMentionCandidates,
  listMentionUserIds: mocks.listMentionUserIds,
}));

import { useWorkspaceMentionOptions } from '../src/pages/groupware/community/workspace/hooks/useWorkspaceMentionOptions';

describe('useWorkspaceMentionOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listMentionCandidates.mockResolvedValue([
      { userId: 8, name: '이서연', departmentName: '영업' },
      { userId: 9, name: '박민준', departmentName: '설계' },
      { userId: 10, name: '방 밖 사용자', departmentName: '총무' },
    ]);
    mocks.listMentionUserIds.mockResolvedValue([8, 9]);
  });

  it('offers only users who can read the room and keeps the rest for highlighting', async () => {
    const { result } = renderHook(() => useWorkspaceMentionOptions('7', true));
    await waitFor(() => expect(result.current).toHaveLength(3));
    expect(result.current.filter((option) => !option.highlightOnly).map((option) => option.name)).toEqual(['이서연', '박민준']);
    expect(mocks.listMentionUserIds).toHaveBeenCalledWith('7');
  });

  it('loads nothing without write permission or when the lookup fails', async () => {
    const { result, rerender } = renderHook(({ enabled }) => useWorkspaceMentionOptions('7', enabled), {
      initialProps: { enabled: false },
    });
    expect(result.current).toEqual([]);
    expect(mocks.listMentionCandidates).not.toHaveBeenCalled();
    mocks.listMentionUserIds.mockRejectedValue(new Error('x'));
    rerender({ enabled: true });
    await waitFor(() => expect(mocks.listMentionUserIds).toHaveBeenCalled());
    expect(result.current).toEqual([]);
  });
});

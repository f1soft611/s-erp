import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reactionMocks = vi.hoisted(() => ({
  setReaction: vi.fn(),
  fetchReactionSummaries: vi.fn(),
}));
vi.mock('../src/shared/services/reaction.service', () => reactionMocks);

import type { ReactNode } from 'react';
import { NotificationContext } from '../src/shared/context/notification';
import { useDocumentReaction } from '../src/shared/hooks/useDocumentReaction';

describe('useDocumentReaction', () => {
  beforeEach(() => {
    reactionMocks.setReaction.mockReset();
    reactionMocks.fetchReactionSummaries.mockReset();
  });

  it('starts from the given server state without fetching', () => {
    const { result } = renderHook(() =>
      useDocumentReaction({
        targetType: 'WORKSPACE_POST',
        targetId: 4,
        initial: { likeCount: 2, liked: true, bookmarked: false },
      }),
    );
    expect(result.current.state).toEqual({ likeCount: 2, liked: true, bookmarked: false });
    expect(reactionMocks.fetchReactionSummaries).not.toHaveBeenCalled();
  });

  it('loads the summary once when no initial state is given', async () => {
    reactionMocks.fetchReactionSummaries.mockResolvedValue({
      9: { likeCount: 7, liked: false, bookmarked: true },
    });
    const { result } = renderHook(() =>
      useDocumentReaction({ targetType: 'DOCUMENT', targetId: 9 }),
    );
    await waitFor(() => expect(result.current.state.likeCount).toBe(7));
    expect(result.current.state.bookmarked).toBe(true);
    expect(reactionMocks.fetchReactionSummaries).toHaveBeenCalledWith('DOCUMENT', [9]);
  });

  it('shows a success toast for like and bookmark, and none when saving fails', async () => {
    const toast = { showSuccess: vi.fn(), showWarning: vi.fn(), showError: vi.fn() };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NotificationContext.Provider value={toast}>{children}</NotificationContext.Provider>
    );
    const { result } = renderHook(
      () => useDocumentReaction({ targetType: 'DOCUMENT', targetId: 9, initial: { likeCount: 0, liked: false, bookmarked: false } }),
      { wrapper },
    );
    reactionMocks.setReaction.mockResolvedValueOnce({ likeCount: 1, liked: true, bookmarked: false });
    await act(async () => { await result.current.toggleLike(); });
    expect(toast.showSuccess).toHaveBeenLastCalledWith('좋아요 상태가 반영되었습니다.');

    reactionMocks.setReaction.mockResolvedValueOnce({ likeCount: 1, liked: true, bookmarked: true });
    await act(async () => { await result.current.toggleBookmark(); });
    expect(toast.showSuccess).toHaveBeenLastCalledWith('북마크 상태가 반영되었습니다.');

    reactionMocks.setReaction.mockRejectedValueOnce(new Error('x'));
    await act(async () => { await result.current.toggleLike(); });
    expect(toast.showSuccess).toHaveBeenCalledTimes(2);
  });

  it('applies a like at once, then the server state', async () => {
    reactionMocks.setReaction.mockResolvedValue({ likeCount: 6, liked: true, bookmarked: false });
    const onSuccess = vi.fn();
    const { result } = renderHook(() =>
      useDocumentReaction({
        targetType: 'WORKSPACE_POST',
        targetId: 4,
        initial: { likeCount: 2, liked: false, bookmarked: false },
        onSuccess,
      }),
    );
    await act(async () => { await result.current.toggleLike(); });
    expect(reactionMocks.setReaction).toHaveBeenCalledWith('WORKSPACE_POST', 4, 'LIKE', true);
    expect(result.current.state).toEqual({ likeCount: 6, liked: true, bookmarked: false });
    expect(onSuccess).toHaveBeenCalledWith('LIKE');
    expect(result.current.error).toBeNull();
  });

  it('rolls back and reports an error when saving fails, and clears it on the next success', async () => {
    reactionMocks.setReaction.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() =>
      useDocumentReaction({
        targetType: 'DOCUMENT',
        targetId: 9,
        initial: { likeCount: 1, liked: false, bookmarked: false },
      }),
    );
    await act(async () => { await result.current.toggleBookmark(); });
    expect(result.current.state.bookmarked).toBe(false);
    expect(result.current.error).toBe('북마크를 저장하지 못했습니다. 다시 시도해 주세요.');

    reactionMocks.setReaction.mockResolvedValueOnce({ likeCount: 1, liked: false, bookmarked: true });
    await act(async () => { await result.current.toggleBookmark(); });
    expect(result.current.state.bookmarked).toBe(true);
    expect(result.current.error).toBeNull();
  });
});

import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { NoticeFeedItem } from '../src/pages/groupware/community/notice/types/community.types';
import { useNoticeInteractions } from '../src/pages/groupware/community/notice/hooks/useNoticeInteractions';

const notice: NoticeFeedItem = {
  id: 1,
  title: '공지',
  meta: '운영팀 · 날짜 · 조회 0',
  state: '공지',
  summary: '본문',
  body: '본문',
  commentCount: 0,
  liked: false,
  likeCount: 2,
  bookmarked: false,
};

const apiMocks = vi.hoisted(() => ({
  fetchNoticePostDetail: vi.fn(),
}));
const reactionMocks = vi.hoisted(() => ({ setReaction: vi.fn() }));
vi.mock('../src/shared/services/reaction.service', () => reactionMocks);

vi.mock(
  '../src/pages/groupware/community/notice/services/noticeBoardService',
  () => apiMocks,
);

describe('useNoticeInteractions', () => {
  it('opens a dashboard notice even when it is outside the loaded list', async () => {
    apiMocks.fetchNoticePostDetail.mockResolvedValue({
      postId: 99, title: '오래된 고정 공지', contentsHtml: '<p>본문</p>', comments: [],
    });
    const { result } = renderHook(() => {
      const [noticeItems, setNoticeItems] = useState<NoticeFeedItem[]>([]);
      const interactions = useNoticeInteractions({
        noticeItems, setNoticeItems, showError: vi.fn(), showSuccess: vi.fn(),
      });
      return interactions;
    });
    await act(async () => { await result.current.handleSelectNotice({ id: 99, appendMissing: true }); });
    expect(result.current.selectedNotice?.title).toBe('오래된 고정 공지');
  });

  function renderInteractions(showError = vi.fn(), showSuccess = vi.fn()) {
    return renderHook(() => {
      const [noticeItems, setNoticeItems] = useState([notice]);
      const [pinnedNoticeItems, setPinnedNoticeItems] = useState<NoticeFeedItem[]>([{ ...notice }]);
      const interactions = useNoticeInteractions({
        noticeItems,
        setNoticeItems,
        pinnedNoticeItems,
        setPinnedNoticeItems,
        noticeGubunNamesRef: { current: new Map() },
        showError,
        showSuccess,
      });
      return { noticeItems, pinnedNoticeItems, interactions };
    });
  }

  it('saves a like to the server, shows it at once and applies the server count to list and pinned copies', async () => {
    const showSuccess = vi.fn();
    let resolveServer: (value: unknown) => void = () => undefined;
    reactionMocks.setReaction.mockReset();
    reactionMocks.setReaction.mockReturnValue(new Promise((resolve) => { resolveServer = resolve; }));
    const { result } = renderInteractions(vi.fn(), showSuccess);

    let pending: Promise<void> | void = undefined;
    act(() => { pending = result.current.interactions.handleToggleLike(1); });
    expect(result.current.noticeItems[0]).toMatchObject({ liked: true, likeCount: 3 });
    expect(reactionMocks.setReaction).toHaveBeenCalledWith('NOTICE', 1, 'LIKE', true);

    await act(async () => { resolveServer({ likeCount: 5, liked: true, bookmarked: false }); await pending; });
    expect(result.current.noticeItems[0]).toMatchObject({ liked: true, likeCount: 5 });
    expect(result.current.pinnedNoticeItems[0]).toMatchObject({ liked: true, likeCount: 5 });
    expect(showSuccess).toHaveBeenCalledWith('좋아요 상태가 반영되었습니다.');
  });

  it('saves a bookmark with the target state and keeps the server result', async () => {
    reactionMocks.setReaction.mockReset();
    reactionMocks.setReaction.mockResolvedValue({ likeCount: 2, liked: false, bookmarked: true });
    const showSuccess = vi.fn();
    const { result } = renderInteractions(vi.fn(), showSuccess);

    await act(async () => { await result.current.interactions.handleToggleBookmark(1); });

    expect(reactionMocks.setReaction).toHaveBeenCalledWith('NOTICE', 1, 'BOOKMARK', true);
    expect(result.current.noticeItems[0].bookmarked).toBe(true);
    expect(showSuccess).toHaveBeenCalledWith('북마크 상태가 반영되었습니다.');
  });

  it('rolls the like back and shows an error when the server rejects it', async () => {
    reactionMocks.setReaction.mockReset();
    reactionMocks.setReaction.mockRejectedValue(new Error('boom'));
    const showError = vi.fn();
    const showSuccess = vi.fn();
    const { result } = renderInteractions(showError, showSuccess);

    await act(async () => { await result.current.interactions.handleToggleLike(1); });

    expect(result.current.noticeItems[0]).toMatchObject({ liked: false, likeCount: 2 });
    expect(result.current.pinnedNoticeItems[0]).toMatchObject({ liked: false, likeCount: 2 });
    expect(showError).toHaveBeenCalledWith('좋아요를 저장하지 못했습니다. 다시 시도해 주세요.');
    expect(showSuccess).not.toHaveBeenCalled();
  });

  it('loads a selected notice detail while preserving local reaction state', async () => {
    apiMocks.fetchNoticePostDetail.mockResolvedValue({
      postId: 1,
      title: '상세 제목',
      contentsHtml: '<p>상세 본문</p>',
      comments: [],
    });
    const { result } = renderHook(() => {
      const [noticeItems, setNoticeItems] = useState([notice]);
      const [pinnedNoticeItems, setPinnedNoticeItems] = useState<
        NoticeFeedItem[]
      >([]);
      const interactions = useNoticeInteractions({
        noticeItems,
        pinnedNoticeItems,
        setNoticeItems,
        setPinnedNoticeItems,
        noticeGubunNamesRef: { current: new Map() },
        showError: vi.fn(),
        showSuccess: vi.fn(),
      });
      return { noticeItems, pinnedNoticeItems, interactions };
    });

    await act(async () => {
      await result.current.interactions.handleSelectNotice({ id: 1 });
    });

    expect(result.current.interactions.selectedNoticeId).toBe(1);
    expect(result.current.interactions.selectedNotice?.title).toBe('상세 제목');
    expect(result.current.noticeItems[0].liked).toBe(false);
    expect(result.current.noticeItems[0].likeCount).toBe(2);
    expect(apiMocks.fetchNoticePostDetail).toHaveBeenCalledWith(1);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

import {
  fetchReactionSummaries,
  listBookmarks,
  resolveBookmarkTarget,
  setReaction,
} from '../src/shared/services/reaction.service';

describe('reaction.service', () => {
  beforeEach(() => {
    api.apiGet.mockReset();
    api.apiPut.mockReset();
  });

  it('sends the target state and returns the server item', async () => {
    api.apiPut.mockResolvedValue({
      item: { likeCount: 3, liked: true, bookmarked: false },
    });

    const state = await setReaction('NOTICE', 5, 'LIKE', true);

    expect(api.apiPut).toHaveBeenCalledWith('/api/v1/common/reactions', {
      targetType: 'NOTICE',
      targetId: 5,
      reactionType: 'LIKE',
      active: true,
    });
    expect(state).toEqual({ likeCount: 3, liked: true, bookmarked: false });
  });

  it('rejects an invalid target id without calling the server', async () => {
    await expect(setReaction('NOTICE', 0, 'LIKE', true)).rejects.toThrow();
    expect(api.apiPut).not.toHaveBeenCalled();
  });

  it('fetches summaries by comma separated ids and keys them by numeric id', async () => {
    api.apiGet.mockResolvedValue({
      items: { '1': { likeCount: 2, liked: true, bookmarked: false } },
    });

    const result = await fetchReactionSummaries('WORKSPACE_POST', [1, 2]);

    expect(api.apiGet).toHaveBeenCalledWith(
      '/api/v1/common/reactions/summary?targetType=WORKSPACE_POST&ids=1%2C2',
    );
    expect(result[1]).toEqual({ likeCount: 2, liked: true, bookmarked: false });
  });

  it('splits more than 100 ids into several requests', async () => {
    api.apiGet.mockResolvedValue({ items: {} });
    const ids = Array.from({ length: 150 }, (_, index) => index + 1);

    await fetchReactionSummaries('NOTICE', ids);

    expect(api.apiGet).toHaveBeenCalledTimes(2);
  });

  it('skips the request for no ids and returns an empty map when the server fails', async () => {
    expect(await fetchReactionSummaries('NOTICE', [])).toEqual({});
    expect(api.apiGet).not.toHaveBeenCalled();

    api.apiGet.mockRejectedValue(new Error('boom'));
    expect(await fetchReactionSummaries('NOTICE', [1])).toEqual({});
  });

  it('lists my bookmarks with a cursor and validates the response', async () => {
    const item = { reactionId: 9, targetType: 'NOTICE', targetId: 3, title: '공지', available: true, createdAt: '2026-12-15T09:00:00' };
    api.apiGet.mockResolvedValue({ resultList: [item], hasNext: true, nextBeforeReactionId: 9 });

    const page = await listBookmarks(30);

    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/common/reactions/bookmarks?limit=20&beforeReactionId=30');
    expect(page).toEqual({ items: [item], hasNext: true, nextBeforeReactionId: 9 });

    api.apiGet.mockResolvedValue({ resultList: [{ ...item, targetType: 'SALES_ORDER' }], hasNext: false });
    await expect(listBookmarks()).rejects.toThrow('북마크 목록 응답을 확인할 수 없습니다.');
    expect(api.apiGet).toHaveBeenLastCalledWith('/api/v1/common/reactions/bookmarks?limit=20');
  });

  it('maps each bookmark to the same destination a share link opens', () => {
    expect(resolveBookmarkTarget('DOCUMENT', 5)).toEqual({
      pathname: '/groupware/doc/write',
      state: { shortLinkDetail: { contentType: 'DOCUMENT', contentId: 5, paramName: 'documentId' } },
    });
    expect(resolveBookmarkTarget('NOTICE', 6).pathname).toBe('/groupware/community/notice');
    expect(resolveBookmarkTarget('WORKSPACE_POST', 7).state.shortLinkDetail.paramName).toBe('workspacePostId');
  });
});

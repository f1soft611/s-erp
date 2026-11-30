import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  WORKSPACE_POST_PAGE_SIZE: 20,
  listPosts: vi.fn(),
  movePost: vi.fn(),
  createPost: vi.fn(),
  addComment: vi.fn(),
  listRooms: vi.fn(),
  saveRoom: vi.fn(),
}));

vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => service);

import { ApiNetworkError } from '../src/shared/services/apiErrors';
import { useWorkspacePosts } from '../src/pages/groupware/community/workspace/hooks/useWorkspacePosts';
import { useWorkspaceRooms } from '../src/pages/groupware/community/workspace/hooks/useWorkspaceRooms';

const post = (roomId: string) => ({ id: `${roomId}-post`, roomId });
const page = (items: Array<{ id: string }>, nextCursor: string | null = null, totalCount = items.length) => ({
  items,
  nextCursor,
  totalCount,
  columnCounts: [],
});
const items = (prefix: string, count: number, from = 0) =>
  Array.from({ length: count }, (_, index) => ({ id: `${prefix}${from + index}` }));

describe('workspace hooks ignore stale results', () => {
  it('keeps the new room’s posts when a move started in the previous room finishes later', async () => {
    service.listPosts.mockImplementation((roomId: string) => Promise.resolve(page([post(roomId)])));
    let finishMove: () => void = () => undefined;
    service.movePost.mockImplementation(() => new Promise<void>((resolve) => { finishMove = resolve; }));

    const { result, rerender } = renderHook(({ roomId }) => useWorkspacePosts(roomId), {
      initialProps: { roomId: 'room-a' as string | null },
    });
    await waitFor(() => expect(result.current.posts[0]?.id).toBe('room-a-post'));

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.movePost('room-a-post', 'col-1');
    });
    rerender({ roomId: 'room-b' });
    await waitFor(() => expect(result.current.posts[0]?.id).toBe('room-b-post'));

    await act(async () => {
      finishMove();
      await pending;
    });
    expect(result.current.posts.map((item) => item.id)).toEqual(['room-b-post']);
  });

  it('keeps the latest rooms when a save finishes after a newer reload', async () => {
    const room = (id: string) => ({ id, name: id, defaultView: 'feed', columns: [], groups: [] });
    service.listRooms.mockResolvedValue([room('rooms-1')]);
    let finishSave: () => void = () => undefined;
    service.saveRoom.mockImplementation(
      () => new Promise((resolve) => { finishSave = () => resolve(room('saved')); }),
    );

    const { result } = renderHook(() => useWorkspaceRooms());
    await waitFor(() => expect(result.current.rooms[0]?.id).toBe('rooms-1'));

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.saveRoom(room('x'));
    });
    service.listRooms.mockResolvedValue([room('rooms-2')]);
    await act(async () => {
      finishSave();
      await pending;
    });
    expect(result.current.rooms.map((item) => item.id)).toEqual(['rooms-2']);
  });

  it('reports a first-load failure as a page error and clears it after a successful retry', async () => {
    service.listRooms.mockRejectedValueOnce(new ApiNetworkError());
    const { result } = renderHook(() => useWorkspaceRooms());
    await waitFor(() => expect(result.current.pageError).toBe('network'));
    service.listRooms.mockResolvedValue([]);
    await act(async () => {
      await result.current.reload();
    });
    expect(result.current.pageError).toBeNull();
  });

  it('reloads the posts even when a post was saved but its attachment upload failed', async () => {
    service.listPosts.mockReset();
    service.listPosts.mockResolvedValue(page([]));
    service.createPost.mockRejectedValue(new Error('글은 저장했지만 첨부 파일을 올리지 못했습니다.'));
    const { result } = renderHook(() => useWorkspacePosts('room-a'));
    await waitFor(() => expect(service.listPosts).toHaveBeenCalledTimes(1));
    await act(async () => {
      await expect(
        result.current.createPost({ title: 't', body: '', columnId: null, files: [], removedAttachmentIds: [] }),
      ).rejects.toThrow('첨부 파일을 올리지 못했습니다.');
    });
    expect(service.listPosts).toHaveBeenCalledTimes(2);
  });

  it('loads 20 posts first and appends the next page by cursor without duplicates', async () => {
    service.listPosts.mockReset();
    service.listPosts
      .mockResolvedValueOnce(page(items('p', 20), 'cur-1', 45))
      .mockResolvedValueOnce(page([...items('p', 1, 19), ...items('p', 20, 20)], null, 45));
    const { result } = renderHook(() => useWorkspacePosts('room-a'));
    await waitFor(() => expect(result.current.posts).toHaveLength(20));
    expect(service.listPosts).toHaveBeenCalledWith('room-a', { size: 20, cursor: null, columnId: null });
    expect(result.current.flat).toMatchObject({ totalCount: 45, hasMore: true, loadingMore: false });

    await act(async () => {
      await result.current.loadMore();
    });
    expect(service.listPosts).toHaveBeenLastCalledWith('room-a', { size: 20, cursor: 'cur-1', columnId: null });
    expect(result.current.posts).toHaveLength(40);
    expect(new Set(result.current.posts.map((item) => item.id)).size).toBe(40);
    expect(result.current.flat.hasMore).toBe(false);
  });

  it('pages each kanban column on its own and keeps the other columns untouched', async () => {
    service.listPosts.mockReset();
    service.listPosts.mockImplementation((_room: string, query: { columnId?: string | null; cursor?: string | null }) => {
      if (query.columnId === 'c1') {
        return Promise.resolve(query.cursor ? page(items('a', 5, 20), null, 25) : page(items('a', 20), 'cur-a', 25));
      }
      return Promise.resolve(page(items('b', 3), null, 3));
    });
    const { result } = renderHook(() => useWorkspacePosts('room-a', 'columns', ['c1', 'c2']));
    await waitFor(() => expect(result.current.posts).toHaveLength(23));
    expect(result.current.columns.c1).toMatchObject({ totalCount: 25, hasMore: true });
    expect(result.current.columns.c2).toMatchObject({ totalCount: 3, hasMore: false });

    await act(async () => {
      await result.current.loadMore('c1');
    });
    expect(service.listPosts).toHaveBeenLastCalledWith('room-a', { size: 20, cursor: 'cur-a', columnId: 'c1' });
    expect(result.current.posts).toHaveLength(28);
    expect(result.current.columns.c2.totalCount).toBe(3);
  });

  it('refreshes after a change with at least the number of posts already loaded', async () => {
    service.listPosts.mockReset();
    service.listPosts
      .mockResolvedValueOnce(page(items('p', 20), 'cur-1', 40))
      .mockResolvedValueOnce(page(items('p', 20, 20), null, 40))
      .mockResolvedValue(page(items('p', 40), null, 40));
    service.createPost.mockResolvedValue(undefined);
    const { result } = renderHook(() => useWorkspacePosts('room-a'));
    await waitFor(() => expect(result.current.posts).toHaveLength(20));
    await act(async () => {
      await result.current.loadMore();
    });
    await act(async () => {
      await result.current.createPost({ title: 't', body: '', columnId: null, files: [], removedAttachmentIds: [] });
    });
    expect(service.listPosts).toHaveBeenLastCalledWith('room-a', { size: 40, cursor: null, columnId: null });
    expect(result.current.posts).toHaveLength(40);
  });

  it('shows a load-more failure on that list only and succeeds on retry', async () => {
    service.listPosts.mockReset();
    service.listPosts.mockResolvedValueOnce(page(items('p', 20), 'cur-1', 30));
    const { result } = renderHook(() => useWorkspacePosts('room-a'));
    await waitFor(() => expect(result.current.posts).toHaveLength(20));
    service.listPosts.mockRejectedValueOnce(new Error('연결 실패'));
    await act(async () => {
      await result.current.loadMore();
    });
    expect(result.current.flat.error).toBe('연결 실패');
    expect(result.current.error).toBeNull();
    expect(result.current.posts).toHaveLength(20);
    service.listPosts.mockResolvedValueOnce(page(items('p', 10, 20), null, 30));
    await act(async () => {
      await result.current.loadMore();
    });
    expect(result.current.flat.error).toBeNull();
    expect(result.current.posts).toHaveLength(30);
  });
});

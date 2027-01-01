import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { RoomNav } from '../src/pages/groupware/community/works/components/RoomNav';
import { useRoomUnread } from '../src/pages/groupware/community/works/hooks/useRoomUnread';

const api = vi.hoisted(() => ({ fetchUnread: vi.fn(), markRoomRead: vi.fn() }));
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => api);

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const noop = () => {};

describe('안 읽은 글 표시', () => {
  it('연 방은 읽음으로 남기고 숫자를 빼며, 읽음을 남긴 뒤에 센다', async () => {
    const order: string[] = [];
    api.markRoomRead.mockImplementation(async () => { order.push('read'); });
    api.fetchUnread.mockImplementation(async () => { order.push('count'); return [{ roomId: '1', count: 3 }, { roomId: '2', count: 5 }]; });
    const { result } = renderHook(() => useRoomUnread(true, '1'));
    await waitFor(() => expect(result.current.get('2')).toBe(5));
    expect(result.current.has('1')).toBe(false);
    expect(order).toEqual(['read', 'count']);
  });

  it('조회에 실패하면 숫자를 보이지 않는다', async () => {
    api.fetchUnread.mockRejectedValue(new Error('no table'));
    const { result } = renderHook(() => useRoomUnread(true, null));
    await waitFor(() => expect(api.fetchUnread).toHaveBeenCalled());
    expect(result.current.size).toBe(0);
  });

  it('방 이름 옆에 수를, 접은 구역에는 점을 보인다', () => {
    const items = [{ type: 'ROOM' as const, id: '2', name: '소통방' }];
    const props = { keyword: '', selectedKey: null, favorites: new Set<string>(), favoritesLoading: false, onToggleSection: noop, onToggleFavorite: noop, onSelect: noop, unread: new Map([['2', 120]]) };
    const sections = [{ id: 'all' as const, title: '전체', items }];
    const { rerender } = render(<RoomNav {...props} sections={sections} collapsed={[]} />);
    expect(screen.getByLabelText('새 글·변경 120건').textContent).toBe('99+');
    rerender(<RoomNav {...props} sections={sections} collapsed={['all']} />);
    expect(screen.getByRole('img', { name: '전체에 안 읽은 글 있음' })).toBeTruthy();
  });
});

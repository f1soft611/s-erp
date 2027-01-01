import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomNav } from '../src/pages/groupware/community/works/components/RoomNav';
import type { NavSection } from '../src/pages/groupware/community/works/data/roomNav';
import { useRoomFavorites } from '../src/pages/groupware/community/works/hooks/useRoomFavorites';

const api = vi.hoisted(() => ({ fetchFavorites: vi.fn(), setFavorite: vi.fn() }));
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => api);

const sections: NavSection[] = [
  { id: 'favorite', title: '★ 관심', items: [{ type: 'APP', id: '1', name: '점검대장' }] },
  { id: 'all', title: '전체', items: [{ type: 'ROOM', id: '1', name: '회의방' }] },
];

function show(props: Partial<Parameters<typeof RoomNav>[0]> = {}) {
  const handlers = { onToggleSection: vi.fn(), onToggleFavorite: vi.fn(), onSelect: vi.fn() };
  render(
    <RoomNav sections={sections} keyword="" selectedKey="ROOM:1" favorites={new Set(['APP:1'])}
      favoritesLoading={false} collapsed={[]} {...handlers} {...props} />,
  );
  return handlers;
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('RoomNav', () => {
  it('항목을 고르고 별을 누른다', () => {
    const handlers = show();
    fireEvent.click(screen.getByRole('button', { name: '회의방' }));
    expect(handlers.onSelect).toHaveBeenCalledWith({ type: 'ROOM', id: '1', name: '회의방' });
    const star = screen.getByRole('button', { name: '점검대장 관심 해제' });
    expect(star.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: '회의방 관심 등록' }));
    expect(handlers.onToggleFavorite).toHaveBeenCalledWith({ type: 'ROOM', id: '1', name: '회의방' });
    expect(handlers.onSelect).toHaveBeenCalledTimes(1);
  });

  it('접은 구역은 항목을 숨기고 제목을 누르면 편다', () => {
    const handlers = show({ collapsed: ['all'] });
    expect(screen.queryByRole('button', { name: '회의방' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '전체' }));
    expect(handlers.onToggleSection).toHaveBeenCalledWith('all');
  });

  it('검색 결과가 없으면 알려 준다', () => {
    show({ sections: [], keyword: '없음' });
    expect(screen.getByText('검색 결과가 없습니다.')).toBeTruthy();
  });
});

describe('useRoomFavorites', () => {
  const item = { type: 'ROOM' as const, id: '1', name: '회의방' };

  it('저장에 실패하면 별을 되돌리고 문구를 보인다', async () => {
    api.fetchFavorites.mockResolvedValue([]);
    api.setFavorite.mockRejectedValue(new Error('x'));
    const { result } = renderHook(() => useRoomFavorites(true));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.toggle(item));
    expect(result.current.favorites.has('ROOM:1')).toBe(false);
    expect(result.current.error?.text).toBe('관심 설정을 저장하지 못했습니다.');
  });

  it('저장 중에 다시 눌러도 요청은 한 번이다', async () => {
    api.fetchFavorites.mockResolvedValue([]);
    let done = () => {};
    api.setFavorite.mockReturnValue(new Promise<void>((resolve) => { done = resolve; }));
    const { result } = renderHook(() => useRoomFavorites(true));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => { void result.current.toggle(item); });
    act(() => { void result.current.toggle(item); });
    await act(async () => done());
    expect(api.setFavorite).toHaveBeenCalledTimes(1);
    expect(result.current.favorites.has('ROOM:1')).toBe(true);
  });

  it('저장까지 실패해도 조회 재시도는 남는다', async () => {
    api.fetchFavorites.mockRejectedValue(new Error('x'));
    api.setFavorite.mockRejectedValue(new Error('x'));
    const { result } = renderHook(() => useRoomFavorites(true));
    await waitFor(() => expect(result.current.error?.retry).toBe(true));
    await act(() => result.current.toggle(item));
    expect(result.current.error?.retry).toBe(true);
  });

  it('저장 중에 다시 읽어도 누른 별이 유지된다', async () => {
    api.fetchFavorites.mockRejectedValueOnce(new Error('x')).mockResolvedValue([]);
    let done = () => {};
    api.setFavorite.mockReturnValue(new Promise<void>((resolve) => { done = resolve; }));
    const { result } = renderHook(() => useRoomFavorites(true));
    await waitFor(() => expect(result.current.error?.retry).toBe(true));
    act(() => { void result.current.toggle(item); });
    await act(() => result.current.reload());
    expect(result.current.favorites.has('ROOM:1')).toBe(true);
    await act(async () => done());
  });

  it('조회에 실패하면 다시 읽을 수 있다', async () => {
    api.fetchFavorites.mockRejectedValueOnce(new Error('x')).mockResolvedValue([{ type: 'ROOM', id: '1' }]);
    const { result } = renderHook(() => useRoomFavorites(true));
    await waitFor(() => expect(result.current.error?.retry).toBe(true));
    await act(() => result.current.reload());
    expect(result.current.favorites.has('ROOM:1')).toBe(true);
    expect(result.current.error).toBeNull();
  });
});

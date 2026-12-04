import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardMenuTree } from '../src/pages/dashboard/components/DashboardMenuTree';
import { subscribeAuthChange } from '../src/shared/services/authService';

const readable = { read: true, create: false, update: false, delete: false };

function renderTree(
  permissions = readable,
  onMenuSelect = vi.fn(),
) {
  render(
    <DashboardMenuTree
      selectedModule={{
        id: 'groupware',
        name: '그룹웨어',
        icon: null,
        tree: [
          {
            id: 'notice',
            menuId: 210,
            name: '공지사항',
            path: '/groupware/notice',
            permissions,
          },
        ],
        menus: [],
      }}
      expandedItemIds={[]}
      selectedMenuId=""
      onMenuSelect={onMenuSelect}
    />,
  );
  return onMenuSelect;
}

describe('메뉴 새 창으로 열기', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('우클릭 메뉴의 "새 창으로 열기"가 해당 경로를 새 창으로 연다', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onMenuSelect = renderTree();

    fireEvent.contextMenu(screen.getByText('공지사항'));
    fireEvent.click(screen.getByRole('menuitem', { name: '새 창으로 열기' }));

    expect(open).toHaveBeenCalledWith('/groupware/notice', '_blank', 'noopener');
    expect(onMenuSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
  ])('%s+클릭은 새 창을 열고 현재 화면은 바꾸지 않는다', (_name, modifier) => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onMenuSelect = renderTree();

    fireEvent.click(screen.getByText('공지사항'), modifier);

    expect(open).toHaveBeenCalledWith('/groupware/notice', '_blank', 'noopener');
    expect(onMenuSelect).not.toHaveBeenCalled();
  });

  it('휠(가운데) 클릭은 새 창을 열고 현재 화면은 바꾸지 않는다', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onMenuSelect = renderTree();

    fireEvent(
      screen.getByText('공지사항'),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('/groupware/notice', '_blank', 'noopener');
    expect(onMenuSelect).not.toHaveBeenCalled();
  });

  it('행의 새 창 아이콘 버튼이 해당 경로를 열고 화면은 바꾸지 않는다', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onMenuSelect = renderTree();

    fireEvent.click(screen.getByRole('button', { name: '새 창으로 열기: 공지사항' }));

    expect(open).toHaveBeenCalledWith('/groupware/notice', '_blank', 'noopener');
    expect(onMenuSelect).not.toHaveBeenCalled();
  });

  it('일반 클릭은 기존처럼 화면만 이동한다', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onMenuSelect = renderTree();

    fireEvent.click(screen.getByText('공지사항'));

    expect(onMenuSelect).toHaveBeenCalledWith('notice');
    expect(open).not.toHaveBeenCalled();
  });

  it('읽기 권한이 없는 메뉴에는 새 창 진입점이 없다', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderTree({ ...readable, read: false });

    fireEvent.contextMenu(screen.getByText('공지사항'));
    fireEvent.click(screen.getByText('공지사항'), { ctrlKey: true });

    expect(screen.queryByRole('menuitem', { name: '새 창으로 열기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '새 창으로 열기: 공지사항' })).not.toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
  });
});

describe('창 간 로그아웃 동기화', () => {
  const fireStorage = (init: StorageEventInit) =>
    window.dispatchEvent(new StorageEvent('storage', init));

  it('다른 창에서 인증 정보가 삭제되면 인증 변경을 통지한다', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuthChange(listener);

    fireStorage({ key: 's-erp-auth', oldValue: '{}', newValue: null });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('토큰 갱신이나 다른 키 변경에는 통지하지 않는다', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuthChange(listener);

    fireStorage({ key: 's-erp-auth', oldValue: '{}', newValue: '{"a":1}' });
    fireStorage({ key: 'other', oldValue: 'x', newValue: null });
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
    fireStorage({ key: 's-erp-auth', oldValue: '{}', newValue: null });
    expect(listener).not.toHaveBeenCalled();
  });
});

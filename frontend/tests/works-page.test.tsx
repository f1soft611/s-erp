import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorksPage } from '../src/pages/groupware/community/works/WorksPage';

const api = vi.hoisted(() => ({ fetchApps: vi.fn(), saveApp: vi.fn() }));
const picked = vi.fn();
vi.mock('../src/pages/groupware/community/works/services/works.service', () => api);
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => ({
  fetchCurrentMember: vi.fn().mockResolvedValue(null),
}));
vi.mock('../src/pages/groupware/community/workspace/WorkspacePage', () => ({
  WorkspacePage: ({ sheets }: { sheets: { nav: (keyword: string, onPick: () => void) => React.ReactNode; content: React.ReactNode; onLeave: () => Promise<boolean>; onCreate: () => void } }) => (
    <div>
      {sheets.nav('', picked)}
      <button type="button" onClick={() => void sheets.onLeave()}>영업방</button>
      <button type="button" onClick={() => sheets.onCreate()}>새 표</button>
      {sheets.content ?? <div>협업방 화면</div>}
    </div>
  ),
}));
vi.mock('../src/pages/groupware/community/works/components/SheetView', () => ({
  SheetView: ({ appId, onDirtyChange }: { appId: number; onDirtyChange: (dirty: boolean) => void }) => (
    <button type="button" onClick={() => onDirtyChange(true)}>표 {appId} 수정하기</button>
  ),
}));
vi.mock('../src/shared/components/PageHeader', () => ({ PageHeader: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  api.fetchApps.mockResolvedValue([
    { appId: 1, name: '정비대장', myLevel: 'write' },
    { appId: 2, name: '점검대장', myLevel: 'read' },
  ]);
});
afterEach(cleanup);

function show() {
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <WorksPage
          selectedModule={{ id: 'groupware', name: '그룹웨어' } as never}
          currentMenuName="Works"
          content={{ description: '' } as never}
          selectedMenuPermissions={{ read: true, create: true } as never}
        />
      ),
    },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('WorksPage', () => {
  it('opens the rooms first and shows the table when picked', async () => {
    show();
    expect(screen.getByText('협업방 화면')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    expect(await screen.findByRole('button', { name: '표 1 수정하기' })).toBeTruthy();
    expect(screen.queryByText('협업방 화면')).toBeNull();
  });

  it('reopens the last table after a reload, and the rooms once one is picked', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: '점검대장' }));
    await screen.findByRole('button', { name: '표 2 수정하기' });
    cleanup();
    show();
    expect(await screen.findByRole('button', { name: '표 2 수정하기' })).toBeTruthy();
    click('영업방');
    await screen.findByText('협업방 화면');
    cleanup();
    show();
    expect(screen.getByText('협업방 화면')).toBeTruthy();
  });

  it('opens the rooms when the remembered table is gone', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: '점검대장' }));
    await screen.findByRole('button', { name: '표 2 수정하기' });
    cleanup();
    api.fetchApps.mockResolvedValue([{ appId: 1, name: '정비대장', myLevel: 'write' }]);
    show();
    expect(await screen.findByText('협업방 화면')).toBeTruthy();
  });

  it('asks before making a new table over unsaved edits', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    fireEvent.click(await screen.findByRole('button', { name: '표 1 수정하기' }));
    click('새 표');
    fireEvent.click(await screen.findByRole('button', { name: '계속 편집' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('dialog', { name: '새 업무 표' })).toBeNull();
    click('새 표');
    fireEvent.click(await screen.findByRole('button', { name: '버리고 이동' }));
    expect(await screen.findByRole('dialog', { name: '새 업무 표' })).toBeTruthy();
  });

  it('asks before switching tables with unsaved edits', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    fireEvent.click(await screen.findByRole('button', { name: '표 1 수정하기' }));
    click('점검대장');
    fireEvent.click(await screen.findByRole('button', { name: '계속 편집' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByRole('button', { name: '표 1 수정하기' })).toBeTruthy();
    picked.mockClear();
    click('점검대장');
    expect(picked).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByRole('button', { name: '버리고 이동' }));
    expect(await screen.findByRole('button', { name: '표 2 수정하기' })).toBeTruthy();
  });

  it('returns to the rooms when a room is picked, asking first over unsaved edits', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    fireEvent.click(await screen.findByRole('button', { name: '표 1 수정하기' }));
    click('영업방');
    fireEvent.click(await screen.findByRole('button', { name: '버리고 이동' }));
    expect(await screen.findByText('협업방 화면')).toBeTruthy();
  });

  it('switches to the rooms when a room notification arrives', async () => {
    const router = show();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    await router.navigate('/groupware/community/workspace', { state: { workspaceTarget: { roomId: '3' } } });
    expect(await screen.findByText('협업방 화면')).toBeTruthy();
  });

  it('asks before leaving the page with unsaved edits', async () => {
    const router = show();
    fireEvent.click(await screen.findByRole('button', { name: '정비대장' }));
    fireEvent.click(await screen.findByRole('button', { name: '표 1 수정하기' }));
    await router.navigate('/other');
    expect(await screen.findByRole('button', { name: '변경사항 버리고 이동' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
  });

  it('opens the table a notification points to', async () => {
    const router = show();
    await screen.findByRole('button', { name: '정비대장' });
    await router.navigate('/groupware/community/workspace', { state: { worksTarget: { appId: 2 } } });
    expect(await screen.findByRole('button', { name: '표 2 수정하기' })).toBeTruthy();
  });
});

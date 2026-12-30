import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { groupTodos, todayProgress } from '../src/pages/dashboard/overview/todo/data/todoViews';
import { useTodos } from '../src/pages/dashboard/overview/todo/hooks/useTodos';
import type { Todo, TodoBoard } from '../src/pages/dashboard/overview/todo/types/todo';
import { apiGet, apiPut } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
}));

const TODAY = '2026-12-30';
const todo = (todoId: number, extra: Partial<Todo> = {}): Todo => ({
  todoId, parentTodoId: null, listId: null, title: `t${todoId}`, description: null, dueDate: null,
  priority: 4, sortNo: todoId, doneAt: null, labelIds: [], ...extra,
});
const board = (todos: Todo[], extra: Partial<TodoBoard> = {}): TodoBoard => ({ todos, lists: [], labels: [], ...extra });
const ids = (groups: { todos: Todo[] }[]) => groups.map((group) => group.todos.map((item) => item.todoId));

describe('todo views', () => {
  it('splits today into overdue and today, ordered by priority then manual order', () => {
    const groups = groupTodos(board([
      todo(1, { dueDate: TODAY }), todo(2, { dueDate: TODAY, priority: 1 }), todo(3, { dueDate: '2026-12-28' }),
      todo(4), todo(5, { dueDate: TODAY, doneAt: `${TODAY}T09:00:00` }),
    ]), 'today', TODAY);
    expect(groups.map((group) => group.title)).toEqual(['지남', '오늘']);
    expect(ids(groups)).toEqual([[3], [2, 1]]);
  });

  it('keeps seven days in upcoming and later days only when used', () => {
    const groups = groupTodos(board([todo(1, { dueDate: '2027-01-02' }), todo(2, { dueDate: '2027-02-01' })]), 'upcoming', TODAY);
    expect(groups.map((group) => group.date)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
      '2027-01-04', '2027-01-05', '2027-01-06', '2027-02-01']);
    expect(groups[2]).toMatchObject({ title: '1월 2일 (토)' });
    expect(ids(groups)[2]).toEqual([1]);
  });

  it('groups all by list with inbox first and subtasks under their parent', () => {
    const data = board([todo(1, { listId: 9 }), todo(2), todo(3, { parentTodoId: 2, sortNo: 0 }), todo(4, { labelIds: [5] })], {
      lists: [{ listId: 9, name: '영업', color: null }],
    });
    const groups = groupTodos(data, 'all', TODAY);
    expect(groups.map((group) => group.title)).toEqual(['기본함', '영업']);
    expect(ids(groups)).toEqual([[2, 3, 4], [1]]);
    expect(ids(groupTodos(data, 'inbox', TODAY))).toEqual([[2, 3, 4]]);
    expect(ids(groupTodos(data, 'list:9', TODAY))).toEqual([[1]]);
    expect(ids(groupTodos(data, 'label:5', TODAY))).toEqual([[4]]);
  });

  it('shows a dated subtask on its own day', () => {
    expect(ids(groupTodos(board([todo(1), todo(2, { parentTodoId: 1, dueDate: TODAY })]), 'today', TODAY))).toEqual([[2]]);
  });

  it('counts today progress including subtasks and anything finished today', () => {
    expect(todayProgress([
      todo(1, { dueDate: TODAY }), todo(2, { dueDate: '2026-12-01' }), todo(3, { dueDate: '2027-01-01' }),
      todo(4, { doneAt: `${TODAY}T10:00:00` }), todo(5, { parentTodoId: 4, doneAt: `${TODAY}T10:00:00` }),
      todo(6, { doneAt: '2026-12-29T10:00:00' }),
    ], TODAY)).toEqual({ done: 2, total: 4 });
  });
});

describe('useTodos', () => {
  const get = vi.mocked(apiGet);
  const put = vi.mocked(apiPut);
  let server: Todo[];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 30, 9, 0));
    vi.clearAllMocks();
    server = [todo(1), todo(2, { parentTodoId: 1 })];
    get.mockImplementation((async () => ({ item: board(server.map((item) => ({ ...item }))) })) as typeof apiGet);
    put.mockResolvedValue({} as never);
  });
  afterEach(() => { vi.useRealTimers(); });

  const mount = async () => {
    const hook = renderHook(() => useTodos(0));
    await waitFor(() => expect(hook.result.current.board).not.toBeNull());
    return hook;
  };

  it('completes a parent with its subtasks at once and rolls back when saving fails', async () => {
    let fail: (cause: Error) => void = () => {};
    put.mockImplementation(() => new Promise((_, reject) => { fail = reject; }) as never);
    const hook = await mount();
    act(() => { void hook.result.current.toggle(hook.result.current.board!.todos[0]); });
    expect(hook.result.current.board!.todos.map((item) => item.doneAt?.slice(0, 10))).toEqual([TODAY, TODAY]);
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await act(async () => fail(new Error('저장 실패')));
    expect(hook.result.current.board!.todos.map((item) => item.doneAt)).toEqual([null, null]);
    expect(hook.result.current.actionError).toBe('저장 실패');
  });

  it('sends two quick toggles one after another and keeps the last state', async () => {
    const release: (() => void)[] = [];
    put.mockImplementation(((path: string, body: { done: boolean }) => new Promise<void>((resolve) => {
      release.push(() => { server = server.map((item) => ({ ...item, doneAt: body.done ? `${TODAY}T09:00:00` : null })); resolve(); });
    })) as never);
    const hook = await mount();
    act(() => { void hook.result.current.toggle(hook.result.current.board!.todos[0]); });
    act(() => { void hook.result.current.toggle(hook.result.current.board!.todos[0]); });
    await waitFor(() => expect(release).toHaveLength(1));
    await act(async () => release[0]());
    await waitFor(() => expect(release).toHaveLength(2));
    // 첫 저장 뒤의 서버 상태가 화면의 마지막 선택을 덮지 않는다.
    expect(hook.result.current.board!.todos[0].doneAt).toBeNull();
    await act(async () => release[1]());
    expect(put.mock.calls.map((call) => (call[1] as { done: boolean }).done)).toEqual([true, false]);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(hook.result.current.board!.todos[0].doneAt).toBeNull();
  });

  it('takes the new date as today when reloaded after midnight', async () => {
    const hook = await mount();
    expect(hook.result.current.today).toBe(TODAY);
    vi.setSystemTime(new Date(2026, 11, 31, 0, 5));
    act(() => hook.result.current.reload());
    await waitFor(() => expect(hook.result.current.today).toBe('2026-12-31'));
    expect(get.mock.calls.at(-1)![0]).toContain('today=2026-12-31');
  });
});

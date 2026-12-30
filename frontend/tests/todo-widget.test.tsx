import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { TodoWidget } from '../src/pages/dashboard/overview/todo/components/TodoWidget';
import { widgetOf } from '../src/pages/dashboard/overview/data/widgetCatalog';
import { apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import type { Todo } from '../src/pages/dashboard/overview/todo/types/todo';

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(),
}));

const todo = (todoId: number, title: string, extra: Partial<Todo> = {}): Todo => ({
  todoId, parentTodoId: null, listId: null, title, description: null, dueDate: null,
  priority: 4, sortNo: todoId, doneAt: null, labelIds: [], ...extra,
});
const board = {
  todos: [
    todo(1, '견적서 회신', { dueDate: '2026-12-30', listId: 4, priority: 1 }),
    todo(2, '교육자료 정리'),
    todo(3, '재고 확인', { dueDate: '2026-12-31' }),
    todo(4, '아침 점검', { doneAt: '2026-12-30T08:00:00' }),
  ],
  lists: [{ listId: 4, name: '영업', color: null }],
  labels: [{ labelId: 5, name: '전화' }],
};

const mount = async () => {
  render(<ThemeProvider theme={createAppTheme('light')}><TodoWidget refreshToken={0} /></ThemeProvider>);
  await screen.findByText('견적서 회신');
};
const input = () => screen.getByRole('textbox', { name: '할 일 입력' });
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const enter = (extra = {}) => fireEvent.keyDown(input(), { key: 'Enter', ...extra });

describe('todo widget', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 30, 9, 0));
    vi.clearAllMocks();
    vi.mocked(apiGet).mockResolvedValue({ item: board } as never);
    vi.mocked(apiPost).mockResolvedValue({} as never);
    vi.mocked(apiPut).mockResolvedValue({} as never);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('shows today with its progress and switches tabs', async () => {
    await mount();
    expect(screen.getByText('완료 1 / 전체 2')).toBeInTheDocument();
    expect(screen.queryByText('재고 확인')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다음' }));
    expect(screen.getByText('재고 확인')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '전체' }));
    expect(screen.getByText('교육자료 정리')).toBeInTheDocument();
    expect(screen.queryByText('아침 점검')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '완료 1' }));
    expect(screen.getByText('아침 점검')).toBeInTheDocument();
  });

  it('adds one line with Enter, reusing existing names and creating new ones', async () => {
    await mount();
    type('회신 내일 #영업 @전화 @긴급 p1');
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/todos', {
      title: '회신', dueDate: '2026-12-31', priority: 1, listId: 4, newListName: null, labelIds: [5], newLabelNames: ['긴급'],
    }));
    await waitFor(() => expect(input()).toHaveValue(''));
  });

  it('dates a plain line added on the today tab', async () => {
    await mount();
    type('전화 돌리기');
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalled());
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '전화 돌리기', dueDate: '2026-12-30', priority: 4 });
  });

  it('ignores Enter while composing Korean and while saving', async () => {
    let finish: () => void = () => {};
    vi.mocked(apiPost).mockImplementation(() => new Promise<never>((resolve) => { finish = () => resolve({} as never); }));
    await mount();
    type('회신');
    enter({ isComposing: true });
    expect(apiPost).not.toHaveBeenCalled();
    enter();
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    await act(async () => finish());
    expect(apiPost).toHaveBeenCalledTimes(1);
  });

  it('keeps a dismissed word in the title', async () => {
    await mount();
    type('회의 내일');
    fireEvent.click(screen.getByTitle('내일 인식 해제'));
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalled());
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '회의 내일', dueDate: '2026-12-30' });
  });

  it('keeps what was typed and shows why saving failed', async () => {
    vi.mocked(apiPost).mockRejectedValue(new Error('목록 이름은 1~50자로 입력하세요.'));
    await mount();
    type('회신 #길다');
    enter();
    expect(await screen.findByText('목록 이름은 1~50자로 입력하세요.')).toBeInTheDocument();
    expect(input()).toHaveValue('회신 #길다');
  });

  it('completes a todo with one click', async () => {
    await mount();
    fireEvent.click(screen.getByRole('checkbox', { name: '견적서 회신 완료' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1/done', { done: true }));
  });

  it('offers a retry inside the widget when loading fails', async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error('down'));
    render(<ThemeProvider theme={createAppTheme('light')}><TodoWidget refreshToken={0} /></ThemeProvider>);
    const section = screen.getByRole('region', { name: '내 할 일' });
    fireEvent.click(await within(section).findByRole('button', { name: '할 일 다시 조회' }));
    expect(await within(section).findByText('견적서 회신')).toBeInTheDocument();
  });

  it('names the parent of a subtask in a date view', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: { ...board, todos: [...board.todos, todo(9, '단가 확인', { parentTodoId: 2, dueDate: '2026-12-30' })] } } as never);
    await mount();
    expect(screen.getByText('↳ 교육자료 정리')).toBeInTheDocument();
  });

  it('uses the new day for a line typed after midnight', async () => {
    await mount();
    vi.setSystemTime(new Date(2026, 11, 31, 0, 5));
    type('아침 회의');
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalled());
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ dueDate: '2026-12-31' });
  });

  it('reloads when the window is looked at on a new day', async () => {
    await mount();
    vi.setSystemTime(new Date(2026, 11, 31, 8, 0));
    fireEvent.focus(window);
    await waitFor(() => expect(vi.mocked(apiGet).mock.calls.at(-1)![0]).toContain('today=2026-12-31'));
  });

  it('keeps every word of a dismissed two-word date in the title', async () => {
    await mount();
    type('보고 다음주 금요일');
    fireEvent.click(screen.getByTitle('다음주 금요일 인식 해제'));
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalled());
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '보고 다음주 금요일', dueDate: '2026-12-30' });
  });

  it('is a one column widget that leaves the list name to the full view', async () => {
    expect(widgetOf('gw.task').size).toBe('medium');
    await mount();
    expect(screen.queryByText('영업')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));
    const list = within(await screen.findByRole('dialog', { name: '내 할 일' })).getByTestId('todo-list');
    expect(within(list).getByText('영업')).toBeInTheDocument();
  });
});

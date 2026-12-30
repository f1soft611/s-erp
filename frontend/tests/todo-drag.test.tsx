import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { TodoWidget } from '../src/pages/dashboard/overview/todo/components/TodoWidget';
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
  todos: [todo(1, '첫째'), todo(2, '둘째'), todo(3, '셋째'), todo(4, '내일 일', { dueDate: '2026-12-31', labelIds: [5] })],
  lists: [], labels: [{ labelId: 5, name: '전화' }],
};

async function open(name: RegExp) {
  render(<ThemeProvider theme={createAppTheme('light')}><TodoWidget refreshToken={0} /></ThemeProvider>);
  await screen.findByRole('button', { name: '전체 보기' });
  await waitFor(() => expect(apiGet).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));
  const dialog = await screen.findByRole('dialog', { name: '내 할 일' });
  fireEvent.click(within(await within(dialog).findByRole('navigation', { name: '할 일 보기' })).getByRole('button', { name }));
  return dialog;
}
const handle = (dialog: HTMLElement, title: string) => within(dialog).getByRole('button', { name: `${title} 순서 바꾸기` });

describe('todo drag', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 30, 9, 0));
    vi.clearAllMocks();
    vi.mocked(apiGet).mockResolvedValue({ item: board } as never);
    vi.mocked(apiPost).mockResolvedValue({} as never);
    vi.mocked(apiPut).mockResolvedValue({} as never);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('reorders the inbox with the arrow keys', async () => {
    const dialog = await open(/^기본함/);
    fireEvent.keyDown(handle(dialog, '둘째'), { key: 'ArrowUp' });
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/order', { todoIds: [2, 1, 3, 4] }));
  });

  it('moves to the next or previous day in upcoming, never before tomorrow', async () => {
    const dialog = await open(/^다음/);
    fireEvent.keyDown(handle(dialog, '내일 일'), { key: 'ArrowUp' });
    expect(apiPut).not.toHaveBeenCalled();
    fireEvent.keyDown(handle(dialog, '내일 일'), { key: 'ArrowDown' });
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/order', { todoId: 4, dueDate: '2027-01-01' }));
  });

  it('has no handle in today, all and label views', async () => {
    const dialog = await open(/^전체/);
    expect(within(dialog).queryByRole('button', { name: /순서 바꾸기/ })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^전화[ 0-9]*$/ }));
    expect(within(dialog).queryByRole('button', { name: /순서 바꾸기/ })).not.toBeInTheDocument();
  });

  it('drops onto another row, and Escape cancels only the drag', async () => {
    const dialog = await open(/^기본함/);
    const target = dialog.querySelector('[data-todo="1"]')!;
    const original = document.elementFromPoint;
    document.elementFromPoint = () => target;
    try {
      fireEvent.pointerDown(handle(dialog, '셋째'), { button: 0 });
      fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.pointerUp(window, { clientX: 1, clientY: 1 });
      expect(apiPut).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog', { name: '내 할 일' })).toBeInTheDocument();
      fireEvent.pointerDown(handle(dialog, '셋째'), { button: 0 });
      fireEvent.pointerUp(window, { clientX: 1, clientY: 1 });
      await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/order', { todoIds: [3, 1, 2, 4] }));
    } finally {
      document.elementFromPoint = original;
    }
  });

  it('puts the order back when saving fails', async () => {
    vi.mocked(apiPut).mockRejectedValue(new Error('같은 목록 안에서만 순서를 바꿀 수 있습니다.'));
    const dialog = await open(/^기본함/);
    fireEvent.keyDown(handle(dialog, '둘째'), { key: 'ArrowUp' });
    expect(await within(dialog).findByText('같은 목록 안에서만 순서를 바꿀 수 있습니다.')).toBeInTheDocument();
    await waitFor(() => expect([...dialog.querySelectorAll('[data-todo]')].map((row) => row.getAttribute('data-todo'))).toEqual(['1', '2', '3', '4']));
  });
});

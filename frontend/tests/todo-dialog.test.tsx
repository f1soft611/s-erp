import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { TodoWidget } from '../src/pages/dashboard/overview/todo/components/TodoWidget';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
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
    todo(1, '견적서 회신', { dueDate: '2026-12-30', listId: 4, description: '참고 https://example.com/a' }),
    todo(2, '교육자료 정리'),
    todo(3, '단가 확인', { parentTodoId: 1, listId: 4 }),
  ],
  lists: [{ listId: 4, name: '영업', color: null }],
  labels: [{ labelId: 5, name: '전화' }],
};
const get = vi.mocked(apiGet);

async function open() {
  render(<ThemeProvider theme={createAppTheme('light')}><TodoWidget refreshToken={0} /></ThemeProvider>);
  await screen.findByText('견적서 회신');
  fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));
  return screen.findByRole('dialog', { name: '내 할 일' });
}
const view = (dialog: HTMLElement, name: string | RegExp) =>
  fireEvent.click(within(within(dialog).getByRole('navigation', { name: '할 일 보기' })).getByRole('button', { name }));
const openTodo = async (dialog: HTMLElement, title: string) => {
  fireEvent.click(within(within(dialog).getByTestId('todo-list')).getByRole('button', { name: new RegExp(`^${title}`) }));
  return within(dialog).findByRole('region', { name: '할 일 상세' });
};
const titleField = (detail: HTMLElement) => within(detail).getByRole('textbox', { name: /^제목/ });

describe('todo dialog', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 30, 9, 0));
    vi.clearAllMocks();
    get.mockImplementation((async (path: string) => {
      if (path.includes('/completed')) {
        const page = Number(/page=(\d+)/.exec(path)![1]);
        return { item: { items: [todo(100 + page, `끝낸 일 ${page}`, { doneAt: '2026-12-01T09:00:00' })], total: 2 } };
      }
      if (path.includes('/search')) return { item: [todo(200, '찾은 미완료'), todo(201, '찾은 완료', { doneAt: '2026-12-01T09:00:00' })] };
      return { item: board };
    }) as typeof apiGet);
    for (const call of [apiPost, apiPut, apiDelete]) vi.mocked(call).mockResolvedValue({} as never);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('switches views and pages through completed items', async () => {
    const dialog = await open();
    view(dialog, /^다음/);
    expect(within(dialog).getByText('12월 31일 (목)')).toBeInTheDocument();
    view(dialog, /^완료/);
    expect(await within(dialog).findByText('끝낸 일 1')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '더 보기' }));
    expect(await within(dialog).findByText('끝낸 일 2')).toBeInTheDocument();
  });

  it('searches open and finished items together', async () => {
    const dialog = await open();
    fireEvent.change(within(dialog).getByRole('textbox', { name: '검색' }), { target: { value: '찾은' } });
    expect(await within(dialog).findByText('찾은 미완료')).toBeInTheDocument();
    expect(within(dialog).getByText('찾은 완료')).toBeInTheDocument();
  });

  it('manages lists and labels and fills them in while viewing one', async () => {
    const dialog = await open();
    fireEvent.click(within(dialog).getByRole('button', { name: '목록 추가' }));
    let form = await screen.findByRole('dialog', { name: '목록 추가' });
    fireEvent.change(within(form).getByRole('textbox', { name: /^이름/ }), { target: { value: '생산' } });
    fireEvent.click(within(form).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/todos/lists', { name: '생산', color: null }));
    fireEvent.click(await within(dialog).findByRole('button', { name: '전화 이름 변경' }));
    form = await screen.findByRole('dialog', { name: '라벨 이름 변경' });
    fireEvent.change(within(form).getByRole('textbox', { name: /^이름/ }), { target: { value: '통화' } });
    fireEvent.click(within(form).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/labels/5', { name: '통화' }));
    view(dialog, /^영업[ 0-9]*$/);
    const input = within(dialog).getByRole('textbox', { name: '할 일 입력' });
    fireEvent.change(input, { target: { value: '새 견적' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/todos',
      expect.objectContaining({ title: '새 견적', listId: 4 })));
    fireEvent.click(within(dialog).getByRole('button', { name: '영업 삭제' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '목록 삭제' })).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/api/v1/groupware/todos/lists/4'));
  });

  it('saves the detail and asks before dropping unsaved changes', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    let detail = await openTodo(dialog, '견적서 회신');
    expect(within(detail).getByRole('link', { name: 'https://example.com/a' })).toBeInTheDocument();
    fireEvent.change(titleField(detail), { target: { value: '견적 다시 회신' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^교육자료 정리/ }));
    const ask = await screen.findByRole('dialog', { name: '저장하지 않은 변경' });
    fireEvent.click(within(ask).getByRole('button', { name: '계속 편집' }));
    detail = await within(dialog).findByRole('region', { name: '할 일 상세' });
    expect(titleField(detail)).toHaveValue('견적 다시 회신');
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1', {
      title: '견적 다시 회신', description: '참고 https://example.com/a', dueDate: '2026-12-30', priority: 4, listId: 4, labelIds: [], showSchedule: false, repeatType: 'NONE', remindType: 'NONE',
    }));
  });

  it('keeps the input and shows the reason when saving the detail fails', async () => {
    vi.mocked(apiPut).mockRejectedValue(new Error('설명은 4000자 이하로 입력하세요.'));
    const dialog = await open();
    view(dialog, /^전체/);
    const detail = await openTodo(dialog, '교육자료 정리');
    fireEvent.change(titleField(detail), { target: { value: '' } });
    expect(within(dialog).getByRole('button', { name: '저장' })).toBeDisabled();
    fireEvent.change(titleField(detail), { target: { value: '바꾼 제목' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await within(detail).findByText('설명은 4000자 이하로 입력하세요.')).toBeInTheDocument();
    expect(titleField(detail)).toHaveValue('바꾼 제목');
  });

  it('saves subtask changes at once without touching the parent form', async () => {
    const dialog = await open();
    const detail = await openTodo(dialog, '견적서 회신');
    fireEvent.change(titleField(detail), { target: { value: '작성 중' } });
    const add = within(detail).getByRole('textbox', { name: '하위 항목 추가' });
    fireEvent.change(add, { target: { value: '납기 확인' } });
    fireEvent.keyDown(add, { key: 'Enter' });
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/api/v1/groupware/todos', { title: '납기 확인', parentTodoId: 1 }));
    fireEvent.click(within(detail).getByRole('checkbox', { name: '단가 확인 완료' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/3/done', { done: true }));
    fireEvent.click(within(detail).getByRole('button', { name: '단가 확인 삭제' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '할 일 삭제' })).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/api/v1/groupware/todos/3'));
    await waitFor(() => expect(titleField(detail)).toHaveValue('작성 중'));
  });

  it('shows one area at a time on a narrow screen', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('759'), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      const dialog = await open();
      expect(within(dialog).queryByRole('navigation', { name: '할 일 보기' })).not.toBeInTheDocument();
      await openTodo(dialog, '견적서 회신');
      expect(within(dialog).getByTestId('todo-list')).not.toBeVisible();
      fireEvent.click(within(dialog).getByRole('button', { name: '목록으로' }));
      fireEvent.click(within(dialog).getByRole('button', { name: '보기 선택' }));
      expect(within(dialog).getByRole('navigation', { name: '할 일 보기' })).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });

  it('gives the list room instead of the view list when the detail is open on a tablet', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('1099'), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      const dialog = await open();
      expect(within(dialog).getByRole('navigation', { name: '할 일 보기' })).toBeInTheDocument();
      await openTodo(dialog, '견적서 회신');
      expect(within(dialog).queryByRole('navigation', { name: '할 일 보기' })).not.toBeInTheDocument();
      expect(within(dialog).getByTestId('todo-list')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: '상세 닫기' }));
      expect(await within(dialog).findByRole('navigation', { name: '할 일 보기' })).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });

  it('checks a search result at once and unchecks it when saving fails', async () => {
    let fail: (cause: Error) => void = () => {};
    vi.mocked(apiPut).mockImplementation(() => new Promise((_, reject) => { fail = reject; }) as never);
    const dialog = await open();
    fireEvent.change(within(dialog).getByRole('textbox', { name: '검색' }), { target: { value: '찾은' } });
    const box = await within(dialog).findByRole('checkbox', { name: '찾은 미완료 완료' });
    fireEvent.click(box);
    expect(within(dialog).getByRole('checkbox', { name: '찾은 미완료 완료' })).toBeChecked();
    await waitFor(() => expect(apiPut).toHaveBeenCalled());
    fail(new Error('저장 실패'));
    await waitFor(() => expect(within(dialog).getByRole('checkbox', { name: '찾은 미완료 완료' })).not.toBeChecked());
  });

  it('keeps the saved values while the list is still being read again', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    const detail = await openTodo(dialog, '교육자료 정리');
    fireEvent.change(titleField(detail), { target: { value: '바꾼 제목' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: '저장' })).toBeDisabled());
    expect(titleField(detail)).toHaveValue('바꾼 제목');
  });

  it('leaves the search when another view is chosen', async () => {
    const dialog = await open();
    const search = within(dialog).getByRole('textbox', { name: '검색' });
    fireEvent.change(search, { target: { value: '찾은' } });
    view(dialog, /^전체/);
    await waitFor(() => expect(search).toHaveValue(''));
  });

  it('says that subtasks are deleted together', async () => {
    const dialog = await open();
    const detail = await openTodo(dialog, '견적서 회신');
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
    expect(within(await screen.findByRole('dialog', { name: '할 일 삭제' })).getByText(/하위 항목 1건도 함께 삭제/)).toBeInTheDocument();
  });

  it('keeps the typed subtask title when renaming fails', async () => {
    vi.mocked(apiPut).mockRejectedValue(new Error('저장 실패'));
    const dialog = await open();
    view(dialog, /^전체/);
    const detail = await openTodo(dialog, '견적서 회신');
    fireEvent.click(within(detail).getByRole('button', { name: '단가 확인' }));
    const field = within(detail).getByRole('textbox', { name: '하위 항목 제목' });
    fireEvent.change(field, { target: { value: '단가 다시 확인' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(await within(detail).findByText('저장 실패')).toBeInTheDocument();
    expect(within(detail).getByRole('textbox', { name: '하위 항목 제목' })).toHaveValue('단가 다시 확인');
  });

  it('keeps the search word and the half-typed line while a detail is open on a phone', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('759'), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      const dialog = await open();
      fireEvent.change(within(dialog).getByRole('textbox', { name: '할 일 입력' }), { target: { value: '쓰던 줄' } });
      await openTodo(dialog, '견적서 회신');
      expect(within(dialog).getByTestId('todo-list')).not.toBeVisible();
      fireEvent.click(within(dialog).getByRole('button', { name: '목록으로' }));
      expect(await within(dialog).findByRole('textbox', { name: '할 일 입력' })).toHaveValue('쓰던 줄');
    } finally {
      window.matchMedia = original;
    }
  });

  it('saves without a label that was deleted after it was picked', async () => {
    let labels = board.labels;
    get.mockImplementation((async () => ({ item: { ...board, labels } })) as typeof apiGet);
    const dialog = await open();
    view(dialog, /^전체/);
    const detail = await openTodo(dialog, '교육자료 정리');
    fireEvent.click(within(detail).getByRole('button', { name: '전화' }));
    labels = [];
    fireEvent.click(within(dialog).getByRole('button', { name: '전화 삭제' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: '라벨 삭제' })).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(within(detail).queryByRole('button', { name: '전화' })).not.toBeInTheDocument());
    fireEvent.change(await within(detail).findByRole('textbox', { name: /^제목/ }), { target: { value: '교육자료 다시' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalled());
    expect(vi.mocked(apiPut).mock.calls[0][1]).toMatchObject({ title: '교육자료 다시', labelIds: [] });
  });

  it('says so when reading again fails inside the dialog', async () => {
    const dialog = await open();
    get.mockRejectedValue(new Error('연결 실패'));
    view(dialog, /^전체/);
    fireEvent.click(within(within(dialog).getByTestId('todo-list')).getByRole('checkbox', { name: '교육자료 정리 완료' }));
    expect(await within(dialog).findByText('할 일을 새로 불러오지 못했습니다.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '다시 조회' })).toBeInTheDocument();
  });

  it('turns the schedule display on in the detail, only with a due date', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    let detail = await openTodo(dialog, '교육자료 정리');
    expect(within(detail).getByRole('switch', { name: '일정에 표시' })).toBeDisabled();
    detail = await openTodo(dialog, '견적서 회신');
    fireEvent.click(within(detail).getByRole('switch', { name: '일정에 표시' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1', expect.objectContaining({ showSchedule: true })));
  });

  it('sets the repeat in the detail, only with a due date, and marks the row', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    let detail = await openTodo(dialog, '교육자료 정리');
    expect(within(detail).getByRole('combobox', { name: '반복' })).toHaveAttribute('aria-disabled', 'true');
    detail = await openTodo(dialog, '견적서 회신');
    fireEvent.mouseDown(within(detail).getByRole('combobox', { name: '반복' }));
    fireEvent.click(await screen.findByRole('option', { name: '매주' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1', expect.objectContaining({ repeatType: 'WEEKLY' })));
  });

  it('shows how often a todo repeats on its row', async () => {
    get.mockResolvedValue({ item: { ...board, todos: [todo(1, '견적서 회신', { dueDate: '2026-12-30', repeatType: 'WEEKDAY' })] } } as never);
    const dialog = await open();
    expect(within(within(dialog).getByTestId('todo-list')).getByText('평일')).toBeInTheDocument();
  });

  it('sets a reminder in the detail and marks the row', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    let detail = await openTodo(dialog, '교육자료 정리');
    expect(within(detail).getByRole('combobox', { name: '알림' })).toHaveAttribute('aria-disabled', 'true');
    detail = await openTodo(dialog, '견적서 회신');
    fireEvent.mouseDown(within(detail).getByRole('combobox', { name: '알림' }));
    fireEvent.click(await screen.findByRole('option', { name: '당일' }));
    expect(within(detail).getByLabelText('알림 시각')).toHaveValue('09:00');
    expect(within(detail).getByText('이미 지난 시각이라 알리지 않습니다.')).toBeInTheDocument();
    fireEvent.change(within(detail).getByLabelText('알림 시각'), { target: { value: '17:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/api/v1/groupware/todos/1',
      expect.objectContaining({ remindType: 'SAME_DAY', remindTime: '17:30' })));
  });

  it('shows the reminder time on a row', async () => {
    get.mockResolvedValue({ item: { ...board, todos: [todo(1, '견적서 회신', { dueDate: '2026-12-30', remindType: 'DAY_BEFORE', remindTime: '18:00' })] } } as never);
    const dialog = await open();
    view(dialog, /^전체/);
    expect(within(within(dialog).getByTestId('todo-list')).getByText('전날 18:00')).toBeInTheDocument();
  });

  it('keeps delete and save in the bottom button area', async () => {
    const dialog = await open();
    view(dialog, /^전체/);
    const actions = within(dialog).getByTestId('common-dialog-actions');
    expect(within(actions).getByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(within(actions).queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    await openTodo(dialog, '교육자료 정리');
    expect(await within(actions).findByRole('button', { name: '저장' })).toBeDisabled();
    expect(within(within(dialog).getByTestId('common-dialog-footer-start')).getByRole('button', { name: '삭제' })).toBeInTheDocument();
  });
});

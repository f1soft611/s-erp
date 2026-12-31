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
      title: '회신', dueDate: '2026-12-31', priority: 1, listId: 4, newListName: null, labelIds: [5], newLabelNames: ['긴급'], showSchedule: false, repeatType: null,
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

  it('is a one column widget that shows the list name on its rows', async () => {
    expect(widgetOf('gw.task').size).toBe('medium');
    await mount();
    expect(within(document.querySelector('[data-todo="1"]') as HTMLElement).getByText('영업')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));
    const list = within(await screen.findByRole('dialog', { name: '내 할 일' })).getByTestId('todo-list');
    expect(within(list).getByText('영업')).toBeInTheDocument();
  });

  it('shows labels under the title and today progress as a bar', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: { ...board, todos: [...board.todos, todo(9, '전화 돌리기', { dueDate: '2026-12-30', labelIds: [5] })],
      labels: [{ labelId: 5, name: '긴급' }] } } as never);
    await mount();
    expect(screen.getByRole('button', { name: /전화 돌리기.*긴급/ })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '오늘 진행' })).toHaveAttribute('aria-valuenow', '33');
  });

  it('cheers when everything for today is done', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: { ...board, todos: [todo(7, '아침 점검', { dueDate: '2026-12-30', doneAt: '2026-12-30T08:00:00' })] } } as never);
    render(<ThemeProvider theme={createAppTheme('light')}><TodoWidget refreshToken={0} /></ThemeProvider>);
    expect(await screen.findByText('오늘 할 일을 모두 끝냈어요')).toBeInTheDocument();
  });

  it('registers a todo for the schedule with the calendar button or word', async () => {
    await mount();
    // 도구 줄은 입력을 시작하면 보인다.
    fireEvent.focus(screen.getByRole('textbox', { name: '할 일 입력' }));
    type('회의 준비 내일');
    fireEvent.click(screen.getByRole('button', { name: '일정에 표시' }));
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '회의 준비', showSchedule: true });
    await waitFor(() => expect(screen.getByRole('button', { name: '일정에 표시' })).toHaveAttribute('aria-pressed', 'false'));
    type('보고서 *일정');
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiPost).mock.calls[1][1]).toMatchObject({ title: '보고서', showSchedule: true, dueDate: '2026-12-30' });
  });

  it('asks for a due date before putting a todo on the schedule', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: '전체' }));
    type('언젠가 *일정');
    enter();
    expect(await screen.findByText('일정에 표시하려면 기한을 함께 입력해 주세요.')).toBeInTheDocument();
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('marks rows that are on the schedule with a calendar icon', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: { ...board, todos: [...board.todos, todo(9, '회의 준비', { dueDate: '2026-12-30', showSchedule: true })] } } as never);
    await mount();
    expect(screen.getByRole('button', { name: /회의 준비/ })).toContainElement(screen.getByTitle('일정에 표시됨'));
  });

  it('picks date, list, label and priority with the icon buttons', async () => {
    await mount();
    const input = screen.getByRole('textbox', { name: '할 일 입력' });
    fireEvent.focus(input);
    const pick = async (button: string, item: string) => {
      fireEvent.click(screen.getByRole('button', { name: button }));
      fireEvent.click(await screen.findByRole('menuitem', { name: item }));
      await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    };
    type('견적 확인');
    await pick('기한 고르기', '내일');
    await pick('목록 고르기', '영업');
    await pick('라벨 고르기', '전화');
    await pick('우선순위 고르기', 'p2');
    expect(screen.getByRole('button', { name: /기한 12월 31일/ })).toBeInTheDocument();
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '견적 확인', dueDate: '2026-12-31', listId: 4, labelIds: [5], priority: 2 });
    await waitFor(() => expect(screen.queryByRole('button', { name: /기한 12월 31일/ })).not.toBeInTheDocument());
  });

  it('adds a repeating todo from a word or the repeat button, starting today', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: '전체' }));
    type('주간 보고 매주');
    expect(screen.getByText('매주 반복')).toBeInTheDocument();
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '주간 보고', repeatType: 'WEEKLY', dueDate: '2026-12-30' });
    await waitFor(() => expect(input()).toHaveValue(''));
    fireEvent.focus(input());
    type('월 마감');
    fireEvent.click(screen.getByRole('button', { name: '반복 고르기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '매월' }));
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiPost).mock.calls[1][1]).toMatchObject({ title: '월 마감', repeatType: 'MONTHLY', dueDate: '2026-12-30' });
  });

  it('adds a reminder from a mark or the bell button and refuses a past time', async () => {
    await mount();
    type('회신 내일 !14:00');
    expect(screen.getByText('알림 14:00')).toBeInTheDocument();
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(vi.mocked(apiPost).mock.calls[0][1]).toMatchObject({ title: '회신', dueDate: '2026-12-31', remindType: 'SAME_DAY', remindTime: '14:00' });
    await waitFor(() => expect(input()).toHaveValue(''));
    fireEvent.focus(input());
    type('점심 예약');
    fireEvent.click(screen.getByRole('button', { name: '알림 고르기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '12:00' }));
    enter();
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiPost).mock.calls[1][1]).toMatchObject({ dueDate: '2026-12-30', remindTime: '12:00' });
    await waitFor(() => expect(input()).toHaveValue(''));
    type('지난 시각 !08:00');
    enter();
    expect(await screen.findByRole('alert')).toHaveTextContent('이미 지난 시각');
    expect(apiPost).toHaveBeenCalledTimes(2);
  });
});

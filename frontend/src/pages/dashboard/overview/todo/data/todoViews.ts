import dayjs from 'dayjs';
import type { Todo, TodoBoard } from '../types/todo';

export type TodoView = 'today' | 'upcoming' | 'all' | 'completed' | 'inbox' | `list:${number}` | `label:${number}`;
export type TodoGroup = { key: string; title: string; date?: string; todos: Todo[] };

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
export const dateTitle = (date: string) => `${dayjs(date).format('M월 D일')} (${WEEKDAY[dayjs(date).day()]})`;

const byOrder = (a: Todo, b: Todo) => a.sortNo - b.sortNo || a.todoId - b.todoId;
const byPriority = (a: Todo, b: Todo) => a.priority - b.priority || byOrder(a, b);

/** 상위 바로 아래에 그 하위를 둔다. 상위가 목록에 없는 하위는 제 순서에 둔다. */
function nest(todos: Todo[]): Todo[] {
  const present = new Set(todos.map((todo) => todo.todoId));
  const tops = todos.filter((todo) => todo.parentTodoId === null || !present.has(todo.parentTodoId)).sort(byOrder);
  return tops.flatMap((top) => [top, ...todos.filter((todo) => todo.parentTodoId === top.todoId).sort(byOrder)]);
}

export function groupTodos(board: TodoBoard, view: TodoView, today: string): TodoGroup[] {
  const open = board.todos.filter((todo) => !todo.doneAt);
  const group = (key: string, title: string, todos: Todo[], date?: string): TodoGroup => ({ key, title, todos, date });
  const filled = (groups: TodoGroup[]) => groups.filter((item) => item.todos.length > 0);

  if (view === 'today') {
    return filled([
      group('overdue', '지남', open.filter((todo) => todo.dueDate && todo.dueDate < today).sort(byPriority)),
      group('today', '오늘', open.filter((todo) => todo.dueDate === today).sort(byPriority), today),
    ]);
  }
  if (view === 'upcoming') {
    const week = Array.from({ length: 7 }, (_, index) => dayjs(today).add(index + 1, 'day').format('YYYY-MM-DD'));
    const later = open.flatMap((todo) => (todo.dueDate && todo.dueDate > week[6] ? [todo.dueDate] : []));
    return [...week, ...[...new Set(later)].sort()].map((date) =>
      group(date, dateTitle(date), open.filter((todo) => todo.dueDate === date).sort(byPriority), date));
  }
  if (view === 'all') {
    return filled([
      group('inbox', '기본함', nest(open.filter((todo) => todo.listId === null))),
      ...board.lists.map((list) => group(`list:${list.listId}`, list.name, nest(open.filter((todo) => todo.listId === list.listId)))),
    ]);
  }
  if (view === 'inbox') return filled([group(view, '기본함', nest(open.filter((todo) => todo.listId === null)))]);
  if (view.startsWith('list:')) {
    const list = board.lists.find((item) => `list:${item.listId}` === view);
    return filled([group(view, list?.name ?? '', nest(open.filter((todo) => `list:${todo.listId}` === view)))]);
  }
  if (view.startsWith('label:')) {
    const label = board.labels.find((item) => `label:${item.labelId}` === view);
    return filled([group(view, label?.name ?? '', nest(open.filter((todo) => todo.labelIds.some((id) => `label:${id}` === view))))]);
  }
  return [];
}

export const doneOn = (todo: Todo, date: string) => todo.doneAt?.slice(0, 10) === date;

export function todayProgress(todos: Todo[], today: string): { done: number; total: number } {
  const done = todos.filter((todo) => doneOn(todo, today)).length;
  const due = todos.filter((todo) => !todo.doneAt && todo.dueDate !== null && todo.dueDate <= today).length;
  return { done, total: done + due };
}

/** 하위 항목이 없으면 null. */
export function subProgress(todo: Todo, todos: Todo[]): { done: number; total: number } | null {
  const children = todos.filter((item) => item.parentTodoId === todo.todoId);
  return children.length === 0 ? null : { done: children.filter((item) => item.doneAt).length, total: children.length };
}

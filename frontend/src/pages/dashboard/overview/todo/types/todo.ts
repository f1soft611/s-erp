export type TodoPriority = 1 | 2 | 3 | 4;

export type TodoRepeat = 'DAILY' | 'WEEKDAY' | 'WEEKLY' | 'MONTHLY';
export const REPEAT_LABEL: Record<TodoRepeat, string> = { DAILY: '매일', WEEKDAY: '평일', WEEKLY: '매주', MONTHLY: '매월' };
export const REPEATS = Object.keys(REPEAT_LABEL) as TodoRepeat[];

export type TodoRemind = 'SAME_DAY' | 'DAY_BEFORE';
export const REMIND_LABEL: Record<TodoRemind, string> = { SAME_DAY: '당일', DAY_BEFORE: '전날' };

export type Todo = {
  todoId: number;
  parentTodoId: number | null;
  listId: number | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TodoPriority;
  sortNo: number;
  doneAt: string | null;
  showSchedule?: boolean;
  repeatType?: TodoRepeat | null;
  remindType?: TodoRemind | null;
  /** HH:mm */
  remindTime?: string | null;
  labelIds: number[];
};

export type TodoList = { listId: number; name: string; color: string | null; sortNo?: number };
export type TodoLabel = { labelId: number; name: string };
export type TodoBoard = { todos: Todo[]; lists: TodoList[]; labels: TodoLabel[] };

export type TodoInput = {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: TodoPriority;
  showSchedule?: boolean;
  /** NONE은 수정에서 반복 해제. */
  repeatType?: TodoRepeat | 'NONE' | null;
  remindType?: TodoRemind | 'NONE';
  remindTime?: string;
  listId?: number | null;
  parentTodoId?: number | null;
  labelIds?: number[];
  newListName?: string | null;
  newLabelNames?: string[];
};

export type TodoOrder = { todoIds: number[] } | { todoId: number; dueDate: string };

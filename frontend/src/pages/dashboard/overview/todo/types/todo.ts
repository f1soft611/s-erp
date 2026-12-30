export type TodoPriority = 1 | 2 | 3 | 4;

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
  listId?: number | null;
  parentTodoId?: number | null;
  labelIds?: number[];
  newListName?: string | null;
  newLabelNames?: string[];
};

export type TodoOrder = { todoIds: number[] } | { todoId: number; dueDate: string };

import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import type { Todo, TodoBoard, TodoInput, TodoLabel, TodoOrder } from '../types/todo';

const PATH = '/api/v1/groupware/todos';
type Item<T> = { item?: T };

function required<T>(response: Item<T>, ok: (item: T) => boolean): T {
  if (response.item === undefined || response.item === null || !ok(response.item)) {
    throw new Error('할 일 응답을 확인할 수 없습니다.');
  }
  return response.item;
}

export async function fetchTodoBoard(today: string, signal?: AbortSignal): Promise<TodoBoard> {
  return required(await apiGet<Item<TodoBoard>>(`${PATH}?today=${today}`, signal), (item) => Array.isArray(item.todos));
}

export async function fetchTodo(todoId: number, signal?: AbortSignal): Promise<Todo[]> {
  return required(await apiGet<Item<Todo[]>>(`${PATH}/${todoId}`, signal), Array.isArray);
}

export async function fetchCompleted(page: number, signal?: AbortSignal): Promise<{ items: Todo[]; total: number }> {
  return required(await apiGet<Item<{ items: Todo[]; total: number }>>(`${PATH}/completed?page=${page}&size=50`, signal),
    (item) => Array.isArray(item.items));
}

export async function fetchCalendarTodos(from: string, to: string, signal?: AbortSignal): Promise<Todo[]> {
  return required(await apiGet<Item<Todo[]>>(`${PATH}/calendar?from=${from}&to=${to}`, signal), Array.isArray);
}

export async function searchTodos(keyword: string, signal?: AbortSignal): Promise<Todo[]> {
  return required(await apiGet<Item<Todo[]>>(`${PATH}/search?keyword=${encodeURIComponent(keyword)}`, signal), Array.isArray);
}

export async function createTodo(input: TodoInput): Promise<void> {
  await apiPost(PATH, input);
}

export async function updateTodo(todoId: number, input: TodoInput): Promise<void> {
  await apiPut(`${PATH}/${todoId}`, input);
}

export async function setTodoDone(todoId: number, done: boolean): Promise<void> {
  await apiPut(`${PATH}/${todoId}/done`, { done });
}

export async function orderTodos(order: TodoOrder): Promise<void> {
  await apiPut(`${PATH}/order`, order);
}

export async function deleteTodo(todoId: number): Promise<void> {
  await apiDelete(`${PATH}/${todoId}`);
}

export async function saveList(listId: number | null, name: string, color: string | null): Promise<void> {
  const body = { name, color };
  await (listId === null ? apiPost(`${PATH}/lists`, body) : apiPut(`${PATH}/lists/${listId}`, body));
}

export async function deleteList(listId: number): Promise<void> {
  await apiDelete(`${PATH}/lists/${listId}`);
}

export async function saveLabel(labelId: number | null, name: TodoLabel['name']): Promise<void> {
  await (labelId === null ? apiPost(`${PATH}/labels`, { name }) : apiPut(`${PATH}/labels/${labelId}`, { name }));
}

export async function deleteLabel(labelId: number): Promise<void> {
  await apiDelete(`${PATH}/labels/${labelId}`);
}

import { useCallback, useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { notifyTodosChanged, onTodosChanged } from '../data/todoSync';
import { createTodo, deleteTodo, fetchTodoBoard, orderTodos, setTodoDone } from '../services/todo.service';
import type { Todo, TodoBoard, TodoInput, TodoOrder } from '../types/todo';

const currentDay = () => dayjs().format('YYYY-MM-DD');
const message = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');

/** 서버 규칙(상위 완료·하위 재개)을 화면에 먼저 반영한다. */
function toggled(todos: Todo[], target: Todo, today: string): Todo[] {
  const done = !target.doneAt;
  return todos.map((todo) => {
    const own = todo.todoId === target.todoId;
    const child = done && target.parentTodoId === null && todo.parentTodoId === target.todoId && !todo.doneAt;
    const parent = !done && todo.todoId === target.parentTodoId;
    if (own || child) return { ...todo, doneAt: done ? `${today}T00:00:00` : null };
    return parent ? { ...todo, doneAt: null } : todo;
  });
}

function ordered(todos: Todo[], order: TodoOrder): Todo[] {
  if ('todoId' in order) return todos.map((todo) => (todo.todoId === order.todoId ? { ...todo, dueDate: order.dueDate } : todo));
  const sortNos = todos.filter((todo) => order.todoIds.includes(todo.todoId)).map((todo) => todo.sortNo).sort((a, b) => a - b);
  return todos.map((todo) => {
    const at = order.todoIds.indexOf(todo.todoId);
    return at < 0 ? todo : { ...todo, sortNo: sortNos[at] };
  });
}

export function useTodos(refreshToken: number) {
  const [version, setVersion] = useState(0);
  const [board, setBoard] = useState<TodoBoard | null>(null);
  const [today, setToday] = useState(currentDay);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const boardRef = useRef(board);
  boardRef.current = board;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const changes = useRef(0);
  const self = useRef({});

  useEffect(() => {
    const request = new AbortController();
    const day = currentDay();
    const seen = changes.current;
    setLoading(true);
    void fetchTodoBoard(day, request.signal)
      .then((data) => {
        // 조회하는 사이 변경이 시작됐으면 낡은 응답이다. 변경이 끝나면 다시 조회한다.
        if (request.signal.aborted || seen !== changes.current) return;
        boardRef.current = data;
        setBoard(data);
        setToday(day);
        setError(false);
        setLoading(false);
      })
      .catch(() => {
        if (request.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => request.abort();
  }, [version, refreshToken]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => onTodosChanged(self.current, reload), [reload]);

  // 화면을 켜 둔 채 날짜가 바뀌면 다시 읽는다.
  useEffect(() => {
    const check = () => { if (currentDay() !== today) reload(); };
    const timer = window.setInterval(check, 60_000);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today, reload]);

  /** 변경 요청은 누른 순서대로 하나씩 보낸다. */
  const mutate = useCallback((action: () => Promise<void>) => {
    pending.current += 1;
    changes.current += 1;
    const run = queue.current.then(action).finally(() => {
      pending.current -= 1;
      if (pending.current === 0) {
        reload();
        notifyTodosChanged(self.current);
      }
    });
    queue.current = run.catch(() => undefined);
    return run;
  }, [reload]);

  const apply = (change: (todos: Todo[]) => Todo[], action: () => Promise<void>) => {
    const current = boardRef.current;
    if (!current) return Promise.resolve(false);
    const next = { ...current, todos: change(current.todos) };
    const before = new Map(current.todos.filter((todo) => !next.todos.includes(todo)).map((todo) => [todo.todoId, todo]));
    boardRef.current = next;
    setBoard(next);
    setActionError(null);
    return mutate(action).then(() => true).catch((cause) => {
      setBoard((value) => (value && { ...value, todos: value.todos.map((todo) => before.get(todo.todoId) ?? todo) }));
      setActionError(message(cause));
      return false;
    });
  };

  const toggle = (target: Todo) => {
    const now = boardRef.current?.todos.find((todo) => todo.todoId === target.todoId) ?? target;
    const done = !now.doneAt;
    return apply((todos) => toggled(todos, now, today), () => setTodoDone(now.todoId, done));
  };

  return {
    board,
    today,
    loading,
    error,
    actionError,
    reload,
    mutate,
    add: (input: TodoInput) => mutate(() => createTodo(input)),
    toggle,
    move: (order: TodoOrder) => apply((todos) => ordered(todos, order), () => orderTodos(order)),
    remove: (todoId: number) => mutate(() => deleteTodo(todoId)),
  };
}

export type Todos = ReturnType<typeof useTodos>;

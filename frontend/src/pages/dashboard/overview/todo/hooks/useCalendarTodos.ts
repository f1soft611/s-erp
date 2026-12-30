import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyTodosChanged, onTodosChanged } from '../data/todoSync';
import { fetchCalendarTodos, setTodoDone } from '../services/todo.service';
import type { Todo } from '../types/todo';

/** 일정 달력에 보이는 기간의 할 일. 실패해도 일정은 그대로 보여야 하므로 따로 다룬다. */
export function useCalendarTodos(from: string, to: string, refreshToken: number) {
  const [version, setVersion] = useState(0);
  const [items, setItems] = useState<Todo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const self = useRef({});
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => onTodosChanged(self.current, reload), [reload]);
  useEffect(() => {
    const request = new AbortController();
    void fetchCalendarTodos(from, to, request.signal)
      .then((data) => { if (!request.signal.aborted) { setItems(data); setError(null); } })
      .catch(() => { if (!request.signal.aborted) setError('할 일을 불러오지 못했습니다.'); });
    return () => request.abort();
  }, [from, to, refreshToken, version]);

  const toggle = (target: Todo) => {
    const done = !target.doneAt;
    const mark = (doneAt: string | null) => setItems((current) => current.map((todo) => (todo.todoId === target.todoId ? { ...todo, doneAt } : todo)));
    mark(done ? `${target.dueDate}T00:00:00` : null);
    setError(null);
    // 누른 순서대로 하나씩 보낸다.
    queue.current = queue.current.then(() => setTodoDone(target.todoId, done))
      .then(() => { notifyTodosChanged(self.current); reload(); })
      .catch((cause) => {
        mark(target.doneAt);
        setError(cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');
      });
  };

  return { items, error, toggle };
}

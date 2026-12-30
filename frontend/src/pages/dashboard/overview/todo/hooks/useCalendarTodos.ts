import { useCallback, useEffect, useRef, useState } from 'react';
import { onTodosChanged } from '../data/todoSync';
import { fetchCalendarTodos } from '../services/todo.service';
import type { Todo } from '../types/todo';

/** 일정 달력에 보이는 기간의 할 일(보기 전용). 실패해도 일정은 그대로 보여야 하므로 따로 다룬다. */
export function useCalendarTodos(from: string, to: string, refreshToken: number) {
  const [version, setVersion] = useState(0);
  const [items, setItems] = useState<Todo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const self = useRef({});
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => onTodosChanged(self.current, reload), [reload]);
  useEffect(() => {
    const request = new AbortController();
    void fetchCalendarTodos(from, to, request.signal)
      .then((data) => { if (!request.signal.aborted) { setItems(data); setError(null); } })
      .catch(() => { if (!request.signal.aborted) setError('할 일을 불러오지 못했습니다.'); });
    return () => request.abort();
  }, [from, to, refreshToken, version]);

  return { items, error };
}

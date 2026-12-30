import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IconButton } from '@mui/material';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import dayjs from 'dayjs';
import type { Todo } from '../types/todo';

/** 순서를 바꾸는 곳은 형제 목록을, 날짜를 바꾸는 곳은 가장 이른 날짜를 준다. */
export type DragScope = { siblings: Todo[] } | { minDate: string };

export function useTodoDrag({ onReorder, onMoveDate }: {
  onReorder: (todoIds: number[]) => void;
  onMoveDate?: (todoId: number, dueDate: string) => void;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => () => stop.current(), []);

  const reorder = (siblings: Todo[], todoId: number, to: number) => {
    const ids = siblings.map((todo) => todo.todoId);
    const from = ids.indexOf(todoId);
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    onReorder(ids);
  };
  const moveDate = (todo: Todo, date: string, minDate: string) => {
    if (date >= minDate && date !== todo.dueDate) onMoveDate?.(todo.todoId, date);
  };

  const keyDown = (event: KeyboardEvent, todo: Todo, scope: DragScope) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    if ('siblings' in scope) {
      reorder(scope.siblings, todo.todoId, scope.siblings.findIndex((item) => item.todoId === todo.todoId) + step);
    } else if (todo.dueDate) {
      moveDate(todo, dayjs(todo.dueDate).add(step, 'day').format('YYYY-MM-DD'), scope.minDate);
    }
  };

  const drop = (x: number, y: number, todo: Todo, scope: DragScope) => {
    const under = document.elementFromPoint(x, y);
    if (!under) return;
    if ('siblings' in scope) {
      const id = Number(under.closest('[data-todo]')?.getAttribute('data-todo'));
      reorder(scope.siblings, todo.todoId, scope.siblings.findIndex((item) => item.todoId === id));
    } else {
      const date = under.closest('[data-date]')?.getAttribute('data-date');
      if (date) moveDate(todo, date, scope.minDate);
    }
  };

  const pointerDown = (event: PointerEvent, todo: Todo, scope: DragScope) => {
    if (event.button > 0) return;
    event.preventDefault();
    stop.current();
    const up = (end: globalThis.PointerEvent) => { stop.current(); drop(end.clientX, end.clientY, todo, scope); };
    const cancel = () => stop.current();
    // Esc는 끌기만 취소하고 창은 닫지 않는다.
    const escape = (key: globalThis.KeyboardEvent) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      stop.current();
    };
    stop.current = () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      stop.current = () => undefined;
      setDragging(null);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
    setDragging(todo.todoId);
  };

  return (todo: Todo, scope: DragScope) => (
    <IconButton size="small" aria-label={`${todo.title} 순서 바꾸기`} aria-pressed={dragging === todo.todoId}
      color={dragging === todo.todoId ? 'primary' : 'default'} sx={{ p: 0.25, touchAction: 'none', cursor: 'grab' }}
      onKeyDown={(event) => keyDown(event, todo, scope)} onPointerDown={(event) => pointerDown(event, todo, scope)}>
      <DragIndicatorRounded sx={{ fontSize: 16 }} />
    </IconButton>
  );
}

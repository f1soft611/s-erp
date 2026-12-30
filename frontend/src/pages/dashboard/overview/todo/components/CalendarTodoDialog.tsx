import { useTodos } from '../hooks/useTodos';
import { TodoDialog } from './TodoDialog';

/** 일정에서 할 일을 누르면 할 일 창을 그 항목으로 연다. 열 때에만 할 일 전체를 읽는다. */
export function CalendarTodoDialog({ todoId, onClose }: { todoId: number; onClose: () => void }) {
  const todos = useTodos(0);
  return <TodoDialog todos={todos} initialTodoId={todoId} onClose={onClose} />;
}

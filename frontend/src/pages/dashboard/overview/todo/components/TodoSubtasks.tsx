import { useRef, useState } from 'react';
import { Alert, Box, IconButton, TextField, Typography } from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { useTodoDrag } from '../hooks/useTodoDrag';
import type { Todos } from '../hooks/useTodos';
import { updateTodo } from '../services/todo.service';
import type { Todo } from '../types/todo';
import { TodoRow } from './TodoRow';

const message = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');

/** 하위 항목의 변경은 상세의 저장 버튼과 관계없이 바로 저장한다. */
export function TodoSubtasks({ parent, items, todos, onDelete }: {
  parent: Todo;
  items: Todo[];
  todos: Todos;
  onDelete: (todo: Todo) => void;
}) {
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState<{ todoId: number; title: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const renaming = useRef(false);

  const handle = useTodoDrag({ onReorder: (todoIds) => todos.move({ todoIds }) });

  const add = async () => {
    const title = adding.trim();
    if (!title) return;
    setAdding('');
    setError(null);
    try {
      await todos.add({ title, parentTodoId: parent.todoId });
    } catch (cause) {
      setAdding(title);
      setError(message(cause));
    }
  };
  const rename = async (child: Todo) => {
    if (renaming.current) return;
    const title = editing?.title.trim();
    setError(null);
    if (!title || title === child.title) {
      setEditing(null);
      return;
    }
    renaming.current = true;
    try {
      await todos.mutate(() => updateTodo(child.todoId, {
        title, description: child.description, dueDate: child.dueDate, priority: child.priority,
        listId: child.listId, labelIds: child.labelIds,
      }));
      setEditing(null);
    } catch (cause) {
      setError(message(cause));
    } finally {
      renaming.current = false;
    }
  };

  return (
    <Box>
      <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: 'text.secondary' }}>하위 항목</Typography>
      {error ? <Alert severity="error" sx={{ my: 0.5 }}>{error}</Alert> : null}
      {[...items].sort((a, b) => a.sortNo - b.sortNo).map((child, _, sorted) => (
        <Box key={child.todoId} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {editing?.todoId === child.todoId ? (
              <TextField autoFocus fullWidth size="small" margin="none" value={editing.title}
                onChange={(event) => setEditing({ todoId: child.todoId, title: event.target.value })}
                onBlur={() => void rename(child)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) void rename(child); }}
                slotProps={{ htmlInput: { 'aria-label': '하위 항목 제목', maxLength: 300 } }} />
            ) : (
              <TodoRow todo={child} today={todos.today} onToggle={todos.toggle} handle={handle(child, { siblings: sorted })}
                onOpen={() => setEditing({ todoId: child.todoId, title: child.title })} />
            )}
          </Box>
          <IconButton size="small" aria-label={`${child.title} 삭제`} onClick={() => onDelete(child)}>
            <DeleteOutlineRounded sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
      ))}
      <TextField fullWidth size="small" margin="none" placeholder="하위 항목 추가 후 Enter" value={adding}
        onChange={(event) => setAdding(event.target.value)} sx={{ mt: 0.75 }}
        onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) void add(); }}
        slotProps={{ htmlInput: { 'aria-label': '하위 항목 추가', maxLength: 300 } }} />
    </Box>
  );
}

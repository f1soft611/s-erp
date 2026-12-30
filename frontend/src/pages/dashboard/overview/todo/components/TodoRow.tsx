import type { ReactNode } from 'react';
import { Box, ButtonBase, Checkbox, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { dateTitle } from '../data/todoViews';
import type { Todo } from '../types/todo';

const PRIORITY_COLOR = { 1: 'error.main', 2: 'warning.main', 3: 'info.main', 4: 'text.secondary' } as const;

function dueText(dueDate: string, today: string) {
  if (dueDate === today) return '오늘';
  if (dueDate === dayjs(today).add(1, 'day').format('YYYY-MM-DD')) return '내일';
  return dateTitle(dueDate);
}

export function TodoRow({ todo, today, parentTitle, listName, progress, indent = false, handle, onToggle, onOpen }: {
  todo: Todo;
  today: string;
  /** 날짜 보기의 하위 항목이 어느 일의 것인지 보여 준다. */
  parentTitle?: string;
  listName?: string;
  progress?: { done: number; total: number } | null;
  indent?: boolean;
  handle?: ReactNode;
  onToggle: (todo: Todo) => void;
  onOpen?: (todo: Todo) => void;
}) {
  const overdue = !todo.doneAt && todo.dueDate !== null && todo.dueDate < today;
  return (
    <Box data-todo={todo.todoId} sx={{ display: 'flex', alignItems: 'center', minWidth: 0, pl: indent ? 3.5 : 0,
      borderBottom: '1px solid', borderColor: 'divider' }}>
      {handle}
      <Checkbox size="small" checked={Boolean(todo.doneAt)} onChange={() => onToggle(todo)}
        slotProps={{ input: { 'aria-label': `${todo.title} 완료` } }}
        sx={{ p: 0.75, color: PRIORITY_COLOR[todo.priority], '&.Mui-checked': { color: PRIORITY_COLOR[todo.priority] } }} />
      <ButtonBase onClick={() => onOpen?.(todo)} disabled={!onOpen} sx={{ flex: 1, minWidth: 0, gap: 1, py: 0.75, px: 0.5, textAlign: 'left',
        justifyContent: 'flex-start', '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
        <Typography noWrap component="span" sx={{ flex: 1, minWidth: 0, fontSize: '0.83rem',
          textDecoration: todo.doneAt ? 'line-through' : 'none', color: todo.doneAt ? 'text.secondary' : 'text.primary' }}>
          {todo.title}
        </Typography>
        {parentTitle ? <Typography noWrap component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary', maxWidth: '40%' }}>{`↳ ${parentTitle}`}</Typography> : null}
        {progress ? <Typography component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{`${progress.done}/${progress.total}`}</Typography> : null}
        {listName ? <Typography noWrap component="span" sx={{ fontSize: '0.7rem', color: 'text.secondary', maxWidth: 90 }}>{listName}</Typography> : null}
        {todo.dueDate ? <Typography component="span" sx={{ fontSize: '0.7rem', flexShrink: 0, color: overdue ? 'error.main' : 'text.secondary' }}>
          {dueText(todo.dueDate, today)}
        </Typography> : null}
      </ButtonBase>
    </Box>
  );
}

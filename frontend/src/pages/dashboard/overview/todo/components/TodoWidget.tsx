import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { doneOn, groupTodos, subProgress, todayProgress } from '../data/todoViews';
import { useTodos } from '../hooks/useTodos';
import type { Todo } from '../types/todo';
import { QuickAddInput } from './QuickAddInput';
import { TodoDialog } from './TodoDialog';
import { TodoRow } from './TodoRow';

const TABS = [{ view: 'today', label: '오늘' }, { view: 'upcoming', label: '다음' }, { view: 'all', label: '전체' }] as const;

export function TodoWidget({ refreshToken }: { refreshToken: number }) {
  const todos = useTodos(refreshToken);
  const { board, today } = todos;
  const [tab, setTab] = useState<(typeof TABS)[number]['view']>('today');
  const [showDone, setShowDone] = useState(false);
  const [opened, setOpened] = useState<{ todoId?: number } | null>(null);

  const progress = board ? todayProgress(board.todos, today) : null;
  const groups = board ? groupTodos(board, tab, today).filter((group) => group.todos.length > 0) : [];
  const done = board ? board.todos.filter((todo) => doneOn(todo, today)) : [];
  const row = (todo: Todo, indent = false) => (
    <TodoRow key={todo.todoId} todo={todo} today={today} indent={indent} onToggle={todos.toggle}
      onOpen={(item) => setOpened({ todoId: item.todoId })}
      parentTitle={tab !== 'all' && !todo.doneAt ? board?.todos.find((item) => item.todoId === todo.parentTodoId)?.title : undefined}
      progress={board ? subProgress(todo, board.todos) : null} />
  );

  return (
    <Paper component="section" aria-label="내 할 일" elevation={0} sx={{ height: '100%', minWidth: 0, border: '1px solid',
      borderColor: 'divider', borderRadius: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <Stack direction="row" sx={{ px: 2, pt: 1.25, pb: 0.75, gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography component="h2" sx={{ fontWeight: 750, fontSize: '0.95rem' }}>내 할 일</Typography>
        {progress ? <Typography sx={{ fontSize: '0.73rem', color: 'text.secondary' }}>{`완료 ${progress.done} / 전체 ${progress.total}`}</Typography> : null}
        <Button size="small" sx={{ ml: 'auto' }} onClick={() => setOpened({})}>전체 보기</Button>
      </Stack>
      <Box sx={{ px: 2 }}>
        <QuickAddInput today={today} defaults={tab === 'today' ? { dueDate: today } : undefined}
          lists={board?.lists ?? []} labels={board?.labels ?? []} onAdd={todos.add} />
        <Box sx={{ display: 'flex', gap: 0.5, mt: 0.75 }}>
          {TABS.map((item) => (
            <Button key={item.view} size="small" color={tab === item.view ? 'primary' : 'inherit'} aria-pressed={tab === item.view}
              variant={tab === item.view ? 'outlined' : 'text'} onClick={() => setTab(item.view)} sx={{ minWidth: 0 }}>
              {item.label}
            </Button>
          ))}
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, py: 0.5 }}>
        {todos.error ? (
          <Alert severity="warning" sx={{ mb: 1 }} action={<Button color="inherit" size="small" aria-label="할 일 다시 조회" onClick={todos.reload}>다시 조회</Button>}>
            할 일을 불러오지 못했습니다.
          </Alert>
        ) : null}
        {todos.actionError ? <Alert severity="error" sx={{ mb: 1 }}>{todos.actionError}</Alert> : null}
        {todos.loading && !board ? <CircularProgress size={20} aria-label="할 일 불러오는 중" /> : null}
        {groups.map((group) => (
          <Box key={group.key}>
            {tab === 'all' && group.key === 'inbox' && groups.length === 1 ? null : (
              <Typography sx={{ mt: 0.75, fontSize: '0.72rem', fontWeight: 700,
                color: group.key === 'overdue' ? 'error.main' : 'text.secondary' }}>{group.title}</Typography>
            )}
            {group.todos.map((todo) => row(todo, tab === 'all' && group.todos.some((other) => other.todoId === todo.parentTodoId)))}
          </Box>
        ))}
        {board && groups.length === 0 ? <Typography sx={{ py: 2, textAlign: 'center', fontSize: '0.8rem', color: 'text.secondary' }}>할 일이 없습니다.</Typography> : null}
        {done.length > 0 ? (
          <Box sx={{ mt: 0.5 }}>
            <Button size="small" color="inherit" aria-expanded={showDone} onClick={() => setShowDone((value) => !value)}>{`완료 ${done.length}`}</Button>
            {showDone ? done.map((todo) => row(todo)) : null}
          </Box>
        ) : null}
      </Box>
      {opened ? <TodoDialog todos={todos} initialTodoId={opened.todoId} onClose={() => setOpened(null)} /> : null}
    </Paper>
  );
}

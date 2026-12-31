import { useState } from 'react';
import { Alert, Box, Button, ButtonBase, CircularProgress, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { dateTitle, doneOn, groupTodos, subProgress, todayProgress } from '../data/todoViews';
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
  const listOf = (todo: Todo) => board?.lists.find((list) => list.listId === todo.listId);
  const row = (todo: Todo, indent = false) => (
    <TodoRow listName={listOf(todo)?.name} listColor={listOf(todo)?.color}key={todo.todoId} compact todo={todo} today={today} indent={indent} onToggle={todos.toggle}
      onOpen={(item) => setOpened({ todoId: item.todoId })}
      parentTitle={tab !== 'all' && !todo.doneAt ? board?.todos.find((item) => item.todoId === todo.parentTodoId)?.title : undefined}
      labels={board?.labels.filter((label) => todo.labelIds.includes(label.labelId)).map((label) => label.name)}
      progress={board ? subProgress(todo, board.todos) : null} />
  );

  const count = (view: (typeof TABS)[number]['view']) => (board ? groupTodos(board, view, today).reduce((sum, group) => sum + group.todos.length, 0) : 0);
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const cleared = tab === 'today' && progress !== null && progress.done > 0;

  return (
    <Paper component="section" aria-label="내 할 일" elevation={0} sx={{ height: '100%', minWidth: 0, border: '1px solid',
      borderColor: 'divider', borderRadius: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <Stack direction="row" sx={{ px: 2, pt: 1, pb: 0.75, gap: 1, alignItems: 'center' }}>
        <Box aria-hidden sx={{ width: 30, height: 30, borderRadius: 1.5, display: 'grid', placeItems: 'center', flexShrink: 0,
          color: 'primary.main', bgcolor: 'color-mix(in srgb, currentColor 12%, transparent)' }}>
          <TaskAltRounded sx={{ fontSize: 18 }} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontWeight: 800, fontSize: '0.95rem', lineHeight: 1.3, flexShrink: 0 }}>내 할 일</Typography>
            <Typography noWrap sx={{ fontSize: '0.71rem', color: 'text.secondary' }}>{dateTitle(today)}</Typography>
          </Stack>
          {progress ? (
            <Stack direction="row" sx={{ gap: 0.75, alignItems: 'center', mt: 0.25 }}>
              <LinearProgress variant="determinate" value={percent} aria-label="오늘 진행" color={percent === 100 ? 'success' : 'primary'}
                sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 2 } }} />
              <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', flexShrink: 0 }}>{`완료 ${progress.done} / 전체 ${progress.total}`}</Typography>
            </Stack>
          ) : null}
        </Box>
        <Button size="small" sx={{ flexShrink: 0, minWidth: 0 }} onClick={() => setOpened({})}>전체 보기</Button>
      </Stack>
      <Box sx={{ px: 2 }}>
        <QuickAddInput today={today} defaults={tab === 'today' ? { dueDate: today } : undefined}
          lists={board?.lists ?? []} labels={board?.labels ?? []} onAdd={todos.add} />
        <Box sx={{ display: 'flex', gap: 0.5, mt: 0.75, p: 0.3, borderRadius: 2, bgcolor: 'action.hover' }}>
          {TABS.map((item) => (
            <ButtonBase key={item.view} aria-pressed={tab === item.view} onClick={() => setTab(item.view)}
              sx={{ flex: 1, gap: 0.5, py: 0.3, borderRadius: 1.5, fontSize: '0.78rem', fontWeight: tab === item.view ? 800 : 500,
                color: tab === item.view ? 'primary.main' : 'text.secondary', bgcolor: tab === item.view ? 'background.paper' : 'transparent',
                boxShadow: tab === item.view ? 1 : 0, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
              {item.label}
              {count(item.view) > 0 ? <Box component="span" aria-hidden sx={{ fontSize: '0.68rem', opacity: 0.75 }}>{count(item.view)}</Box> : null}
            </ButtonBase>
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
              <Typography sx={{ mt: 0.75, pb: 0.25, fontSize: '0.74rem', fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider',
                color: group.key === 'overdue' ? 'error.main' : 'text.primary' }}>{group.title}</Typography>
            )}
            {group.todos.map((todo) => row(todo, tab === 'all' && group.todos.some((other) => other.todoId === todo.parentTodoId)))}
          </Box>
        ))}
        {board && groups.length === 0 ? (
          <Stack sx={{ py: 3, gap: 0.75, alignItems: 'center', color: cleared ? 'success.main' : 'text.disabled' }}>
            <CheckCircleOutlineRounded sx={{ fontSize: 40 }} />
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{cleared ? '오늘 할 일을 모두 끝냈어요' : '할 일이 없습니다.'}</Typography>
          </Stack>
        ) : null}
        {done.length > 0 ? (
          <Box sx={{ mt: 0.5 }}>
            <Button size="small" color="inherit" aria-expanded={showDone} sx={{ color: 'text.secondary' }}
              startIcon={showDone ? <ExpandMoreRounded /> : <ChevronRightRounded />} onClick={() => setShowDone((value) => !value)}>{`완료 ${done.length}`}</Button>
            {showDone ? done.map((todo) => row(todo)) : null}
          </Box>
        ) : null}
      </Box>
      {opened ? <TodoDialog todos={todos} initialTodoId={opened.todoId} onClose={() => setOpened(null)} /> : null}
    </Paper>
  );
}

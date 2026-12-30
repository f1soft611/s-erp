import { useEffect, useState } from 'react';
import { Alert, Box, Button, InputAdornment, TextField, Typography } from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import dayjs from 'dayjs';
import { groupTodos, subProgress, type TodoView } from '../data/todoViews';
import { useTodoDrag, type DragScope } from '../hooks/useTodoDrag';
import type { Todos } from '../hooks/useTodos';
import { fetchCompleted, searchTodos } from '../services/todo.service';
import type { Todo, TodoBoard, TodoInput } from '../types/todo';
import { QuickAddInput } from './QuickAddInput';
import { TodoRow } from './TodoRow';

/** 보고 있는 목록·라벨·오늘을 새 할 일에 붙인다. */
function defaultsOf(view: TodoView, today: string): Partial<TodoInput> | undefined {
  if (view === 'today') return { dueDate: today };
  if (view === 'upcoming') return { dueDate: dayjs(today).add(1, 'day').format('YYYY-MM-DD') };
  if (view.startsWith('list:')) return { listId: Number(view.slice(5)) };
  if (view.startsWith('label:')) return { labelIds: [Number(view.slice(6))] };
  return undefined;
}

export function TodoListPane({ board, todos, view, hidden, onOpen }: {
  hidden?: boolean;
  board: TodoBoard;
  todos: Todos;
  view: TodoView;
  onOpen: (todo: Todo) => void;
}) {
  const { today } = todos;
  const [keyword, setKeyword] = useState('');
  const [found, setFound] = useState<Todo[] | null>(null);
  const [completed, setCompleted] = useState<{ items: Todo[]; total: number } | null>(null);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const searching = keyword.trim().length > 0;
  /** 검색·완료 결과는 board 밖이라 누른 체크 상태를 따로 기억한다. */
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  useEffect(() => { setPages(1); setKeyword(''); }, [view]);

  // 서버 값이 누른 상태와 같아지면 기억을 버린다.
  useEffect(() => {
    const results = [...(found ?? []), ...(completed?.items ?? [])];
    setChecked((current) => {
      const rest = Object.entries(current).filter(([id, done]) => !results.some((todo) => todo.todoId === Number(id) && Boolean(todo.doneAt) === done));
      return rest.length === Object.keys(current).length ? current : Object.fromEntries(rest);
    });
  }, [found, completed]);

  // 변경 뒤 board가 새로 오면 검색·완료 결과도 다시 읽는다.
  useEffect(() => {
    if (!searching) { setFound(null); return undefined; }
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      void searchTodos(keyword.trim(), request.signal)
        .then((items) => { if (!request.signal.aborted) { setFound(items); setFailed(false); } })
        .catch(() => { if (!request.signal.aborted) setFailed(true); });
    }, 300);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [keyword, searching, board]);

  useEffect(() => {
    if (view !== 'completed') return undefined;
    const request = new AbortController();
    void Promise.all(Array.from({ length: pages }, (_, index) => fetchCompleted(index + 1, request.signal)))
      .then((results) => {
        if (request.signal.aborted) return;
        setCompleted({ items: results.flatMap((result) => result.items), total: results[results.length - 1].total });
        setFailed(false);
      })
      .catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [view, pages, board]);

  const handle = useTodoDrag({
    onReorder: (todoIds) => todos.move({ todoIds }),
    onMoveDate: (todoId, dueDate) => todos.move({ todoId, dueDate }),
  });
  /** 다음 보기는 날짜를, 목록·기본함은 같은 상위 안의 순서를 끌어 바꾼다. */
  const scopeOf = (todo: Todo, shown: Todo[]): DragScope | null => {
    if (view === 'upcoming') return { minDate: dayjs(today).add(1, 'day').format('YYYY-MM-DD') };
    if (view !== 'inbox' && !view.startsWith('list:')) return null;
    return { siblings: shown.filter((other) => other.parentTodoId === todo.parentTodoId) };
  };
  const labelsOf = (todo: Todo) => board.labels.filter((label) => todo.labelIds.includes(label.labelId)).map((label) => label.name);
  const listOf = (todo: Todo) => board.lists.find((list) => list.listId === todo.listId);
  const row = (todo: Todo, indent = false, scope: DragScope | null = null) => (
    <TodoRow key={todo.todoId} todo={todo} today={today} indent={indent} onToggle={todos.toggle} onOpen={onOpen}
      handle={scope ? handle(todo, scope) : undefined}
      listName={listOf(todo)?.name} listColor={listOf(todo)?.color} labels={labelsOf(todo)} description={todo.description}
      parentTitle={view === 'today' || view === 'upcoming' ? board.todos.find((item) => item.todoId === todo.parentTodoId)?.title : undefined}
      progress={subProgress(todo, board.todos)} />
  );
  const result = (item: Todo) => {
    const current = board.todos.find((todo) => todo.todoId === item.todoId) ?? item;
    const done = checked[item.todoId];
    const shown = done === undefined ? current : { ...current, doneAt: done ? current.doneAt ?? `${today}T00:00:00` : null };
    return (
      <TodoRow key={item.todoId} todo={shown} today={today} onOpen={onOpen}
        listName={listOf(shown)?.name} listColor={listOf(shown)?.color} labels={labelsOf(shown)} description={shown.description}
        onToggle={() => {
          setChecked((value) => ({ ...value, [item.todoId]: !shown.doneAt }));
          void todos.toggle(shown).then((saved) => {
            if (!saved) setChecked(({ [item.todoId]: _, ...rest }) => rest);
          });
        }} />
    );
  };
  const empty = <Typography sx={{ py: 3, textAlign: 'center', fontSize: '0.8rem', color: 'text.secondary' }}>할 일이 없습니다.</Typography>;
  const groups = groupTodos(board, view, today);
  const FIXED_TITLE: Record<string, string> = { today: '오늘', upcoming: '다음', all: '전체', completed: '완료', inbox: '기본함' };
  const title = searching ? '검색 결과' : FIXED_TITLE[view]
    ?? board.lists.find((list) => `list:${list.listId}` === view)?.name
    ?? board.labels.find((label) => `label:${label.labelId}` === view)?.name ?? '';

  return (
    <Box data-testid="todo-list" sx={{ minWidth: 0, minHeight: 0, display: hidden ? 'none' : 'flex', flexDirection: 'column', p: 1.5, gap: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="h3" noWrap sx={{ fontWeight: 800, fontSize: '1.15rem', minWidth: 0 }}>{title}</Typography>
        <TextField size="small" margin="none" placeholder="제목·설명 검색" value={keyword} sx={{ flex: '0 1 220px', minWidth: 140,
          '& .MuiOutlinedInput-root': { borderRadius: 5 } }}
          onChange={(event) => setKeyword(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': '검색', maxLength: 100 },
            input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> } }} />
      </Box>
      {view !== 'completed' && !searching
        ? <QuickAddInput today={today} defaults={defaultsOf(view, today)} lists={board.lists} labels={board.labels} onAdd={todos.add} />
        : null}
      {failed ? <Alert severity="warning">할 일을 불러오지 못했습니다.</Alert> : null}
      {todos.actionError ? <Alert severity="error">{todos.actionError}</Alert> : null}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {searching ? (found === null ? null : found.length === 0 ? empty : found.map(result))
          : view === 'completed' ? (
            completed === null ? null : completed.items.length === 0 ? empty : (
              <>
                {completed.items.map(result)}
                {completed.items.length < completed.total
                  ? <Button size="small" fullWidth onClick={() => setPages((value) => value + 1)}>더 보기</Button> : null}
              </>
            )
          ) : groups.length === 0 ? empty : groups.map((group) => (
            <Box key={group.key} data-date={group.date}>
              <Typography sx={{ mt: 1, fontSize: '0.75rem', fontWeight: 700,
                color: group.key === 'overdue' ? 'error.main' : 'text.secondary' }}>{group.title}</Typography>
              {group.todos.map((todo) => row(todo, view !== 'today' && view !== 'upcoming'
                && group.todos.some((other) => other.todoId === todo.parentTodoId), scopeOf(todo, group.todos)))}
            </Box>
          ))}
      </Box>
    </Box>
  );
}

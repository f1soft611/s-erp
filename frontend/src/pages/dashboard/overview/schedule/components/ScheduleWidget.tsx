import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import { Alert, Box, Button, ButtonBase, Checkbox, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { useNotification } from '../../../../../shared/context/notification';
import { CalendarTodoDialog } from '../../todo/components/CalendarTodoDialog';
import { useCalendarTodos } from '../../todo/hooks/useCalendarTodos';
import { monthGrid, scopeOf, SCOPES, TODO_SCOPE, shiftMonth, timeText, weekdayOf } from '../data/scheduleDates';
import { useSchedules } from '../hooks/useSchedules';
import { useScheduleView, type ScheduleView } from '../hooks/useScheduleView';
import { useWorkdayMarks } from '../hooks/useWorkdayMarks';
import type { Schedule } from '../types/schedule';
import { ScheduleCalendar } from './ScheduleCalendar';
import { ScheduleDialog } from './ScheduleDialog';

const SPLIT = '@container (min-width: 540px)';

export function ScheduleWidget({ refreshToken, view }: { refreshToken: number; view?: ScheduleView }) {
  const own = useScheduleView();
  const { today, selected, setSelected, month, setMonth, hidden, setHidden } = view ?? own;
  const [opened, setOpened] = useState<{ schedule: Schedule | null } | null>(null);
  const { data, loading, error, reload } = useSchedules(month, refreshToken);
  const marks = useWorkdayMarks(month, refreshToken);
  const { showSuccess } = useNotification();
  const visible = (data?.schedules ?? []).filter((row) => !hidden.includes(row.scopeCode));
  const daily = visible.filter((row) => row.scheduleDate === selected);
  const grid = monthGrid(month);
  const todos = useCalendarTodos(grid[0], grid[grid.length - 1], refreshToken);
  const shownTodos = hidden.includes('TODO') ? [] : todos.items;
  const dailyTodos = shownTodos.filter((todo) => todo.dueDate === selected);
  const total = daily.length + dailyTodos.length;
  const [openedTodo, setOpenedTodo] = useState<number | null>(null);

  const select = (date: string) => {
    setSelected(date);
    setMonth(date.slice(0, 7));
  };
  const move = (offset: number) => {
    const next = shiftMonth(month, offset);
    setMonth(next);
    setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
  };

  return (
    <Paper component="section" aria-label="내 일정" elevation={0} sx={{
      height: '100%', minWidth: 0, border: '1px solid', borderColor: 'divider', borderRadius: 1,
      display: 'flex', flexDirection: 'column', overflow: 'hidden', containerType: 'inline-size',
    }}>
      <Stack direction="row" sx={{ px: 2, pt: 1.25, pb: 0.5, gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography component="h2" sx={{ fontWeight: 750, fontSize: '0.95rem' }}>내 일정</Typography>
        <Button size="small" variant="outlined" color="inherit" onClick={() => select(today)}>오늘</Button>
        <Box sx={{ display: 'flex', gap: 0.5, ml: 'auto' }}>
          {[...SCOPES, TODO_SCOPE].map((scope) => {
            const on = !hidden.includes(scope.code);
            return (
              <Button key={scope.code} size="small" color="inherit" aria-pressed={on}
                onClick={() => setHidden((current) => (on ? [...current, scope.code] : current.filter((code) => code !== scope.code)))}
                sx={{ minWidth: 0, px: 0.75, color: on ? 'text.primary' : 'text.disabled' }}
                startIcon={<Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: scope.color, opacity: on ? 1 : 0.25 }} />}>
                {scope.label}
              </Button>
            );
          })}
        </Box>
        <Button size="small" variant="contained" startIcon={<AddRounded />} aria-label="일정 등록"
          disabled={!data} onClick={() => setOpened({ schedule: null })}>일정</Button>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, pb: 1 }}>
        {error ? (
          <Alert severity="warning" sx={{ mb: 1 }} action={<Button color="inherit" size="small" aria-label="일정 다시 조회" onClick={reload}>다시 조회</Button>}>
            일정을 불러오지 못했습니다.
          </Alert>
        ) : null}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0,1fr)', [SPLIT]: { gridTemplateColumns: 'minmax(250px,1fr) minmax(0,1.1fr)', height: error ? 'auto' : '100%' } }}>
          <Box sx={{ minWidth: 0, [SPLIT]: { borderRight: '1px solid', borderColor: 'divider', pr: 1.5 } }}>
            <ScheduleCalendar month={month} selected={selected} today={today} schedules={visible} todoDates={new Set(shownTodos.flatMap((todo) => (todo.dueDate ? [todo.dueDate] : [])))} marks={marks} onSelect={select} onMove={move} />
          </Box>
          <Box sx={{ minWidth: 0, minHeight: 0, overflowY: 'auto' }} aria-live="polite">
            <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', fontWeight: 700, mb: 1 }}>
              {`${selected} (${weekdayOf(selected)}) · ${total}건`}
            </Typography>
            {marks[selected]?.label ? (
              <Typography sx={{ fontSize: '0.83rem', fontWeight: 650, mb: 1,
                color: marks[selected].muted ? 'text.secondary' : marks[selected].color ? 'error.main' : 'warning.main' }}>
                {marks[selected].label}
              </Typography>
            ) : null}
            {loading && !data ? <CircularProgress size={20} aria-label="일정 불러오는 중" />
              : total === 0 ? (data ? (
                <Stack sx={{ alignItems: 'center', py: 3, gap: 1 }}>
                  <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>일정이 없습니다.</Typography>
                  <Button size="small" variant="outlined" onClick={() => setOpened({ schedule: null })}>이 날짜에 등록</Button>
                </Stack>
              ) : null) : (
                <Stack spacing={1}>
                  {daily.map((row) => (
                    <ButtonBase key={row.scheduleId} onClick={() => setOpened({ schedule: row })} sx={{
                      display: 'block', width: '100%', textAlign: 'left', borderLeft: '3px solid',
                      borderColor: scopeOf(row.scopeCode).color, px: 1, py: 0.25,
                      '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                    }}>
                      <Typography noWrap sx={{ fontSize: '0.83rem', fontWeight: 650 }}>{row.title}</Typography>
                      <Typography noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                        {`${scopeOf(row.scopeCode).label} · ${timeText(row.startTime, row.endTime)}`}
                        {row.scopeCode === 'SHARED' ? (row.editable ? ` · ${row.shares.length}명에게 공유` : ` · ${row.createdByName ?? ''}님이 공유`) : ''}
                      </Typography>
                    </ButtonBase>
                  ))}
                  {dailyTodos.map((todo) => (
                    <Box key={`todo-${todo.todoId}`} sx={{ display: 'flex', alignItems: 'center', minWidth: 0, borderLeft: '3px solid', borderColor: TODO_SCOPE.color }}>
                      <ButtonBase onClick={() => setOpenedTodo(todo.todoId)} sx={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left', px: 1, py: 0.25,
                        '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
                        <Typography noWrap sx={{ fontSize: '0.83rem', fontWeight: 650,
                          textDecoration: todo.doneAt ? 'line-through' : 'none', color: todo.doneAt ? 'text.secondary' : 'text.primary' }}>{todo.title}</Typography>
                        <Typography noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>{TODO_SCOPE.label}</Typography>
                      </ButtonBase>
                      <Checkbox size="small" checked={Boolean(todo.doneAt)} onChange={() => todos.toggle(todo)}
                        slotProps={{ input: { 'aria-label': `${todo.title} 완료` } }} sx={{ p: 0.5, color: TODO_SCOPE.color, '&.Mui-checked': { color: TODO_SCOPE.color } }} />
                    </Box>
                  ))}
                </Stack>
              )}
            {todos.error ? <Alert severity="warning" sx={{ mt: 1 }}>{todos.error}</Alert> : null}
          </Box>
        </Box>
      </Box>
      {openedTodo !== null ? <CalendarTodoDialog todoId={openedTodo} onClose={() => setOpenedTodo(null)} /> : null}
      {opened ? (
        <ScheduleDialog schedule={opened.schedule} date={selected} canManageCompany={data?.canManageCompany === true} userId={data?.userId ?? 0}
          onClose={() => setOpened(null)}
          onDone={(message, date, scope) => {
            setOpened(null);
            showSuccess(message);
            // 필터로 숨긴 구분에 저장해도 방금 저장한 일정은 보이게 한다.
            if (scope) setHidden((current) => current.filter((code) => code !== scope));
            select(date);
            reload();
          }} />
      ) : null}
    </Paper>
  );
}

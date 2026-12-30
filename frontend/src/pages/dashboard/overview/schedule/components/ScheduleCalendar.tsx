import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { monthGrid, SCOPES, TODO_SCOPE, WEEKDAYS } from '../data/scheduleDates';
import type { WorkdayMark } from '../hooks/useWorkdayMarks';
import type { Schedule } from '../types/schedule';

type Props = {
  month: string;
  selected: string;
  today: string;
  schedules: Schedule[];
  todoDates: Set<string>;
  marks: Record<string, WorkdayMark>;
  onSelect: (date: string) => void;
  onMove: (offset: number) => void;
};

export function ScheduleCalendar({ month, selected, today, schedules, todoDates, marks, onSelect, onMove }: Props) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton size="small" aria-label="이전 달" onClick={() => onMove(-1)}><ChevronLeftRounded fontSize="small" /></IconButton>
        <Typography aria-live="polite" sx={{ fontWeight: 750, fontSize: '0.9rem' }}>{`${month.slice(0, 4)} - ${Number(month.slice(5))}월`}</Typography>
        <IconButton size="small" aria-label="다음 달" onClick={() => onMove(1)}><ChevronRightRounded fontSize="small" /></IconButton>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', textAlign: 'center' }}>
        {WEEKDAYS.map((weekday) => <Typography key={weekday} aria-hidden sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{weekday}</Typography>)}
        {monthGrid(month).map((date) => {
          const scopes = SCOPES.filter((scope) => schedules.some((row) => row.scheduleDate === date && row.scopeCode === scope.code));
          const mark = marks[date];
          return (
            <ButtonBase key={date} onClick={() => onSelect(date)} aria-pressed={date === selected}
              aria-label={[date, date === today ? '오늘' : '', mark?.label ?? '', ...scopes.map((scope) => `${scope.label}일정`), todoDates.has(date) ? TODO_SCOPE.label : ''].filter(Boolean).join(' ')}
              sx={{ height: 36, flexDirection: 'column', borderRadius: 1, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
              <Box component="span" sx={{
                width: 25, height: 25, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 600,
                color: mark?.color ? (mark.color === 'red' ? 'error.main' : 'info.main') : date.startsWith(month) ? 'text.primary' : 'text.disabled',
                opacity: mark?.color && !date.startsWith(month) ? 0.45 : 1,
                ...(date === today && { border: '1.5px solid', borderColor: 'primary.main', color: 'primary.main' }),
                ...(date === selected && { bgcolor: 'primary.main', color: 'primary.contrastText' }),
              }}>{Number(date.slice(8))}</Box>
              <Box component="span" sx={{ display: 'flex', gap: '2px', height: 5 }}>
                {scopes.map((scope) => <Box key={scope.code} component="span" sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: scope.color }} />)}
                {todoDates.has(date) ? <Box component="span" sx={{ width: 5, height: 5, borderRadius: '50%', border: '1.5px solid', borderColor: TODO_SCOPE.color }} /> : null}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

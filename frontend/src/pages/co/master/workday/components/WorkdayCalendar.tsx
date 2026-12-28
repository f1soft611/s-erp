import dayGridPlugin from '@fullcalendar/daygrid';
import koLocale from '@fullcalendar/core/locales/ko';
import FullCalendar from '@fullcalendar/react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { memo, useEffect, useRef } from 'react';
import type { WorkdayItem, WorkdayType, WorkdayWeek } from '../types/workday.types';
import { dayColor, isDesignatedOff, isOffType } from '../utils/workdayRules';

type Props = {
  month: string;
  items: WorkdayItem[];
  weeks: WorkdayWeek[];
  typeNames: Record<WorkdayType, string>;
  changedDates: Record<string, unknown>;
  onSelect: (item: WorkdayItem) => void;
};

const toDateKey = (date: Date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
].join('-');

function WorkdayCalendarView({ month, items, weeks, typeNames, changedDates, onSelect }: Props) {
  const calendarRef = useRef<FullCalendar>(null);
  const byDate = new Map(items.map((item) => [item.workdayDate, item]));

  useEffect(() => {
    // FullCalendar는 React 렌더 중 이동하면 flushSync 경고를 내므로 뒤로 미룬다.
    queueMicrotask(() => calendarRef.current?.getApi().gotoDate(`${month}-01`));
  }, [month]);

  return (
    <Box
      sx={(theme) => ({
        minWidth: 0,
        '& .fc': { '--fc-border-color': theme.palette.divider, '--fc-today-bg-color': 'transparent' },
        '& .fc .fc-col-header-cell-cushion': { color: 'text.secondary', fontWeight: 700, py: 0.75 },
        '& .fc .fc-day-sun .fc-col-header-cell-cushion': { color: 'error.main' },
        '& .fc .fc-day-sat .fc-col-header-cell-cushion': { color: 'info.main' },
        // 날짜 버튼이 칸 전체를 덮어야 배경색과 클릭 영역이 칸과 같아진다.
        '& .fc td.fc-daygrid-day': { position: 'relative' },
        '& .fc .fc-daygrid-day-frame': { position: 'static', minHeight: { xs: 56, sm: 64 } },
        '& .fc .fc-daygrid-day-top': { display: 'block' },
        '& .fc .fc-daygrid-day-number': { display: 'block', width: '100%', p: 0, position: 'static' },
        '& .fc td.fc-day-today': { boxShadow: `inset 0 0 0 2px ${theme.palette.primary.main}` },
      })}
    >
      <FullCalendar
        ref={calendarRef}
        plugins={[dayGridPlugin]}
        locale={koLocale}
        initialView="dayGridMonth"
        initialDate={`${month}-01`}
        headerToolbar={false}
        // 창 높이에 맞춰 주 단위 줄을 나눠, 한 달이 한 화면에 들어오게 한다.
        height="clamp(440px, calc(100dvh - 250px), 820px)"
        fixedWeekCount={false}
        dayCellContent={({ date, isOther }) => {
          const key = toDateKey(date);
          const item = isOther ? undefined : byDate.get(key);
          const color = item ? dayColor(key, item.dayType, item.source) : null;
          // 요일 패턴으로 생긴 휴무일 이름만 눈에 덜 띄게 쓴다.
          const muted = item?.dayType === 'COMPANY_HOLIDAY' && !isDesignatedOff(item.dayType, item.source);
          const textColor = color === 'red' ? 'error.main' : color === 'blue' ? 'primary.main' : 'text.primary';
          const week = date.getDay() === 1 ? weeks.find((row) => row.fromDate === key) : undefined;
          const label = item
            ? item.dayName || (item.dayType === 'WORK' ? '' : typeNames[item.dayType])
            : '';
          return (
            <ButtonBase
              component="div"
              disabled={!item}
              aria-label={item ? `${key} ${typeNames[item.dayType]} ${item.dayName}`.trim() : undefined}
              onClick={() => item && onSelect(item)}
              sx={(theme) => ({
                position: 'absolute', inset: 0, display: 'block', width: '100%', overflow: 'hidden', p: { xs: 0.25, sm: 0.75 }, textAlign: 'left',
                bgcolor: item && isOffType(item.dayType)
                  ? alpha(theme.palette[color === 'blue' ? 'primary' : 'error'].main, 0.07)
                  : item?.dayType === 'SPECIAL_WORK' ? alpha(theme.palette.primary.main, 0.14) : 'transparent',
                '&:hover': { bgcolor: theme.palette.action.hover },
                '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
              })}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 0.5 }}>
                <Typography sx={{ fontSize: { xs: '0.9rem', sm: '1.05rem' }, lineHeight: 1.3, color: textColor, fontWeight: 700, opacity: isOther ? 0.4 : 1 }}>
                  {date.getDate()}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {week ? `W${week.week}` : ''}
                </Typography>
              </Box>
              {label ? (
                <Typography sx={{ mt: 0.25, fontSize: { xs: '0.68rem', sm: '0.875rem' }, lineHeight: 1.35, fontWeight: muted ? 400 : 600,
                  color: muted ? 'text.secondary' : item?.dayType === 'SPECIAL_WORK' ? 'primary.main' : textColor, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
                  {label}
                </Typography>
              ) : null}
              {item && changedDates[key] ? (
                <Typography variant="caption" sx={{ display: 'block', color: 'warning.main', fontWeight: 700 }}>
                  ● 변경
                </Typography>
              ) : null}
            </ButtonBase>
          );
        }}
      />
    </Box>
  );
}

export const WorkdayCalendar = memo(WorkdayCalendarView);

import { useCallback, useEffect, useMemo, useRef } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import koLocale from '@fullcalendar/core/locales/ko';
import type { DatesSetArg, DayCellContentArg, EventClickArg } from '@fullcalendar/core';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { COLOR, toFullCalendarEvents } from '../data/salesCalendarView';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

type Props = {
  events: SalesCalendarEvent[];
  /** 현재 조회된 기간(yyyy-MM-dd). 이 범위를 벗어나는 이동일 때만 새로 조회한다. */
  rangeStart: string;
  rangeEnd: string;
  /** 탭을 갔다 와서 달력을 다시 만들 때 열 날짜·보기 방식. 조회 범위(격자 전체 범위)와는 별개로 기억한다. */
  initialDate: string;
  initialViewType: string;
  onViewChange: (viewType: string, date: string) => void;
  onSelect: (event: SalesCalendarEvent) => void;
  onRangeChange: (start: string, end: string) => void;
};

const LEGEND: Array<{ label: string; color: string }> = [
  { label: '계획', color: COLOR.planned }, { label: '부분출하', color: COLOR.partial },
  { label: '출하완료', color: COLOR.done }, { label: '명세서 발행', color: COLOR.statement },
  { label: '매출마감', color: COLOR.closed }, { label: '지연(출하·납기)', color: COLOR.late },
];

// FullCalendar는 props 참조가 바뀌면 다시 그리므로 변하지 않는 값은 모듈 상수로 둔다.
const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin];
const LOCALES = [koLocale];
const HEADER_TOOLBAR = { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' };
const BUTTON_TEXT = { today: '오늘', month: '월', week: '주', day: '일' };
const moreLinkText = (count: number) => `+${count}건 더보기`;

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** FullCalendar 무료 패키지(dayGrid·timeGrid·interaction)만 사용한다. 일정은 서버 응답을 그대로 표시한다. */
export function SalesCalendarCalendarView({ events, rangeStart, rangeEnd, initialDate, initialViewType, onViewChange, onSelect, onRangeChange }: Props) {
  const calendarRef = useRef<FullCalendar>(null);
  const firstRender = useRef(true);
  const lastReported = useRef<string | null>(null);
  const opening = useRef({ date: initialDate, viewType: initialViewType });
  const previousRangeStart = useRef(rangeStart);
  const fcEvents = useMemo(() => toFullCalendarEvents(events), [events]);
  const countByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    events.forEach((event) => { counts[event.eventDate] = (counts[event.eventDate] ?? 0) + 1; });
    return counts;
  }, [events]);

  // 검색 조건에서 기간이 바뀌면(달력 이동으로 인한 변경은 제외) 그 기간으로 달력을 옮긴다. 처음 그릴 때는 initialDate가 맡는다.
  useEffect(() => {
    if (previousRangeStart.current === rangeStart) return;
    previousRangeStart.current = rangeStart;
    if (lastReported.current === rangeStart) return;
    const api = calendarRef.current?.getApi();
    if (!api) return;
    // 이미 보이는 기간 안이면 옮기지 않는다(불필요한 datesSet 재발생 방지).
    const target = new Date(`${rangeStart}T00:00:00`);
    if (target >= api.view.currentStart && target < api.view.currentEnd) return;
    api.gotoDate(rangeStart);
  }, [rangeStart]);

  const rangeRef = useRef({ rangeStart, rangeEnd, onRangeChange, onSelect, onViewChange });
  rangeRef.current = { rangeStart, rangeEnd, onRangeChange, onSelect, onViewChange };

  const handleDatesSet = useCallback((info: DatesSetArg) => {
    // 보고 있는 날짜·보기 방식은 항상 기억한다(월 보기의 currentStart는 그 달 1일).
    rangeRef.current.onViewChange(info.view.type, localDate(info.view.currentStart));
    if (firstRender.current) { firstRender.current = false; return; }
    const start = localDate(info.start);
    const endExclusive = new Date(info.end);
    endExclusive.setDate(endExclusive.getDate() - 1);
    const end = localDate(endExclusive);
    const current = rangeRef.current;
    if (start >= current.rangeStart && end <= current.rangeEnd) return;
    lastReported.current = start;
    current.onRangeChange(start, end);
  }, []);

  const handleEventClick = useCallback((info: EventClickArg) => {
    info.jsEvent.preventDefault();
    rangeRef.current.onSelect(info.event.extendedProps.source as SalesCalendarEvent);
  }, []);

  const renderDayCell = useCallback((arg: DayCellContentArg) => {
    const count = countByDate[localDate(arg.date)] ?? 0;
    return <>
      <span>{arg.dayNumberText}</span>
      {count > 0 ? <span data-testid="sales-calendar-day-count" style={{ float: 'right', marginRight: 4, padding: '0 6px', borderRadius: 8, background: '#eee', color: '#444', fontSize: 11 }}>{count}</span> : null}
    </>;
  }, [countByDate]);

  return <Box sx={(theme) => ({
    minWidth: 0,
    // FullCalendar 기본 색(노란 오늘, 흰 배경)을 테마 색으로 바꿔 카드 안에서 자연스럽게 보이게 한다.
    '& .fc': {
      fontSize: 13,
      '--fc-border-color': theme.palette.divider,
      '--fc-page-bg-color': theme.palette.background.paper,
      '--fc-neutral-bg-color': theme.palette.action.hover,
      '--fc-today-bg-color': alpha(theme.palette.primary.main, 0.08),
      '--fc-more-link-bg-color': 'transparent',
    },
    '& .fc .fc-col-header-cell': { backgroundColor: theme.palette.action.hover },
    '& .fc .fc-col-header-cell-cushion': { color: theme.palette.text.secondary, fontWeight: 700, padding: '6px 4px' },
    '& .fc .fc-daygrid-day-number': { color: theme.palette.text.primary },
    '& .fc .fc-day-other .fc-daygrid-day-number': { color: theme.palette.text.disabled },
    '& .fc .fc-day-sun .fc-daygrid-day-number': { color: theme.palette.error.main },
    '& .fc .fc-day-sat .fc-daygrid-day-number': { color: theme.palette.primary.main },
    '& .fc .fc-scrollgrid': { borderRadius: 1, overflow: 'hidden' },
    '& .fc-event': { cursor: 'pointer' },
  })}>
    <FullCalendar ref={calendarRef} plugins={PLUGINS} locales={LOCALES} locale="ko" initialView={opening.current.viewType} initialDate={opening.current.date}
      headerToolbar={HEADER_TOOLBAR} buttonText={BUTTON_TEXT} events={fcEvents} height="auto" navLinks dayMaxEvents={3}
      moreLinkText={moreLinkText} datesSet={handleDatesSet} eventClick={handleEventClick} dayCellContent={renderDayCell} />
    <Box component="ul" role="list" aria-label="범례" sx={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 1.5, m: 0, mt: 1, p: 0 }}>
      {LEGEND.map((item) => <Typography key={item.label} component="li" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Box component="span" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: item.color }} />
        {item.label}
      </Typography>)}
    </Box>
  </Box>;
}

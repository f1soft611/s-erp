import type { Theme } from '@mui/material/styles';
import { useMemo, useRef, type ReactNode } from 'react';
import { Box, Table } from '@mui/material';
import { buildDailyTotals, daysBetween, formatQty } from '../data/salesCalendarView';
import { useScrollToToday } from '../hooks/useScrollToToday';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function weekday(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isWeekend(date: string) {
  const dow = weekday(date);
  return dow === 0 || dow === 6;
}

/**
 * 업체별·품목별 타임라인 공통 표 뼈대. 좌측 행 머리 열은 고정, 날짜는 가로 스크롤하며 처음에 오늘 열로 이동한다.
 * 셀은 일반 td로 두고 스타일은 표 하나의 sx에서 준다(수천 개 셀에 MUI 스타일을 각각 만들지 않기 위함).
 */
export function SalesCalendarTimelineFrame({ events, startDate, endDate, cornerLabel, children }: {
  events: SalesCalendarEvent[];
  startDate: string;
  endDate: string;
  cornerLabel: string;
  children: (days: string[]) => ReactNode;
}) {
  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const totals = useMemo(() => buildDailyTotals(events, days), [events, days]);
  // 자정을 넘겨 화면을 띄워 둬도 오늘 강조가 밀리지 않게 렌더링마다 계산한다.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollToToday(scrollRef, today, [days]);

  return <Box ref={scrollRef} data-testid="sales-calendar-timeline-scroll" sx={{ overflowX: 'auto', maxWidth: '100%', border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
    <Table size="small" sx={{
      width: 'max-content', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0,
      '& th, & td': { borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'divider', p: '2px', fontSize: 12, verticalAlign: 'top', textAlign: 'center', minWidth: 92 },
      '& th.customer, & th.corner': { position: 'sticky', left: 0, zIndex: 2, bgcolor: 'background.default', textAlign: 'left', minWidth: 140, p: '4px 8px' },
      '& th.day.weekend, & td.weekend': { bgcolor: 'action.hover' },
      '& th.day.today': { bgcolor: 'primary.light', color: 'primary.contrastText' },
      '& tbody tr:hover td': { bgcolor: 'action.hover' },
      // 고정 열은 hover 색(반투명)을 배경색으로 바꾸면 비쳐 보여 스크롤된 칩이 겹친다. 불투명 배경 위에 hover 색을 덧칠한다.
      '& tbody tr:hover th.customer': { backgroundImage: (theme: Theme) => `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})` },
      '& .customer-name': { fontWeight: 700 }, '& .customer-sum': { color: 'text.secondary', fontSize: 11 },
      '& .chip': { display: 'block', width: '100%', boxSizing: 'border-box', margin: '0 0 2px', padding: '1px 3px', borderRadius: '3px', fontSize: 11, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      '& .chip .name': { marginRight: '4px', opacity: 0.9 },
      '& tr.projected td, & tr.projected th': { bgcolor: 'background.default', color: 'text.secondary', fontSize: 11 },
      '& tr.projected td[data-negative="true"]': { color: 'error.main', fontWeight: 700, bgcolor: 'error.lighter' },
      '& tr.totals td, & tr.totals th': { bgcolor: 'background.default', fontWeight: 700 },
    }}>
      <thead>
        <tr>
          <th className="corner">{cornerLabel}</th>
          {days.map((day) => {
            const cls = ['day', isWeekend(day) ? 'weekend' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
            return <th key={day} data-date={day} className={cls}>{`${day.slice(5)} ${WEEKDAYS[weekday(day)]}`}</th>;
          })}
        </tr>
      </thead>
      <tbody>
        {children(days)}
        <tr className="totals" data-testid="sales-calendar-timeline-totals">
          <th scope="row" className="customer">일자별 출하계획 합계</th>
          {days.map((day) => <td key={day} data-date={day}>{formatQty(totals[day])}</td>)}
        </tr>
      </tbody>
    </Table>
  </Box>;
}

import type { Theme } from '@mui/material/styles';
import { useMemo, useRef, type ReactNode } from 'react';
import { Box, Table } from '@mui/material';
import { buildDailyTotals, daysBetween, formatQty } from '../data/purchaseCalendarView';
import { useScrollToToday } from '../hooks/useScrollToToday';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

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
 * 구매처별·품목별 타임라인 공통 표 뼈대. 좌측 행 머리 열은 고정, 날짜는 가로 스크롤하며 처음에 오늘 열로 이동한다.
 * (영업 SalesCalendarTimelineFrame과 동일 구조 — 그 파일은 수정하지 않고 이 파일을 별도로 둔다.)
 */
export function PurchaseCalendarTimelineFrame({ events, startDate, endDate, cornerLabel, children }: {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  cornerLabel: string;
  children: (days: string[]) => ReactNode;
}) {
  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const totals = useMemo(() => buildDailyTotals(events, days), [events, days]);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollToToday(scrollRef, today, [days]);

  return <Box ref={scrollRef} data-testid="purchase-calendar-timeline-scroll" sx={{ overflowX: 'auto', maxWidth: '100%', border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
    <Table size="small" sx={{
      width: 'max-content', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0,
      '& th, & td': { borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'divider', p: '2px', fontSize: 12, verticalAlign: 'top', textAlign: 'center', minWidth: 92 },
      '& th.customer, & th.corner': { position: 'sticky', left: 0, zIndex: 2, bgcolor: 'background.default', textAlign: 'left', minWidth: 140, p: '4px 8px' },
      '& th.day.weekend, & td.weekend': { bgcolor: 'action.hover' },
      '& th.day.today': { bgcolor: 'primary.light', color: 'primary.contrastText' },
      '& tbody tr:hover td': { bgcolor: 'action.hover' },
      '& tbody tr:hover th.customer': { backgroundImage: (theme: Theme) => `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})` },
      '& .customer-name': { fontWeight: 700 }, '& .customer-sum': { color: 'text.secondary', fontSize: 11 },
      '& .chip': { display: 'block', width: '100%', boxSizing: 'border-box', margin: '0 0 2px', padding: '1px 3px', borderRadius: '3px', fontSize: 11, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      '& .chip .name': { marginRight: '4px', opacity: 0.9 },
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
        <tr className="totals" data-testid="purchase-calendar-timeline-totals">
          <th scope="row" className="customer">일자별 발주수량 합계</th>
          {days.map((day) => <td key={day} data-date={day}>{formatQty(totals[day])}</td>)}
        </tr>
      </tbody>
    </Table>
  </Box>;
}

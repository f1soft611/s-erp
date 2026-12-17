import { memo, useMemo } from 'react';
import { buildTimelineRows, formatQty, type TimelineRow } from '../data/salesCalendarView';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';
import { SalesCalendarEventChip } from './SalesCalendarEventChip';
import { isWeekend, SalesCalendarTimelineFrame } from './SalesCalendarTimelineFrame';

type Props = {
  events: SalesCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: SalesCalendarEvent) => void;
};

// 행 단위로 메모해 선택·탭 전환 때 수백 개 출하처 행을 다시 그리지 않는다.
const CustomerRow = memo(function CustomerRow({ row, days, onSelect }: { row: TimelineRow; days: string[]; onSelect: (event: SalesCalendarEvent) => void }) {
  return <tr>
    <th scope="row" className="customer">
      <div className="customer-name">{row.customerName}</div>
      <div className="customer-sum">{`${row.planCount}건 / ${formatQty(row.planQty)}`}</div>
    </th>
    {days.map((day) => {
      const cell = row.cells[day];
      return <td key={day} data-customer={row.customerKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
        {cell ? cell.map((event) => <SalesCalendarEventChip key={`${event.kind}-${event.eventId}`} event={event} nameField="materialName" onSelect={onSelect} />) : null}
      </td>;
    })}
  </tr>;
});

/** 업체별 타임라인. 행·셀 계산은 buildTimelineRows가 하고 이 컴포넌트는 표시만 한다. */
export function SalesCalendarTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <SalesCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="출하처 (계획건수 / 수량)">
    {(days) => <TimelineRows events={events} days={days} onSelect={onSelect} />}
  </SalesCalendarTimelineFrame>;
}

function TimelineRows({ events, days, onSelect }: { events: SalesCalendarEvent[]; days: string[]; onSelect: (event: SalesCalendarEvent) => void }) {
  const rows = useMemo(() => buildTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <CustomerRow key={row.customerKey} row={row} days={days} onSelect={onSelect} />)}</>;
}

import { memo, useMemo } from 'react';
import { buildItemTimelineRows, formatQty, type ItemTimelineRow } from '../data/salesCalendarView';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';
import { SalesCalendarEventChip } from './SalesCalendarEventChip';
import { isWeekend, SalesCalendarTimelineFrame } from './SalesCalendarTimelineFrame';

type Props = {
  events: SalesCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: SalesCalendarEvent) => void;
};

// 품목 1개 = 일정 행 + 예상 재고 행. 행 단위로 메모해 선택·탭 전환 때 다시 그리지 않는다.
const ItemRows = memo(function ItemRows({ row, days, onSelect }: { row: ItemTimelineRow; days: string[]; onSelect: (event: SalesCalendarEvent) => void }) {
  return <>
    <tr>
      <th scope="row" className="customer">
        <div className="customer-name">{row.materialName}</div>
        <div className="customer-sum">{row.materialCode}</div>
        <div className="customer-sum">{`${row.planCount}건 / ${formatQty(row.planQty)}`}</div>
        <div className="customer-sum">{`현재고 ${formatQty(row.onhandQty)}`}</div>
      </th>
      {days.map((day) => {
        const cell = row.cells[day];
        return <td key={day} data-item={row.materialKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
          {cell ? cell.map((event) => <SalesCalendarEventChip key={`${event.kind}-${event.eventId}`} event={event} nameField="customerName" onSelect={onSelect} />) : null}
        </td>;
      })}
    </tr>
    <tr className="projected" data-testid={`sales-calendar-item-projected-${row.materialKey}`}>
      <th scope="row" className="customer">예상 재고</th>
      {days.map((day) => <td key={day} data-date={day} data-negative={row.projected[day] < 0 ? 'true' : undefined}>{formatQty(row.projected[day])}</td>)}
    </tr>
  </>;
});

function Rows({ events, days, onSelect }: { events: SalesCalendarEvent[]; days: string[]; onSelect: (event: SalesCalendarEvent) => void }) {
  const rows = useMemo(() => buildItemTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <ItemRows key={row.materialKey} row={row} days={days} onSelect={onSelect} />)}</>;
}

/**
 * 품목별 타임라인. 예상 재고 = 현재고 − 미완료 출하계획 잔량 누적(수주납기·입고예정 제외, 조회 기간 이전 지연 계획 미반영).
 * 계산은 buildItemTimelineRows가 하고 이 컴포넌트는 표시만 한다.
 */
export function SalesCalendarItemTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <SalesCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="품목 (계획건수 / 수량 / 현재고)">
    {(days) => <Rows events={events} days={days} onSelect={onSelect} />}
  </SalesCalendarTimelineFrame>;
}

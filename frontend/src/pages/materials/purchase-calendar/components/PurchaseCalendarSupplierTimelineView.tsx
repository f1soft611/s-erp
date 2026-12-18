import { memo, useMemo } from 'react';
import { buildSupplierTimelineRows, formatQty, type SupplierTimelineRow } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';
import { PurchaseCalendarEventChip } from './PurchaseCalendarEventChip';
import { isWeekend, PurchaseCalendarTimelineFrame } from './PurchaseCalendarTimelineFrame';

type Props = {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: PurchaseCalendarEvent) => void;
};

const SupplierRow = memo(function SupplierRow({ row, days, onSelect }: { row: SupplierTimelineRow; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  return <tr>
    <th scope="row" className="customer">
      <div className="customer-name">{row.supplierName}</div>
      <div className="customer-sum">{`${row.orderCount}건 / ${formatQty(row.orderQty)}`}</div>
    </th>
    {days.map((day) => {
      const cell = row.cells[day];
      return <td key={day} data-customer={row.supplierKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
        {cell ? cell.map((event) => <PurchaseCalendarEventChip key={event.purchaseOrderDetailId} event={event} nameField="materialName" onSelect={onSelect} />) : null}
      </td>;
    })}
  </tr>;
});

/** 구매처별 타임라인. 행·셀 계산은 buildSupplierTimelineRows가 하고 이 컴포넌트는 표시만 한다. */
export function PurchaseCalendarSupplierTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <PurchaseCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="구매처 (발주건수 / 수량)">
    {(days) => <Rows events={events} days={days} onSelect={onSelect} />}
  </PurchaseCalendarTimelineFrame>;
}

function Rows({ events, days, onSelect }: { events: PurchaseCalendarEvent[]; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  const rows = useMemo(() => buildSupplierTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <SupplierRow key={row.supplierKey} row={row} days={days} onSelect={onSelect} />)}</>;
}

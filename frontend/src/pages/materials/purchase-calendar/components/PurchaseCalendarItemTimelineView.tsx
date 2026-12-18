import { memo, useMemo } from 'react';
import { buildItemTimelineRows, formatQty, type ItemTimelineRow } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';
import { PurchaseCalendarEventChip } from './PurchaseCalendarEventChip';
import { isWeekend, PurchaseCalendarTimelineFrame } from './PurchaseCalendarTimelineFrame';

type Props = {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: PurchaseCalendarEvent) => void;
};

const ItemRow = memo(function ItemRow({ row, days, onSelect }: { row: ItemTimelineRow; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  return <tr>
    <th scope="row" className="customer">
      <div className="customer-name">{row.materialName}</div>
      <div className="customer-sum">{row.materialCode}</div>
      <div className="customer-sum">{`${row.orderCount}건 / ${formatQty(row.orderQty)}`}</div>
      <div className="customer-sum">{`현재고 ${formatQty(row.onhandQty)}`}</div>
    </th>
    {days.map((day) => {
      const cell = row.cells[day];
      return <td key={day} data-item={row.materialKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
        {cell ? cell.map((event) => <PurchaseCalendarEventChip key={event.purchaseOrderDetailId} event={event} nameField="supplierName" onSelect={onSelect} />) : null}
      </td>;
    })}
  </tr>;
});

function Rows({ events, days, onSelect }: { events: PurchaseCalendarEvent[]; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  const rows = useMemo(() => buildItemTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <ItemRow key={row.materialKey} row={row} days={days} onSelect={onSelect} />)}</>;
}

/** 품목별 타임라인. 발주 이벤트를 품목 축으로 그룹핑만 한다(재고 예상치 투영 없음 — 재고는 상세 패널에서 본다). */
export function PurchaseCalendarItemTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <PurchaseCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="품목 (발주건수 / 수량 / 현재고)">
    {(days) => <Rows events={events} days={days} onSelect={onSelect} />}
  </PurchaseCalendarTimelineFrame>;
}

import { memo, type KeyboardEvent } from 'react';
import { chipText, eventColor, eventTitle } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

/** 타임라인 셀의 일정 칩. 구매처별 타임라인은 품목명을, 품목별 타임라인은 구매처명을 앞에 붙인다. */
export const PurchaseCalendarEventChip = memo(function PurchaseCalendarEventChip({ event, nameField, onSelect }: {
  event: PurchaseCalendarEvent;
  nameField: 'materialName' | 'supplierName';
  onSelect: (event: PurchaseCalendarEvent) => void;
}) {
  const color = eventColor(event);
  const activate = (key: KeyboardEvent) => {
    if (key.key === 'Enter' || key.key === ' ') { key.preventDefault(); onSelect(event); }
  };
  return <button type="button" className="chip" title={eventTitle(event)} aria-label={eventTitle(event)}
    onClick={() => onSelect(event)} onKeyDown={activate}
    style={{ background: color.bg, color: color.fg, border: `1.5px solid ${color.bg}` }}>
    <span className="name">{event[nameField]}</span>{' '}{chipText(event)}
  </button>;
});

import { memo, type KeyboardEvent } from 'react';
import { chipText, eventColor, eventTitle } from '../data/salesCalendarView';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

/** 타임라인 셀의 일정 칩. 업체별은 품목명을, 품목별은 출하처명을 앞에 붙인다. */
export const SalesCalendarEventChip = memo(function SalesCalendarEventChip({ event, nameField, onSelect }: {
  event: SalesCalendarEvent;
  nameField: 'materialName' | 'customerName';
  onSelect: (event: SalesCalendarEvent) => void;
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

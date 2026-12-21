import type { EventInput } from '@fullcalendar/core';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

export interface EventColor { bg: string; fg: string }

export const COLOR = {
  late: '#c62828', closed: '#546e7a', done: '#2e7d32', partial: '#f9a825', planned: '#1976d2',
} as const;

/** 색상 우선순위: 지연 > 매입마감완료 > 입고완료 > 진행 중(가입고~검사) > 발주완료(대기). */
export function eventColor(event: PurchaseCalendarEvent): EventColor {
  let bg: string = COLOR.planned;
  if (event.late) bg = COLOR.late;
  else if (event.closingStatus === 'DONE') bg = COLOR.closed;
  else if (event.receiptStatus === 'DONE') bg = COLOR.done;
  else if (event.arrivalStatus !== 'NONE' || event.receiptStatus === 'PARTIAL') bg = COLOR.partial;
  return { bg, fg: bg === COLOR.partial ? '#222' : '#fff' };
}

export function formatQty(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : String(value);
}

/** 칩에 붙는 수량 문구. 부분입고는 입고/발주 수량을, 그 외는 발주수량을 보여준다. */
export function chipText(event: PurchaseCalendarEvent): string {
  if (event.receiptStatus === 'PARTIAL') return `${formatQty(event.receivedQty)}/${formatQty(event.orderQty)}`;
  return formatQty(event.orderQty);
}

export function eventTitle(event: PurchaseCalendarEvent): string {
  return `${event.supplierName} ${event.materialName} ${chipText(event)}`;
}

/** start는 서버의 yyyy-MM-dd 문자열을 그대로 쓴다(Date 변환 시 시간대로 하루 밀리는 것을 방지). */
export function toFullCalendarEvents(events: PurchaseCalendarEvent[]): EventInput[] {
  return events.map((event) => {
    const color = eventColor(event);
    return {
      id: String(event.purchaseOrderDetailId),
      title: eventTitle(event),
      start: event.eventDate,
      allDay: true,
      backgroundColor: color.bg,
      borderColor: color.bg,
      textColor: color.fg,
      extendedProps: { source: event },
    };
  });
}

/** start~end(포함)의 날짜 문자열 목록. UTC 자정 기준 계산이라 시간대·DST 영향이 없다. */
export function daysBetween(start: string, end: string): string[] {
  const parse = (value: string) => { const [y, m, d] = value.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const result: string[] = [];
  for (let ms = parse(start); ms <= parse(end); ms += 86400000) result.push(new Date(ms).toISOString().slice(0, 10));
  return result;
}

export interface SupplierTimelineRow {
  supplierKey: string;
  supplierName: string;
  orderCount: number;
  orderQty: number;
  cells: Record<string, PurchaseCalendarEvent[]>;
}

/** 구매처별 행. 조회 날짜 범위 밖 일정은 셀에 넣지 않는다. */
export function buildSupplierTimelineRows(events: PurchaseCalendarEvent[], days: string[]): SupplierTimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, SupplierTimelineRow>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = String(event.supplierId);
    let row = rows.get(key);
    if (!row) { row = { supplierKey: key, supplierName: event.supplierName, orderCount: 0, orderQty: 0, cells: {} }; rows.set(key, row); }
    (row.cells[event.eventDate] ??= []).push(event);
    row.orderCount += 1;
    row.orderQty += Number(event.orderQty);
  }
  return Array.from(rows.values()).sort((a, b) => a.supplierName.localeCompare(b.supplierName, 'ko'));
}

/** 일자별 발주수량 합계. */
export function buildDailyTotals(events: PurchaseCalendarEvent[], days: string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  days.forEach((day) => { totals[day] = 0; });
  for (const event of events) {
    if (event.eventDate in totals) totals[event.eventDate] += Number(event.orderQty);
  }
  return totals;
}

export interface ItemTimelineRow {
  materialKey: string;
  materialCode: string;
  materialName: string;
  onhandQty: number;
  orderCount: number;
  orderQty: number;
  cells: Record<string, PurchaseCalendarEvent[]>;
}

/** 품목별 행. 발주 이벤트를 품목 축으로 그룹핑만 한다(재고 예상치 투영은 하지 않는다 — 재고는 상세의 재고 서브패널에서 본다). */
export function buildItemTimelineRows(events: PurchaseCalendarEvent[], days: string[]): ItemTimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, ItemTimelineRow>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = String(event.materialId);
    let row = rows.get(key);
    if (!row) {
      row = { materialKey: key, materialCode: event.materialCode, materialName: event.materialName, onhandQty: Number(event.onhandQty ?? 0), orderCount: 0, orderQty: 0, cells: {} };
      rows.set(key, row);
    }
    (row.cells[event.eventDate] ??= []).push(event);
    row.orderCount += 1;
    row.orderQty += Number(event.orderQty);
  }
  return Array.from(rows.values()).sort((a, b) => a.materialName.localeCompare(b.materialName, 'ko'));
}

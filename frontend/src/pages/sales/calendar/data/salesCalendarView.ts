import type { EventInput } from '@fullcalendar/core';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

export interface EventColor { bg: string; fg: string }

export const COLOR = {
  late: '#c62828', closed: '#546e7a', statement: '#6a1b9a', done: '#2e7d32', partial: '#f9a825', planned: '#1976d2',
} as const;

/** 색상 우선순위: 지연(출하·납기) > 매출마감 전체 > 명세서 전체 > 출하완료 > 부분출하 > 계획. 계획 없는 수주 라인도 같은 칩 모양이다. */
export function eventColor(event: SalesCalendarEvent): EventColor {
  let bg: string = COLOR.planned;
  if (event.late || event.orderLate) bg = COLOR.late;
  else if (event.kind === 'PLAN' && event.closingStatus === 'ALL') bg = COLOR.closed;
  else if (event.kind === 'PLAN' && event.statementStatus === 'ALL') bg = COLOR.statement;
  else if (event.shipmentStatus === 'DONE') bg = COLOR.done;
  else if (event.shipmentStatus === 'PARTIAL') bg = COLOR.partial;
  return { bg, fg: bg === COLOR.partial ? '#222' : '#fff' };
}

export function formatQty(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : String(value);
}

/** 칩에 붙는 수량·상태 문구. 수주만 있고 계획이 없는 라인은 '계획없음', 납기가 지난 일정은 '납기지연'을 덧붙인다. */
export function chipText(event: SalesCalendarEvent): string {
  const qty = event.kind === 'ORDER_DUE' ? '계획없음'
    : event.shipmentStatus === 'PARTIAL' ? `${formatQty(event.shippedQty)}/${formatQty(event.qty)}` : formatQty(event.qty);
  return event.orderLate && !event.late ? `${qty} · 납기지연` : qty;
}

export function eventTitle(event: SalesCalendarEvent): string {
  const base = `${event.customerName} ${event.materialName}`;
  return `${base} ${chipText(event)}`;
}

/** start는 서버의 yyyy-MM-dd 문자열을 그대로 쓴다(Date 변환 시 시간대로 하루 밀리는 것을 방지). */
export function toFullCalendarEvents(events: SalesCalendarEvent[]): EventInput[] {
  return events.map((event) => {
    const color = eventColor(event);
    return {
      id: `${event.kind}-${event.eventId}`,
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

export interface TimelineRow {
  customerKey: string;
  customerName: string;
  planCount: number;
  planQty: number;
  cells: Record<string, SalesCalendarEvent[]>;
}

/** 출하처별 행. 건수·수량은 출하계획(PLAN)만 집계하고, 조회 날짜 범위 밖 일정은 셀에 넣지 않는다. */
export function buildTimelineRows(events: SalesCalendarEvent[], days: string[]): TimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, TimelineRow>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = String(event.customerId);
    let row = rows.get(key);
    if (!row) { row = { customerKey: key, customerName: event.customerName, planCount: 0, planQty: 0, cells: {} }; rows.set(key, row); }
    (row.cells[event.eventDate] ??= []).push(event);
    if (event.kind === 'PLAN') { row.planCount += 1; row.planQty += Number(event.qty); }
  }
  return Array.from(rows.values()).sort((a, b) => a.customerName.localeCompare(b.customerName, 'ko'));
}

/** 일자별 출하계획 수량 합계. 수주납기 수량은 합산하지 않는다. */
export function buildDailyTotals(events: SalesCalendarEvent[], days: string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  days.forEach((day) => { totals[day] = 0; });
  for (const event of events) {
    if (event.kind === 'PLAN' && event.eventDate in totals) totals[event.eventDate] += Number(event.qty);
  }
  return totals;
}

export interface ItemTimelineRow {
  materialKey: string;
  materialCode: string;
  materialName: string;
  onhandQty: number;
  planCount: number;
  planQty: number;
  cells: Record<string, SalesCalendarEvent[]>;
  /** 일자별 예상 재고 = 현재고 − (그 날까지의 미완료 출하계획 잔량 누적). 수주납기·입고예정은 반영하지 않는다. */
  projected: Record<string, number>;
}

/** 품목별 행. 조회 날짜 범위 밖 일정은 넣지 않는다(범위 이전의 지연 계획은 예상 재고에 반영되지 않는다). */
export function buildItemTimelineRows(events: SalesCalendarEvent[], days: string[]): ItemTimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, ItemTimelineRow>();
  const remainingByDay = new Map<string, Record<string, number>>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = event.materialId !== null && event.materialId !== undefined ? String(event.materialId) : `code:${event.materialCode}`;
    let row = rows.get(key);
    if (!row) {
      row = { materialKey: key, materialCode: event.materialCode, materialName: event.materialName, onhandQty: Number(event.onhandQty ?? 0), planCount: 0, planQty: 0, cells: {}, projected: {} };
      rows.set(key, row);
      remainingByDay.set(key, {});
    }
    (row.cells[event.eventDate] ??= []).push(event);
    if (event.kind === 'PLAN') {
      row.planCount += 1;
      row.planQty += Number(event.qty);
      if (event.shipmentStatus !== 'DONE') {
        const perDay = remainingByDay.get(key) as Record<string, number>;
        perDay[event.eventDate] = (perDay[event.eventDate] ?? 0) + Math.max(0, Number(event.remainingQty));
      }
    }
  }
  rows.forEach((row, key) => {
    const perDay = remainingByDay.get(key) as Record<string, number>;
    let stock = row.onhandQty;
    for (const day of days) {
      stock -= perDay[day] ?? 0;
      row.projected[day] = stock;
    }
  });
  return Array.from(rows.values()).sort((a, b) => a.materialName.localeCompare(b.materialName, 'ko'));
}

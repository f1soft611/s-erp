import { describe, expect, it } from 'vitest';
import {
  buildDailyTotals, buildTimelineRows, chipText, daysBetween, eventColor, toFullCalendarEvents,
} from '../src/pages/sales/calendar/data/salesCalendarView';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

function plan(overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: 1, eventDate: '2026-12-17', planNo: 'DP-1', orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, customerName: 'A업체', materialCode: 'P1', materialName: '제품A',
    unit: 'EA', qty: '100', shippedQty: '0', remainingQty: '100', shipmentStatus: 'PLANNED', late: false, orderLate: false,
    statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true, deliveryCount: 0, statementedCount: 0,
    closedCount: 0, remark: '', ...overrides,
  };
}
function due(overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return plan({ kind: 'ORDER_DUE', eventId: 900, planNo: null, hasPlan: true, ...overrides });
}

describe('eventColor', () => {
  it('follows the priority late > closed > statement > done > partial > planned', () => {
    expect(eventColor(plan({ late: true, closingStatus: 'ALL' })).bg).toBe('#c62828');
    expect(eventColor(plan({ shipmentStatus: 'DONE', closingStatus: 'ALL', statementStatus: 'ALL' })).bg).toBe('#546e7a');
    expect(eventColor(plan({ shipmentStatus: 'DONE', statementStatus: 'ALL' })).bg).toBe('#6a1b9a');
    expect(eventColor(plan({ shipmentStatus: 'DONE' })).bg).toBe('#2e7d32');
    expect(eventColor(plan({ shipmentStatus: 'PARTIAL' })).bg).toBe('#f9a825');
    expect(eventColor(plan()).bg).toBe('#1976d2');
  });

  it('does not treat a partial statement or closing as the finished stage', () => {
    expect(eventColor(plan({ shipmentStatus: 'DONE', statementStatus: 'PARTIAL', closingStatus: 'PARTIAL' })).bg).toBe('#2e7d32');
  });

  it('colors planless order lines and planned chips the same way (no outline)', () => {
    expect(eventColor(due())).toEqual(eventColor(plan()));
    expect(eventColor(due({ late: true })).bg).toBe('#c62828');
  });

  it('shows a plan chip as late when its order line is past due even if the plan itself is not late', () => {
    expect(eventColor(plan({ orderLate: true })).bg).toBe('#c62828');
    expect(chipText(plan({ orderLate: true }))).toContain('납기지연');
    expect(chipText(plan({ orderLate: true, late: true }))).not.toContain('납기지연');
    expect(chipText(plan())).toBe('100');
  });
});

describe('toFullCalendarEvents', () => {
  it('keeps the date string untouched (no timezone shift) and builds titles', () => {
    const events = toFullCalendarEvents([
      plan({ eventId: 44, shipmentStatus: 'PARTIAL', shippedQty: '60' }),
      due({ eventId: 7, remainingQty: '40', late: true }),
      due({ eventId: 8, hasPlan: false }),
    ]);
    expect(events[0]).toMatchObject({ id: 'PLAN-44', start: '2026-12-17', allDay: true });
    expect(events[0].title).toContain('60/100');
    expect(events[1].title).not.toContain('◆');
    expect(events[2].title).toContain('계획없음');
    expect((events[0].extendedProps as { source: SalesCalendarEvent }).source.eventId).toBe(44);
  });
});

describe('daysBetween', () => {
  it('lists every day across month and year boundaries using date strings', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(daysBetween('2026-12-17', '2026-12-17')).toEqual(['2026-12-17']);
    expect(daysBetween('2026-12-18', '2026-12-17')).toEqual([]);
  });
});

describe('timeline helpers', () => {
  const days = daysBetween('2026-12-16', '2026-12-18');
  const events = [
    plan({ eventId: 1, customerId: 5, customerName: 'A업체', eventDate: '2026-12-16', qty: '300' }),
    plan({ eventId: 2, customerId: 5, customerName: 'A업체', eventDate: '2026-12-16', qty: '200' }),
    plan({ eventId: 3, customerId: 6, customerName: 'B업체', eventDate: '2026-12-17', qty: '150' }),
    due({ eventId: 4, customerId: 6, customerName: 'B업체', eventDate: '2026-12-17', qty: '999' }),
    plan({ eventId: 5, customerId: 6, customerName: 'B업체', eventDate: '2027-01-30', qty: '1' }),
  ];

  it('groups by customer, stacks same-day events and counts only plans', () => {
    const rows = buildTimelineRows(events, days);
    expect(rows.map((r) => r.customerName)).toEqual(['A업체', 'B업체']);
    expect(rows[0].cells['2026-12-16']).toHaveLength(2);
    expect(rows[0].planCount).toBe(2);
    expect(rows[0].planQty).toBe(500);
    expect(rows[1].planCount).toBe(1);
    expect(rows[1].cells['2026-12-17']).toHaveLength(2);
    expect(Object.keys(rows[1].cells)).not.toContain('2027-01-30');
  });

  it('does not add order due quantities to the daily totals', () => {
    expect(buildDailyTotals(events, days)).toEqual({ '2026-12-16': 500, '2026-12-17': 150, '2026-12-18': 0 });
  });
});

describe('buildItemTimelineRows', () => {
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const base = { materialId: 1, onhandQty: '100' } as Partial<SalesCalendarEvent>;

  it('groups by item and accumulates projected stock from unfinished plan remaining only', async () => {
    const { buildItemTimelineRows } = await import('../src/pages/sales/calendar/data/salesCalendarView');
    const rows = buildItemTimelineRows([
      plan({ ...base, eventId: 1, eventDate: '2026-12-15', remainingQty: '30' }),
      plan({ ...base, eventId: 2, eventDate: '2026-12-15', remainingQty: '0', shipmentStatus: 'DONE' }),
      plan({ ...base, eventId: 3, eventDate: '2026-12-17', remainingQty: '90' }),
      due({ ...base, eventDate: '2026-12-16', remainingQty: '500' }),
    ], days);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ materialName: '제품A', onhandQty: 100, planCount: 3, planQty: 300 });
    expect(rows[0].projected).toEqual({ '2026-12-14': 100, '2026-12-15': 70, '2026-12-16': 70, '2026-12-17': -20 });
  });

  it('keeps items with different ids apart and sorts by name', async () => {
    const { buildItemTimelineRows } = await import('../src/pages/sales/calendar/data/salesCalendarView');
    const rows = buildItemTimelineRows([
      plan({ materialId: 2, materialName: '나품목', onhandQty: '5', eventDate: '2026-12-14' }),
      plan({ materialId: 1, materialName: '가품목', onhandQty: '9', eventDate: '2026-12-14' }),
    ], days);
    expect(rows.map((row) => row.materialName)).toEqual(['가품목', '나품목']);
  });

  it('ignores events outside the period', async () => {
    const { buildItemTimelineRows } = await import('../src/pages/sales/calendar/data/salesCalendarView');
    expect(buildItemTimelineRows([plan({ ...base, eventDate: '2027-01-01' })], days)).toEqual([]);
  });
});


import { describe, expect, it } from 'vitest';
import {
  filtersToSearchValues, SALES_CALENDAR_SEARCH_FIELDS, searchValuesToFilters,
} from '../src/pages/sales/calendar/data/salesCalendarSearch';
import { defaultSalesCalendarFilters } from '../src/pages/sales/calendar/services/salesCalendar.service';

const base = defaultSalesCalendarFilters(new Date(2026, 11, 17));

describe('sales calendar search fields', () => {
  it('requires the period and has no display-target select (plans and order lines are always shown together)', () => {
    const period = SALES_CALENDAR_SEARCH_FIELDS.find((f) => f.field === 'period');
    expect(period).toMatchObject({ type: 'date', required: true });
    expect(SALES_CALENDAR_SEARCH_FIELDS.find((f) => f.field === 'target')).toBeUndefined();
  });

  it('round-trips filters through the search values', () => {
    const filters = { ...base, customerKeyword: '에프원', itemKeyword: '바',
      orderNo: 'SO-1', shipmentStatus: 'LATE' as const, statementStatus: 'PARTIAL' as const, closingStatus: 'NONE' as const };
    const values = filtersToSearchValues(filters);
    expect(values.period).toEqual({ from: base.startDate, to: base.endDate });
    expect(searchValuesToFilters(values)).toEqual(filters);
  });

  it('always asks for both plans and order lines', () => {
    expect(searchValuesToFilters(filtersToSearchValues(base))).toMatchObject({ includePlan: true, includeOrderDue: true });
  });

  it('tolerates a missing period and trims text', () => {
    const values = { ...filtersToSearchValues(base), period: '' as never, orderNo: '  SO-9 ' };
    const filters = searchValuesToFilters(values);
    expect(filters.startDate).toBe('');
    expect(filters.endDate).toBe('');
    expect(filters.orderNo).toBe('SO-9');
  });
});

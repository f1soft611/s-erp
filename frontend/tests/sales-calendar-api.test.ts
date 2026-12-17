import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGetWithExactDecimals } from '../src/shared/services/apiClient';
import {
  defaultSalesCalendarFilters, fetchOrderLineDetail, fetchPlanDetail, fetchSalesCalendarEvents,
  validateSalesCalendarFilters, validSalesCalendarPeriod, fetchItemStock, focusDateOf,
} from '../src/pages/sales/calendar/services/salesCalendar.service';

vi.mock('../src/shared/services/apiClient', () => ({ apiGetWithExactDecimals: vi.fn() }));

const get = vi.mocked(apiGetWithExactDecimals);
const base = defaultSalesCalendarFilters(new Date(2026, 11, 17));

describe('sales calendar filters', () => {
  it('defaults to the full month grid (Sunday start to Saturday end) with both targets on', () => {
    expect(base).toMatchObject({ startDate: '2026-11-29', endDate: '2027-01-02', includePlan: true, includeOrderDue: true });
  });

  it('opens the calendar on the middle of the period so the grid-wide default shows the intended month', () => {
    expect(focusDateOf('2026-11-29', '2027-01-02')).toBe('2026-12-16');
    expect(focusDateOf('2026-12-10', '2026-12-20')).toBe('2026-12-15');
  });

  it('rejects reversed, malformed and over 93 day periods but allows exactly 93 days', () => {
    expect(validSalesCalendarPeriod({ startDate: '2026-12-31', endDate: '2026-12-01' })).toContain('기간');
    expect(validSalesCalendarPeriod({ startDate: '2026-13-40', endDate: '2026-12-01' })).toContain('기간');
    expect(validSalesCalendarPeriod({ startDate: '2026-09-29', endDate: '2026-12-31' })).toContain('93');
    expect(validSalesCalendarPeriod({ startDate: '2026-09-30', endDate: '2026-12-31' })).toBeNull();
  });

  it('requires at least one display target', () => {
    expect(validateSalesCalendarFilters({ ...base, includePlan: false, includeOrderDue: false })).toContain('표시 대상');
    expect(validateSalesCalendarFilters(base)).toBeNull();
  });
});

describe('fetchSalesCalendarEvents', () => {
  beforeEach(() => get.mockReset());

  it('sends only the selected include targets and omits empty filters', async () => {
    get.mockResolvedValue({ events: [], summary: { totalPlans: 0, scheduledPlans: 0, completedPlans: 0, latePlans: 0, lateOrderLines: 0 } });
    await fetchSalesCalendarEvents({ ...base, includePlan: false, includeOrderDue: true, orderNo: ' SO-1 ', statementStatus: 'PARTIAL', customerKeyword: ' 에프원 ', keyword: ' 통합 ' });
    const url = String(get.mock.calls[0][0]);
    expect(url.startsWith('/api/v1/sales/calendar/events?')).toBe(true);
    expect(url).toContain('include=ORDER_DUE');
    expect(url).toContain('orderNo=SO-1');
    expect(url).toContain('statementStatus=PARTIAL');
    expect(decodeURIComponent(url)).toContain('customerKeyword=에프원&');
    expect(decodeURIComponent(url)).toContain('keyword=통합');
    expect(url).not.toContain('itemKeyword');
    expect(url).not.toContain('shipmentStatus');
  });

  it('refuses to call the server for an invalid period', async () => {
    await expect(fetchSalesCalendarEvents({ ...base, startDate: '2026-12-31', endDate: '2026-12-01' })).rejects.toThrow('기간');
    expect(get).not.toHaveBeenCalled();
  });

  it('rejects a malformed response', async () => {
    get.mockResolvedValue({ events: 'x' });
    await expect(fetchSalesCalendarEvents(base)).rejects.toThrow('응답');
  });

  it('loads plan and order-line details from their own endpoints', async () => {
    get.mockResolvedValue({ item: { event: { eventId: 5 }, deliveries: [] } });
    await fetchPlanDetail(5);
    expect(String(get.mock.calls[0][0])).toBe('/api/v1/sales/calendar/plans/5');
    get.mockResolvedValue({ item: { event: { eventId: 9 }, plans: [] } });
    await fetchOrderLineDetail(9);
    expect(String(get.mock.calls[1][0])).toBe('/api/v1/sales/calendar/order-lines/9');
  });
});

describe('fetchItemStock', () => {
  it('requests the item stock endpoint with exact decimal fields and returns the item', async () => {
    get.mockReset();
    get.mockResolvedValue({ item: { materialId: 9, onhandQty: '150.5', warehouses: [], recentReceipts: [], recentDeliveries: [], incoming: [] } });
    const item = await fetchItemStock(9);
    expect(String(get.mock.calls[0][0])).toBe('/api/v1/sales/calendar/items/9/stock');
    expect(get.mock.calls[0][1]).toEqual(expect.arrayContaining(['onhandQty', 'stockQty', 'qty', 'remainingQty', 'orderQty', 'receivedQty']));
    expect(item.onhandQty).toBe('150.5');
  });

  it('rejects an empty response', async () => {
    get.mockReset();
    get.mockResolvedValue({});
    await expect(fetchItemStock(9)).rejects.toThrow('재고');
  });
});

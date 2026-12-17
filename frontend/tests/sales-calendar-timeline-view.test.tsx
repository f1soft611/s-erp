import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SalesCalendarTimelineView } from '../src/pages/sales/calendar/components/SalesCalendarTimelineView';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

function ev(id: number, overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: id, eventDate: '2026-12-17', planNo: `DP-${id}`, orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, customerName: 'A업체', materialCode: 'P1', materialName: `제품${id}`,
    unit: 'EA', qty: '100', shippedQty: '0', remainingQty: '100', shipmentStatus: 'PLANNED', late: false, orderLate: false,
    statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true, deliveryCount: 0, statementedCount: 0,
    closedCount: 0, remark: '', ...overrides,
  };
}

const events = [
  ev(1, { eventDate: '2026-12-16', qty: '300' }),
  ev(2, { eventDate: '2026-12-16', qty: '200' }),
  ev(3, { customerId: 6, customerName: 'B업체', eventDate: '2026-12-17', qty: '150', shipmentStatus: 'PARTIAL', shippedQty: '60' }),
  ev(4, { kind: 'ORDER_DUE', eventId: 900, customerId: 6, customerName: 'B업체', eventDate: '2026-12-17', qty: '999', remainingQty: '40' }),
];

function setup(list = events, start = '2026-12-14', end = '2026-12-20') {
  const onSelect = vi.fn();
  const view = render(<SalesCalendarTimelineView events={list} startDate={start} endDate={end} onSelect={onSelect} />);
  return { ...view, onSelect };
}

describe('SalesCalendarTimelineView scroll to today', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function mockOffsets() {
    // jsdom은 레이아웃이 없으므로 날짜 헤더의 가로 위치를 날짜 순서로 흉내 낸다(일 = 100px, 고정 열 = 140px).
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
      const date = this.getAttribute('data-date');
      return date ? 140 + (Number(date.slice(8)) - 1) * 100 : 0;
    });
  }

  it('scrolls horizontally so today is the first visible day next to the customer column', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T03:00:00'));
    mockOffsets();
    setup([], '2026-12-01', '2026-12-31');
    // 17일 열의 위치(140 + 1600) − 고정 열 너비(140) = 1600
    expect(screen.getByTestId('sales-calendar-timeline-scroll').scrollLeft).toBe(1600);
  });

  it('stays at the start when today is outside the period', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-02-10T03:00:00'));
    mockOffsets();
    setup([], '2026-12-01', '2026-12-31');
    expect(screen.getByTestId('sales-calendar-timeline-scroll').scrollLeft).toBe(0);
  });
});

describe('SalesCalendarTimelineView', () => {
  it('shows one row per customer with plan count and quantity (order due excluded)', () => {
    setup();
    const rowA = screen.getByText('A업체').closest('tr') as HTMLElement;
    const rowB = screen.getByText('B업체').closest('tr') as HTMLElement;
    expect(within(rowA).getByText('2건 / 500')).toBeInTheDocument();
    expect(within(rowB).getByText('1건 / 150')).toBeInTheDocument();
  });

  it('stacks same-day events of one customer in the same cell', () => {
    const { container } = setup();
    const cell = container.querySelector('td[data-customer="5"][data-date="2026-12-16"]') as HTMLElement;
    expect(within(cell).getAllByRole('button')).toHaveLength(2);
  });

  it('puts planless order lines next to plans of the same customer and day', () => {
    const { container } = setup();
    const cell = container.querySelector('td[data-customer="6"][data-date="2026-12-17"]') as HTMLElement;
    const buttons = within(cell).getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveTextContent('60/150');
    expect(buttons[1]).not.toHaveTextContent('◆');
    expect(buttons[1]).toHaveTextContent('제품4');
    expect(buttons[1]).toHaveTextContent('계획없음');
  });

  it('adds up plan quantities per day and ignores order due quantities', () => {
    const { container } = setup();
    const totals = container.querySelector('tr[data-testid="sales-calendar-timeline-totals"]') as HTMLElement;
    expect(within(totals).getByText('일자별 출하계획 합계')).toBeInTheDocument();
    expect(totals.querySelector('td[data-date="2026-12-16"]')).toHaveTextContent('500');
    expect(totals.querySelector('td[data-date="2026-12-17"]')).toHaveTextContent('150');
    expect(totals.querySelector('td[data-date="2026-12-18"]')).toHaveTextContent('0');
  });

  it('selects an event by click and by keyboard', () => {
    const { onSelect } = setup();
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ eventId: 1 }));
    fireEvent.keyDown(buttons[1], { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ eventId: 2 }));
    fireEvent.keyDown(buttons[1], { key: ' ' });
    expect(onSelect).toHaveBeenCalledTimes(3);
  });

  it('has one date column per day in the period and scrolls horizontally', () => {
    const { container } = setup([], '2026-12-01', '2026-12-31');
    expect(container.querySelectorAll('thead th[data-date]')).toHaveLength(31);
    expect(screen.getByTestId('sales-calendar-timeline-scroll')).toHaveStyle({ overflowX: 'auto' });
  });

  it('renders every event of a large timeline (timing is checked in a real browser, not in jsdom)', () => {
    const many = Array.from({ length: 2000 }, (_, i) => ev(i + 1, {
      customerId: (i % 200) + 1, customerName: `업체${String((i % 200) + 1).padStart(3, '0')}`,
      eventDate: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`,
    }));
    const { container } = setup(many, '2026-12-01', '2026-12-31');
    expect(container.querySelectorAll('button.chip')).toHaveLength(2000);
  });
});

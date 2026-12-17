import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalesCalendarItemTimelineView } from '../src/pages/sales/calendar/components/SalesCalendarItemTimelineView';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

function ev(id: number, overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: id, eventDate: '2026-12-16', planNo: `DP-${id}`, orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, customerName: 'A업체', materialId: 1, onhandQty: '1000',
    materialCode: 'P1', materialName: '제품A', unit: 'EA', qty: '300', shippedQty: '0', remainingQty: '300',
    shipmentStatus: 'PLANNED', late: false, orderLate: false, statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true,
    deliveryCount: 0, statementedCount: 0, closedCount: 0, remark: '', ...overrides,
  };
}

const events = [
  ev(1, { qty: '300', remainingQty: '300' }),
  ev(2, { customerId: 6, customerName: 'B업체', qty: '300', remainingQty: '200', shippedQty: '100', shipmentStatus: 'PARTIAL' }),
  ev(3, { eventDate: '2026-12-17', qty: '400', remainingQty: '0', shippedQty: '400', shipmentStatus: 'DONE' }),
  ev(4, { kind: 'ORDER_DUE', eventId: 900, eventDate: '2026-12-17', qty: '999', remainingQty: '999', planNo: null }),
  ev(5, { eventDate: '2026-12-18', qty: '600', remainingQty: '600' }),
  ev(6, { materialId: 2, materialCode: 'P2', materialName: '제품B', onhandQty: '50', eventDate: '2026-12-15', qty: '10', remainingQty: '10' }),
];

function setup(list = events, onSelect = vi.fn()) {
  const view = render(<SalesCalendarItemTimelineView events={list} startDate="2026-12-14" endDate="2026-12-18" onSelect={onSelect} />);
  return { ...view, onSelect };
}

describe('SalesCalendarItemTimelineView', () => {
  it('shows one row per item with plan count, quantity and current stock', () => {
    setup();
    const rowA = screen.getByText('제품A').closest('tr') as HTMLElement;
    expect(within(rowA).getByText('4건 / 1,600')).toBeInTheDocument();
    expect(within(rowA).getByText('현재고 1,000')).toBeInTheDocument();
    const rowB = screen.getByText('제품B').closest('tr') as HTMLElement;
    expect(within(rowB).getByText('현재고 50')).toBeInTheDocument();
  });

  it('stacks the events of an item and day showing the customer name', () => {
    const { container } = setup();
    const cell = container.querySelector('td[data-item="1"][data-date="2026-12-16"]') as HTMLElement;
    const chips = within(cell).getAllByRole('button');
    expect(chips).toHaveLength(2);
    expect(chips[0]).toHaveTextContent('A업체');
    expect(chips[1]).toHaveTextContent('B업체');
    const dueCell = container.querySelector('td[data-item="1"][data-date="2026-12-17"]') as HTMLElement;
    expect(within(dueCell).getAllByRole('button')[1]).toHaveTextContent('계획없음');
  });

  it('shows the projected stock row: current stock minus unfinished plan remaining, accumulated by day', () => {
    const { container } = setup();
    const projected = (item: string, day: string) => container.querySelector(`tr[data-testid="sales-calendar-item-projected-${item}"] td[data-date="${day}"]`) as HTMLElement;
    expect(projected('1', '2026-12-14')).toHaveTextContent('1,000');
    expect(projected('1', '2026-12-16')).toHaveTextContent('500');   // 1000 - 300 - 200
    expect(projected('1', '2026-12-17')).toHaveTextContent('500');   // 완료된 계획(잔량 0)·수주납기는 차감하지 않는다
    expect(projected('1', '2026-12-18')).toHaveTextContent('-100');  // 500 - 600
    expect(projected('1', '2026-12-18')).toHaveAttribute('data-negative', 'true');
    expect(projected('1', '2026-12-17')).not.toHaveAttribute('data-negative', 'true');
    expect(projected('2', '2026-12-15')).toHaveTextContent('40');
  });

  it('labels the projected row and daily totals', () => {
    const { container } = setup();
    expect(screen.getAllByText('예상 재고').length).toBe(2);
    const totals = container.querySelector('tr[data-testid="sales-calendar-timeline-totals"]') as HTMLElement;
    expect(totals.querySelector('td[data-date="2026-12-16"]')).toHaveTextContent('600');
    expect(totals.querySelector('td[data-date="2026-12-17"]')).toHaveTextContent('400');
  });

  it('selects an event by click', () => {
    const { container, onSelect } = setup();
    const cell = container.querySelector('td[data-item="1"][data-date="2026-12-16"]') as HTMLElement;
    fireEvent.click(within(cell).getAllByRole('button')[0]);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ eventId: 1 }));
  });
});

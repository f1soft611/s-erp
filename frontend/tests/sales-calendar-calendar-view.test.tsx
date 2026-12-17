import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalesCalendarCalendarView } from '../src/pages/sales/calendar/components/SalesCalendarCalendarView';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

function ev(id: number, overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: id, eventDate: '2026-12-17', planNo: `DP-${id}`, orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, customerName: `업체${id}`, materialCode: 'P1', materialName: '제품A',
    unit: 'EA', qty: '100', shippedQty: '0', remainingQty: '100', shipmentStatus: 'PLANNED', late: false, orderLate: false,
    statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true, deliveryCount: 0, statementedCount: 0,
    closedCount: 0, remark: '', ...overrides,
  };
}

function setup(events: SalesCalendarEvent[], props: Partial<Parameters<typeof SalesCalendarCalendarView>[0]> = {}) {
  const onSelect = vi.fn();
  const onRangeChange = vi.fn();
  const onViewChange = vi.fn();
  const view = render(<SalesCalendarCalendarView events={events} rangeStart="2026-12-01" rangeEnd="2026-12-31"
    initialDate="2026-12-01" initialViewType="dayGridMonth" onViewChange={onViewChange}
    onSelect={onSelect} onRangeChange={onRangeChange} {...props} />);
  return { ...view, onSelect, onRangeChange, onViewChange };
}

describe('SalesCalendarCalendarView remount', () => {
  it('opens on the remembered date and view even when the loaded range starts in the previous month', async () => {
    // 월 보기 격자는 전월 말일부터 시작하므로 조회 범위 시작일(11-29)이 아니라 기억한 날짜(12월)로 열려야 한다.
    const { container, onRangeChange } = setup([ev(1)], { rangeStart: '2026-11-29', rangeEnd: '2027-01-02', initialDate: '2026-12-01' });
    await screen.findByText(/업체1 제품A/);
    expect(container.querySelector('.fc-toolbar-title')).toHaveTextContent('2026년 12월');
    expect(onRangeChange).not.toHaveBeenCalled();
  });

  it('opens in the remembered view type', async () => {
    const { container } = setup([ev(1)], { initialViewType: 'timeGridWeek', initialDate: '2026-12-17' });
    await waitFor(() => expect(container.querySelector('.fc-timeGridWeek-view')).not.toBeNull());
  });

  it('reports the view type and date it is showing so the page can restore them', async () => {
    const { onViewChange } = setup([ev(1)]);
    await screen.findByText(/업체1 제품A/);
    fireEvent.click(screen.getByRole('button', { name: '주' }));
    await waitFor(() => expect(onViewChange).toHaveBeenLastCalledWith('timeGridWeek', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)));
  });
});

describe('SalesCalendarCalendarView', () => {
  it('renders plans and planless order lines as the same kind of chip', async () => {
    setup([ev(1), ev(2, { eventDate: '2026-12-18' }),
      ev(3, { kind: 'ORDER_DUE', eventId: 900, eventDate: '2026-12-18', remainingQty: '40' })]);
    expect(await screen.findByText(/업체1 제품A 100/)).toBeInTheDocument();
    expect(screen.getByText(/업체2 제품A 100/)).toBeInTheDocument();
    expect(screen.getByText(/업체3 제품A 계획없음/)).toBeInTheDocument();
  });

  it('shows the number of events on each day', async () => {
    const { container } = setup([ev(1), ev(2), ev(3), ev(4, { eventDate: '2026-12-18' })]);
    await screen.findByText(/업체1 제품A/);
    const day = container.querySelector('td[data-date="2026-12-17"]') as HTMLElement;
    expect(within(day).getByTestId('sales-calendar-day-count')).toHaveTextContent('3');
    const other = container.querySelector('td[data-date="2026-12-18"]') as HTMLElement;
    expect(within(other).getByTestId('sales-calendar-day-count')).toHaveTextContent('1');
    expect(within(container.querySelector('td[data-date="2026-12-19"]') as HTMLElement).queryByTestId('sales-calendar-day-count')).toBeNull();
  });

  it('switches between month, week and day views', async () => {
    const { container } = setup([ev(1)]);
    await screen.findByText(/업체1 제품A/);
    expect(container.querySelector('.fc-dayGridMonth-view')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '주' }));
    await waitFor(() => expect(container.querySelector('.fc-timeGridWeek-view')).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: '일' }));
    await waitFor(() => expect(container.querySelector('.fc-timeGridDay-view')).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: '월' }));
    await waitFor(() => expect(container.querySelector('.fc-dayGridMonth-view')).not.toBeNull());
  });

  it('does not request data on first render but does when navigating outside the loaded range', async () => {
    const { onRangeChange } = setup([ev(1)]);
    await screen.findByText(/업체1 제품A/);
    expect(onRangeChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTitle(/다음/));
    await waitFor(() => expect(onRangeChange).toHaveBeenCalledTimes(1));
    expect(onRangeChange).toHaveBeenCalledWith('2026-12-27', '2027-02-06');
    fireEvent.click(screen.getByTitle(/이전/));
    await waitFor(() => expect(onRangeChange).toHaveBeenCalledTimes(2));
  });

  it('does not request data when the new view stays inside the loaded range', async () => {
    const { onRangeChange } = setup([ev(1)], { rangeStart: '2026-12-01', rangeEnd: '2027-02-28' });
    await screen.findByText(/업체1 제품A/);
    fireEvent.click(screen.getByTitle(/다음/));
    expect(onRangeChange).not.toHaveBeenCalled();
  });

  it('reports the selected event with its original data', async () => {
    const { onSelect } = setup([ev(7, { customerName: '선택업체' })]);
    fireEvent.click(await screen.findByText(/선택업체 제품A/));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({ eventId: 7, kind: 'PLAN' });
  });

  it('limits crowded days and offers a more link', async () => {
    const crowded = Array.from({ length: 12 }, (_, index) => ev(index + 1));
    setup(crowded);
    await screen.findByText(/업체1 제품A/);
    expect(screen.getByText('+9건 더보기')).toBeInTheDocument();
  });

  it('shows a legend for the stage colors', async () => {
    setup([ev(1)]);
    const legend = await screen.findByRole('list', { name: '범례' });
    ['계획', '부분출하', '출하완료', '명세서 발행', '매출마감', '지연'].forEach((label) => {
      expect(within(legend).getByText(new RegExp(label))).toBeInTheDocument();
    });
  });
});

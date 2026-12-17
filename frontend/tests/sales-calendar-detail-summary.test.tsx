import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalesCalendarDetailSummary } from '../src/pages/sales/calendar/components/SalesCalendarDetailSummary';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

const ev = (o: Partial<SalesCalendarEvent> = {}) => ({
  kind: 'PLAN', customerName: '에프투소프트', orderNo: 'SO-20261216-0001', eventDate: '2026-12-23',
  materialName: '테스트', materialCode: '00001', unit: 'G', qty: '2', shippedQty: '0', remainingQty: '2',
  remark: '', ...o,
}) as SalesCalendarEvent;

describe('SalesCalendarDetailSummary', () => {
  it('shows the basic facts on the left like the delivery plan sample', () => {
    render(<SalesCalendarDetailSummary selected={ev()} />);
    const info = screen.getByTestId('detail-summary-info');
    expect(within(info).getByText('출하처')).toBeInTheDocument();
    expect(within(info).getByText('에프투소프트')).toBeInTheDocument();
    expect(within(info).getByText('수주번호')).toBeInTheDocument();
    expect(within(info).getByText('SO-20261216-0001')).toBeInTheDocument();
    expect(within(info).getByText('출하계획일')).toBeInTheDocument();
    expect(within(info).getByText('2026-12-23')).toBeInTheDocument();
    expect(within(info).getByText('테스트 (00001)')).toBeInTheDocument();
  });

  it('labels the date as the due date for a planless order line', () => {
    render(<SalesCalendarDetailSummary selected={ev({ kind: 'ORDER_DUE' })} />);
    expect(within(screen.getByTestId('detail-summary-info')).getByText('납기일')).toBeInTheDocument();
  });

  it('shows total, shipped and remaining quantity tiles with the unit', () => {
    render(<SalesCalendarDetailSummary selected={ev({ qty: '1000', shippedQty: '250', remainingQty: '750' })} />);
    expect(within(screen.getByTestId('qty-total')).getByText('1,000')).toBeInTheDocument();
    expect(within(screen.getByTestId('qty-total')).getByText('G')).toBeInTheDocument();
    expect(within(screen.getByTestId('qty-shipped')).getByText('250')).toBeInTheDocument();
    expect(within(screen.getByTestId('qty-remaining')).getByText('750')).toBeInTheDocument();
  });

  it('shows the waiting percentage pill on the remaining tile', () => {
    const { rerender } = render(<SalesCalendarDetailSummary selected={ev()} />);
    expect(within(screen.getByTestId('qty-remaining')).getByText('출하대기 100%')).toBeInTheDocument();
    rerender(<SalesCalendarDetailSummary selected={ev({ qty: '4', shippedQty: '1', remainingQty: '3' })} />);
    expect(within(screen.getByTestId('qty-remaining')).getByText('출하대기 75%')).toBeInTheDocument();
    rerender(<SalesCalendarDetailSummary selected={ev({ qty: '4', shippedQty: '4', remainingQty: '0' })} />);
    expect(within(screen.getByTestId('qty-remaining')).getByText('출하완료')).toBeInTheDocument();
  });

  it('does not divide by zero when the total quantity is zero', () => {
    render(<SalesCalendarDetailSummary selected={ev({ qty: '0', shippedQty: '0', remainingQty: '0' })} />);
    expect(within(screen.getByTestId('qty-remaining')).getByText('출하완료')).toBeInTheDocument();
  });

  it('shows the remark in a warning box only when there is one', () => {
    const { rerender } = render(<SalesCalendarDetailSummary selected={ev({ remark: '실제 출하 금지' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('실제 출하 금지');
    rerender(<SalesCalendarDetailSummary selected={ev({ remark: null })} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('copies the order number', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<SalesCalendarDetailSummary selected={ev()} />);
    fireEvent.click(screen.getByRole('button', { name: '수주번호 복사' }));
    expect(writeText).toHaveBeenCalledWith('SO-20261216-0001');
  });
});

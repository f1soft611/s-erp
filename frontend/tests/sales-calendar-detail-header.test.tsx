import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SalesCalendarDetailHeader } from '../src/pages/sales/calendar/components/SalesCalendarDetailHeader';
import type { SalesCalendarAuthor, SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

const ev = (o: Partial<SalesCalendarEvent> = {}) => ({
  kind: 'PLAN', shipmentStatus: 'PLANNED', late: false, orderLate: false, hasPlan: true, ...o,
}) as SalesCalendarEvent;
const author: SalesCalendarAuthor = { createdBy: 'admin', createdByName: '관리자', createdByProfileImage: null, createdAt: '2026-12-15 13:06' };

describe('SalesCalendarDetailHeader', () => {
  it('shows the author name and registration time like the order detail', () => {
    render(<SalesCalendarDetailHeader selected={ev()} author={author} />);
    expect(screen.getByText('관리자')).toBeInTheDocument();
    expect(screen.getByText('작성자 · 등록 2026-12-15 13:06')).toBeInTheDocument();
  });

  it('falls back to the login code and a dash when the author is unknown', () => {
    render(<SalesCalendarDetailHeader selected={ev()} author={{ createdBy: 'admin' }} />);
    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText('작성자 · 등록 -')).toBeInTheDocument();
    render(<SalesCalendarDetailHeader selected={ev()} author={null} />);
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('puts the shipment and late badges in the right-hand status area', () => {
    render(<SalesCalendarDetailHeader selected={ev({ shipmentStatus: 'PARTIAL', late: true })} author={author} />);
    const status = screen.getByTestId('detail-status-badges');
    expect(within(status).getByText('부분출하')).toBeInTheDocument();
    expect(within(status).getByText('지연')).toBeInTheDocument();
  });

  it('labels a plan whose order line is overdue even when the plan itself is not late', () => {
    render(<SalesCalendarDetailHeader selected={ev({ orderLate: true })} author={author} />);
    expect(within(screen.getByTestId('detail-status-badges')).getByText('납기 지연')).toBeInTheDocument();
  });

  it('shows the planless badge for an order line without a plan and renders the actions slot', () => {
    render(<SalesCalendarDetailHeader selected={ev({ kind: 'ORDER_DUE', hasPlan: false })} author={author} actions={<button>더보기</button>} />);
    expect(within(screen.getByTestId('detail-status-badges')).getByText('계획 미등록')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '더보기' })).toBeInTheDocument();
  });
});

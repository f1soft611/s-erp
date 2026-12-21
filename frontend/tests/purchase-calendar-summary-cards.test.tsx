import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarSummaryCards } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarSummaryCards';

describe('PurchaseCalendarSummaryCards', () => {
  it('5개 카드(총발주/입고완료/검사대기/지연발주/마감대기)를 보여준다', () => {
    render(<PurchaseCalendarSummaryCards summary={{ totalOrders: 10, receivedCount: 4, inspectWaitingCount: 2, lateCount: 1, closingWaitingCount: 3 }} />);
    expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('10');
    expect(screen.getByTestId('purchase-calendar-card-received')).toHaveTextContent('4');
    expect(screen.getByTestId('purchase-calendar-card-inspect-waiting')).toHaveTextContent('2');
    expect(screen.getByTestId('purchase-calendar-card-late')).toHaveTextContent('1');
    expect(screen.getByTestId('purchase-calendar-card-closing-waiting')).toHaveTextContent('3');
  });
});

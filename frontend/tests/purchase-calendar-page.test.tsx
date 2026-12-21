import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/components/PageSearchArea', () => ({
  PageSearchArea: (props: { searchField?: React.ReactNode; onDefaultSearch?: () => void }) => (
    <div>
      {props.searchField}
      <button onClick={() => props.onDefaultSearch?.()}>빠른 검색</button>
    </div>
  ),
}));

import { PurchaseCalendarPage } from '../src/pages/materials/purchase-calendar/PurchaseCalendarPage';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

const baseProps = {
  selectedModule: { id: 'materials', tree: [] } as never,
  currentMenuName: '구매 종합캘린더',
  content: { description: '설명' } as never,
  breadcrumbItems: ['구매자재관리', '구매 종합캘린더'],
};

describe('PurchaseCalendarPage', () => {
  it('요약카드와 탭 3개(달력/구매처별/품목별)를 보여준다', async () => {
    vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({
      events: [], summary: { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 },
    });

    render(<PurchaseCalendarPage {...baseProps} />);

    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '달력' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '구매처별 타임라인' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '품목별 타임라인' })).toBeInTheDocument();
  });
});

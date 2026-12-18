import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalesCalendarPage } from '../src/pages/sales/calendar/SalesCalendarPage';
import { fetchSalesCalendarEvents } from '../src/pages/sales/calendar/services/salesCalendar.service';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';

vi.mock('../src/pages/sales/calendar/services/salesCalendar.service', async (original) => ({
  ...await original<object>(), fetchSalesCalendarEvents: vi.fn(),
  fetchPlanDetail: vi.fn(), fetchOrderLineDetail: vi.fn(),
}));

// 검색 영역은 조회 버튼이 없는 최소 형태로 대체한다(실제 PageSearchArea도 메인 바에 조회 버튼이 없다).
vi.mock('../src/shared/components/PageSearchArea', () => ({
  PageSearchArea: (props: { searchField?: React.ReactNode }) => <div>{props.searchField}</div>,
}));

const get = vi.mocked(fetchSalesCalendarEvents);

describe('SalesCalendarPage refresh button', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({
      events: [],
      summary: { totalPlans: 0, scheduledPlans: 0, completedPlans: 0, latePlans: 0, lateOrderLines: 0 },
    });
  });

  it('re-queries with the last conditions when the refresh button is clicked', async () => {
    render(<MemoryRouter><SalesCalendarPage
      selectedModule={{ id: 'sales', tree: [] } as unknown as ModuleItem}
      currentMenuName="영업 종합캘린더"
      content={{ title: '영업 종합캘린더', description: '설명', cards: [], items: [] }}
      breadcrumbItems={['영업관리', '영업 종합캘린더']} /></MemoryRouter>);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('sales-calendar-card-total')).toBeInTheDocument());

    const button = await screen.findByRole('button', { name: /다시 조회|새로고침|^조회$/ });
    fireEvent.click(button);

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(get.mock.calls[1][0]).toMatchObject({ includePlan: true, includeOrderDue: true });
  });
});

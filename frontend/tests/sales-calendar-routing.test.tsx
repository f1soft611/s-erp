import { render, screen } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';
import { pageContentMap } from '../src/pages/dashboard/services/dashboardData';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';

vi.mock('../src/pages/sales/calendar/services/salesCalendar.service', async (original) => ({
  ...await original<object>(),
  fetchSalesCalendarEvents: vi.fn().mockResolvedValue({
    events: [], summary: { totalPlans: 0, scheduledPlans: 0, completedPlans: 0, latePlans: 0, lateOrderLines: 0 },
  }),
}));

beforeAll(() => preloadDashboardPages(), 60_000);

const salesModule = { id: 'sales', name: '영업관리', tree: [] } as unknown as ModuleItem;
const permissions = { read: true, create: false, update: false, delete: false, excel: false };

function renderKey(pageKey: string, name: string) {
  const page = <DashboardContent selectedModule={salesModule} currentMenuName={name} currentPageKey={pageKey}
    breadcrumbItems={['영업관리', name]} content={pageContentMap[pageKey] ?? { title: name, description: '', cards: [], items: [] }}
    selectedMenuPermissions={permissions} />;
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: page }])} />);
}

it('provides the sales calendar page metadata', () => {
  expect(pageContentMap.calendar).toMatchObject({ title: '영업 종합캘린더' });
  expect(pageContentMap.calendar.description).toContain('출하');
});

it('routes the calendar page key of the sales module to the sales calendar page', async () => {
  renderKey('calendar', '영업 종합캘린더');
  expect(await screen.findByRole('tab', { name: '업체별 타임라인' })).toBeInTheDocument();
});

it('keeps the delivery plan status menu on its own page', async () => {
  renderKey('delivery-plan-status', '출하계획현황');
  expect(await screen.findByText('계획일 기준으로 출하계획과 출하 잔량을 조회하고 수정합니다.', {}, { timeout: 5000 })).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: '업체별 타임라인' })).toBeNull();
});

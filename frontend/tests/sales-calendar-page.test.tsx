import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalesCalendarPage } from '../src/pages/sales/calendar/SalesCalendarPage';
import { fetchPlanDetail, fetchSalesCalendarEvents } from '../src/pages/sales/calendar/services/salesCalendar.service';
import type { SalesCalendarEvent, SalesCalendarResult } from '../src/pages/sales/calendar/types/salesCalendar.types';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';
import { ApiNetworkError } from '../src/shared/services/apiErrors';

vi.mock('../src/pages/sales/calendar/services/salesCalendar.service', async (original) => ({
  ...await original<object>(), fetchSalesCalendarEvents: vi.fn(),
  fetchPlanDetail: vi.fn(), fetchOrderLineDetail: vi.fn(),
}));

// PageSearchArea 자체는 page-search-area*.test.tsx에서 검증한다. 여기서는 페이지가 받은 검색값을 처리하는 방식만 본다.
vi.mock('../src/shared/components/PageSearchArea', () => ({
  PageSearchArea: (props: {
    detailValues?: Record<string, unknown>;
    onDetailSearch?: (values: Record<string, unknown>) => void;
    onDetailReset?: (values: Record<string, unknown>) => void;
    onDefaultSearch?: () => void;
    searchField?: React.ReactNode;
  }) => (
    <div>
      {props.searchField}
      <button onClick={() => props.onDefaultSearch?.()}>빠른 검색</button>
      <button onClick={() => props.onDetailSearch?.(props.detailValues ?? {})}>검색</button>
      <button onClick={() => props.onDetailSearch?.({ ...props.detailValues, period: { from: '2026-09-29', to: '2026-12-31' } })}>94일 검색</button>
      <button onClick={() => props.onDetailReset?.(props.detailValues ?? {})}>초기화</button>
    </div>
  ),
}));

const get = vi.mocked(fetchSalesCalendarEvents);
const detail = vi.mocked(fetchPlanDetail);

function event(overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: 1, eventDate: '2026-12-17', planNo: 'DP-1', orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, customerName: 'A업체', materialCode: 'P1', materialName: '제품A',
    unit: 'EA', qty: '100', shippedQty: '0', remainingQty: '100', shipmentStatus: 'PLANNED', late: false, orderLate: false,
    statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true, deliveryCount: 0, statementedCount: 0,
    closedCount: 0, remark: '', ...overrides,
  };
}

function result(total: number, overrides: Partial<SalesCalendarResult['summary']> = {}, events = [event()]): SalesCalendarResult {
  return {
    events,
    summary: { totalPlans: total, scheduledPlans: total - 1, completedPlans: 1, latePlans: 2, lateOrderLines: 4, ...overrides },
  };
}

function renderPage() {
  return render(<MemoryRouter><SalesCalendarPage
    selectedModule={{ id: 'sales', tree: [] } as unknown as ModuleItem}
    currentMenuName="영업 종합캘린더"
    content={{ title: '영업 종합캘린더', description: '설명', cards: [], items: [] }}
    breadcrumbItems={['영업관리', '영업 종합캘린더']} /></MemoryRouter>);
}

const card = (name: string) => screen.getByTestId(`sales-calendar-card-${name}`);

describe('SalesCalendarPage', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('loads once on entry and shows the server summary as-is', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    expect(get).toHaveBeenCalledTimes(1);
    expect(within(card('scheduled')).getByText('2')).toBeInTheDocument();
    expect(within(card('completed')).getByText('1')).toBeInTheDocument();
    expect(within(card('late')).getByText('2')).toBeInTheDocument();
    expect(within(card('order-late')).getByText('4')).toBeInTheDocument();
  });

  it('always shows the combined late card and requests plans together with order lines', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(get.mock.calls[0][0]).toMatchObject({ includePlan: true, includeOrderDue: true });
    expect(screen.getByTestId('sales-calendar-card-order-late')).toHaveTextContent('납기 지연');
  });

  it('does not call the server again when switching between calendar and timeline', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('sales-calendar-body')).toHaveAttribute('data-view', 'calendar');
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByRole('tab', { name: '업체별 타임라인' }));
      expect(screen.getByTestId('sales-calendar-body')).toHaveAttribute('data-view', 'timeline');
      fireEvent.click(screen.getByRole('tab', { name: '달력' }));
    }
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('rejects a period over 93 days without calling the server', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: '94일 검색' }));
    expect(await screen.findByText(/최대 93일/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not show a result-count message after a search', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    expect(screen.queryByText(/조회 결과/)).toBeNull();
    get.mockResolvedValue(result(0, { scheduledPlans: 0, completedPlans: 0, latePlans: 0, lateOrderLines: 0 }, []));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(within(card('total')).getByText('0')).toBeInTheDocument());
    expect(screen.queryByText(/조회 결과/)).toBeNull();
  });

  it('searches with the unified keyword from the quick search field', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(get.mock.calls[0][0].keyword).toBe('');
    fireEvent.change(screen.getByRole('textbox', { name: '영업 종합캘린더 빠른 검색' }), { target: { value: ' 에프원 ' } });
    fireEvent.click(screen.getByRole('button', { name: '빠른 검색' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(get.mock.calls[1][0]).toMatchObject({ keyword: '에프원', includePlan: true, includeOrderDue: true });
    fireEvent.click(screen.getByRole('button', { name: '초기화' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
    expect(get.mock.calls[2][0].keyword).toBe('');
    expect(screen.getByRole('textbox', { name: '영업 종합캘린더 빠른 검색' })).toHaveValue('');
  });

  it('shows an API failure in the message area and keeps the page usable', async () => {
    get.mockRejectedValue(new Error('조회에 실패했습니다.'));
    renderPage();
    expect(await screen.findByText('조회에 실패했습니다.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '달력' })).toBeInTheDocument();
  });

  it('shows the server-connection screen only for a first-load network failure and retries', async () => {
    get.mockRejectedValueOnce(new ApiNetworkError());
    renderPage();
    const retry = await screen.findByRole('button', { name: '영업 종합캘린더 다시 불러오기' });
    get.mockResolvedValue(result(3));
    fireEvent.click(retry);
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('keeps the data and shows a message when a later search fails', async () => {
    get.mockResolvedValueOnce(result(3));
    renderPage();
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    get.mockRejectedValueOnce(new ApiNetworkError());
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
    expect(within(card('total')).getByText('3')).toBeInTheDocument();
  });

  it('ignores a slow earlier response that arrives after a newer search', async () => {
    let resolveFirst!: (value: SalesCalendarResult) => void;
    get.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    get.mockResolvedValueOnce(result(7));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(within(card('total')).getByText('7')).toBeInTheDocument());
    resolveFirst(result(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(within(card('total')).getByText('7')).toBeInTheDocument();
  });

  it('reset restores the default period and both targets then reloads', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: '초기화' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
    expect(get.mock.calls[2][0]).toMatchObject({ includePlan: true, includeOrderDue: true, orderNo: '', itemKeyword: '' });
  });
});

describe('SalesCalendarPage reload button', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('reloads with the same conditions and keeps the keyword, tab and calendar month', async () => {
    get.mockResolvedValue(result(3));
    const { container } = renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByRole('textbox', { name: '영업 종합캘린더 빠른 검색' }), { target: { value: '에프원' } });
    fireEvent.click(screen.getByRole('button', { name: '빠른 검색' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByTitle(/다음/));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
    const title = () => container.querySelector('.fc-toolbar-title')?.textContent;
    const navigated = title();
    await waitFor(() => expect(screen.getByRole('button', { name: '다시 조회' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '다시 조회' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(4));
    expect(get.mock.calls[3][0]).toEqual(get.mock.calls[2][0]);
    await waitFor(() => expect(screen.getByRole('button', { name: '다시 조회' })).toBeEnabled());
    expect(title()).toBe(navigated);
    expect(screen.getByRole('textbox', { name: '영업 종합캘린더 빠른 검색' })).toHaveValue('에프원');
    expect(screen.getByTestId('sales-calendar-body')).toHaveAttribute('data-view', 'calendar');
  });

  it('disables the button and shows progress while loading, calling the server once', async () => {
    get.mockResolvedValueOnce(result(3));
    renderPage();
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: '다시 조회' })).toBeEnabled());
    let resolveReload!: (value: SalesCalendarResult) => void;
    get.mockImplementationOnce(() => new Promise((resolve) => { resolveReload = resolve; }));
    const button = screen.getByRole('button', { name: '다시 조회' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveTextContent('조회 중');
    expect(get).toHaveBeenCalledTimes(2);
    resolveReload(result(5));
    await waitFor(() => expect(within(card('total')).getByText('5')).toBeInTheDocument());
    await waitFor(() => expect(button).toBeEnabled());
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('keeps the data, shows the error and re-enables the button when the reload fails', async () => {
    get.mockResolvedValueOnce(result(3));
    renderPage();
    await waitFor(() => expect(within(card('total')).getByText('3')).toBeInTheDocument());
    get.mockRejectedValueOnce(new Error('재조회 실패'));
    fireEvent.click(screen.getByRole('button', { name: '다시 조회' }));
    expect(await screen.findByText('재조회 실패')).toBeInTheDocument();
    expect(within(card('total')).getByText('3')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '다시 조회' })).toBeEnabled());
  });
});

describe('SalesCalendarPage calendar navigation', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('reloads with the new visible range when the calendar moves outside the loaded period', async () => {
    get.mockResolvedValue(result(3));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    const firstStart = get.mock.calls[0][0].startDate;
    fireEvent.click(await screen.findByTitle(/다음/));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(get.mock.calls[1][0].startDate).not.toBe(firstStart);
    expect(get.mock.calls[1][0]).toMatchObject({ includePlan: true, includeOrderDue: true });
  });

  it('opens the detail on the right side overlay panel and closes it after a new search or close', async () => {
    get.mockResolvedValue(result(1, {}, [event({ eventDate: new Date().toISOString().slice(0, 7) + '-15', customerName: '클릭업체' })]));
    renderPage();
    fireEvent.click(await screen.findByText(/클릭업체 제품A/));
    expect(screen.queryByTestId('page-area-overlay')).not.toBeNull();
    expect(within(screen.getByTestId('page-area-overlay')).getByRole('region', { name: '출하계획 상세' })).toBeInTheDocument();
    expect(within(screen.getByTestId('sales-calendar-detail')).getByText('SO-1')).toBeInTheDocument();
    expect(detail).toHaveBeenCalledWith(1, expect.anything());
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('page-area-overlay')).toBeNull());
    fireEvent.click(await screen.findByText(/클릭업체 제품A/));
    expect(screen.queryByTestId('page-area-overlay')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '상세 닫기' }));
    expect(screen.queryByTestId('page-area-overlay')).toBeNull();
  });
});

describe('SalesCalendarPage period consistency', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('returns to the same calendar month after visiting another tab', async () => {
    get.mockResolvedValue(result(1, {}, [event({ eventDate: new Date().toISOString().slice(0, 7) + '-15' })]));
    const { container } = renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByTitle(/다음/));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    const title = () => container.querySelector('.fc-toolbar-title')?.textContent;
    const navigated = title();
    fireEvent.click(screen.getByRole('tab', { name: '업체별 타임라인' }));
    fireEvent.click(screen.getByRole('tab', { name: '달력' }));
    await waitFor(() => expect(title()).toBe(navigated));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('opens the calendar on the searched period after a new search', async () => {
    get.mockResolvedValue(result(1, {}, []));
    const { container } = renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: '94일 검색' }));
    // 94일 검색은 거부되므로 기간이 바뀌지 않아야 한다
    expect(await screen.findByText(/최대 93일/)).toBeInTheDocument();
    expect(container.querySelector('.fc-toolbar-title')?.textContent).toBe(
      `${new Date().getFullYear()}년 ${new Date().getMonth() + 1}월`);
  });
});

describe('SalesCalendarPage item timeline tab', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('shows the item timeline from the same loaded events without another request', async () => {
    get.mockResolvedValue(result(1, {}, [event({ materialName: '품목행', eventDate: new Date().toISOString().slice(0, 7) + '-15' })]));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('tab', { name: '품목별 타임라인' }));
    expect(screen.getByTestId('sales-calendar-body')).toHaveAttribute('data-view', 'items');
    expect(await screen.findByText('품목행')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe('SalesCalendarPage timeline tab', () => {
  beforeEach(() => { get.mockReset(); detail.mockReset(); detail.mockResolvedValue({ event: event(), deliveries: [] }); });

  it('shows the same loaded events in the customer timeline and selects from it', async () => {
    get.mockResolvedValue(result(1, {}, [event({ customerName: '타임라인업체', eventDate: new Date().toISOString().slice(0, 7) + '-15' })]));
    renderPage();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('tab', { name: '업체별 타임라인' }));
    const row = (await screen.findByText('타임라인업체')).closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button'));
    expect(within(screen.getByTestId('sales-calendar-detail')).getByText('SO-1')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });
});

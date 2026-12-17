import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalesCalendarPage } from '../src/pages/sales/calendar/SalesCalendarPage';
import { fetchItemStock, fetchOrderLineDetail, fetchPlanDetail, fetchSalesCalendarEvents } from '../src/pages/sales/calendar/services/salesCalendar.service';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';

vi.mock('../src/pages/sales/calendar/services/salesCalendar.service', async (original) => ({
  ...await original<object>(), fetchSalesCalendarEvents: vi.fn(), fetchPlanDetail: vi.fn(), fetchOrderLineDetail: vi.fn(),
  fetchItemStock: vi.fn(),
}));
vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({
  ChangeHistoryPanel: ({ docType, docId }: { docType: string; docId: number }) => (
    <div data-testid="change-history" data-doc-type={docType} data-doc-id={docId} />
  ),
}));
const hold = vi.hoisted(() => ({ comments: false }));
vi.mock('../src/shared/components/feed/OwnerCommentsSection', () => ({
  OwnerCommentsSection: ({ ownerType, ownerId, onSettled }: { ownerType: string; ownerId: number; onSettled?: (id: number) => void }) => {
    useEffect(() => { if (!hold.comments) onSettled?.(ownerId); }, [ownerId]);
    return <div data-testid="owner-comments" data-owner-type={ownerType} data-owner-id={ownerId} />;
  },
}));

const get = vi.mocked(fetchSalesCalendarEvents);
const detail = vi.mocked(fetchPlanDetail);
const lineDetail = vi.mocked(fetchOrderLineDetail);
const stockApi = vi.mocked(fetchItemStock);
const emptyStock = { materialId: 3, onhandQty: '0', warehouses: [], recentReceipts: [], recentDeliveries: [], incoming: [] };
const THIS_MONTH_15 = `${new Date().toISOString().slice(0, 7)}-15`;

function event(overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: 1, salesDeliveryPlanId: 9, eventDate: THIS_MONTH_15, planNo: 'DP-1', orderNo: 'SO-1', salesOrderId: 7,
    salesOrderDetailId: 10, customerId: 5, customerName: '클릭업체', materialCode: 'P1', materialName: '제품A',
    unit: 'EA', qty: '100', shippedQty: '0', remainingQty: '100', shipmentStatus: 'PLANNED', late: false, orderLate: false,
    statementStatus: 'NONE', closingStatus: 'NONE', hasPlan: true, deliveryCount: 0, statementedCount: 0,
    closedCount: 0, remark: '', ...overrides,
  } as SalesCalendarEvent;
}

const menu = (path: string, read: boolean) => ({ id: path, name: path, path, permissions: { read, create: false, update: false, delete: false } });
function renderPage(orderRead: boolean, planRead: boolean) {
  const tree = [menu('/sales/order/status', orderRead), menu('/sales/delivery-plan/delivery-plan-status', planRead)];
  return render(<MemoryRouter><SalesCalendarPage
    selectedModule={{ id: 'sales', tree } as unknown as ModuleItem}
    currentMenuName="영업 종합캘린더"
    content={{ title: '영업 종합캘린더', description: '설명', cards: [], items: [] }}
    breadcrumbItems={['영업관리', '영업 종합캘린더']} /></MemoryRouter>);
}
const summary = { totalPlans: 1, scheduledPlans: 1, completedPlans: 0, latePlans: 0, lateOrderLines: 0 };
const open = async () => fireEvent.click(await screen.findByText(/클릭업체 제품A/));

describe('SalesCalendarPage detail comments and history', () => {
  beforeEach(() => {
    get.mockReset(); detail.mockReset(); lineDetail.mockReset(); stockApi.mockReset(); hold.comments = false;
    stockApi.mockResolvedValue(emptyStock as never);
    detail.mockResolvedValue({ event: event(), deliveries: [] });
    lineDetail.mockResolvedValue({ event: event({ kind: "ORDER_DUE", planNo: null, hasPlan: false, salesDeliveryPlanId: null }), plans: [] });
  });

  it('shows the delivery plan comments and history for a plan event with read permission', async () => {
    get.mockResolvedValue({ events: [event()], summary });
    renderPage(false, true);
    await open();
    const comments = await screen.findByTestId('owner-comments');
    expect(comments).toHaveAttribute('data-owner-type', 'SALES_DELIVERY_PLAN');
    expect(comments).toHaveAttribute('data-owner-id', '9');
    fireEvent.click(screen.getByRole('button', { name: '상세 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));
    const history = await screen.findByTestId('change-history');
    expect(history).toHaveAttribute('data-doc-type', 'SALES_DELIVERY_PLAN');
    expect(history).toHaveAttribute('data-doc-id', '9');
  });

  it('shows the sales order comments and history for a planless order line', async () => {
    const line = event({ kind: 'ORDER_DUE', planNo: null, hasPlan: false, salesDeliveryPlanId: null });
    get.mockResolvedValue({ events: [line], summary });
    renderPage(true, false);
    await open();
    const comments = await screen.findByTestId('owner-comments');
    expect(comments).toHaveAttribute('data-owner-type', 'SALES_ORDER');
    expect(comments).toHaveAttribute('data-owner-id', '7');
    fireEvent.click(screen.getByRole('button', { name: '상세 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));
    expect(await screen.findByTestId('change-history')).toHaveAttribute('data-doc-type', 'SALES_ORDER');
  });

  it('hides comments and the history menu when the source menu is not readable', async () => {
    get.mockResolvedValue({ events: [event()], summary });
    renderPage(true, false);
    await open();
    await waitFor(() => expect(within(screen.getByTestId('page-area-overlay')).getByRole('region', { name: '출하계획 상세' })).toBeInTheDocument());
    expect(screen.queryByTestId('owner-comments')).toBeNull();
    expect(screen.queryByRole('button', { name: '상세 더보기' })).toBeNull();
    expect(screen.queryByText(/권한/)).toBeNull();
  });


  it('shows the document author header and moves the status badges to the top right', async () => {
    detail.mockResolvedValue({ event: event(), deliveries: [], author: { createdBy: 'admin', createdByName: '관리자', createdByProfileImage: null, createdAt: '2026-12-15 13:06' } });
    get.mockResolvedValue({ events: [event({ late: true })], summary });
    renderPage(false, true);
    await open();
    expect(await screen.findByText('관리자')).toBeInTheDocument();
    expect(screen.getByText('작성자 · 등록 2026-12-15 13:06')).toBeInTheDocument();
    const badges = screen.getByTestId('detail-status-badges');
    expect(within(badges).getByText('지연')).toBeInTheDocument();
    expect(within(screen.getByTestId('sales-calendar-detail')).queryByText('지연')).toBeNull();
  });

  describe('single loading spinner like the order detail', () => {
    const spinners = () => screen.queryAllByRole('progressbar');

    it('shows exactly one spinner until the detail query settles, then none', async () => {
      let resolve!: (value: { event: SalesCalendarEvent; deliveries: never[] }) => void;
      detail.mockReturnValue(new Promise((r) => { resolve = r; }));
      get.mockResolvedValue({ events: [event()], summary });
      renderPage(false, true);
      await open();
      await waitFor(() => expect(spinners()).toHaveLength(1));
      expect(screen.queryByText('재고 상태를 불러오는 중입니다.')).toBeNull();
      resolve({ event: event(), deliveries: [] });
      await waitFor(() => expect(spinners()).toHaveLength(0));
    });

    it('keeps the single spinner while the stock query is pending', async () => {
      let resolve!: (value: typeof emptyStock) => void;
      stockApi.mockReturnValue(new Promise((r) => { resolve = r; }) as never);
      get.mockResolvedValue({ events: [event({ materialId: 3 })], summary });
      renderPage(false, true);
      await open();
      await screen.findByTestId('owner-comments');
      await waitFor(() => expect(detail).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(spinners()).toHaveLength(1);
      resolve(emptyStock);
      await waitFor(() => expect(spinners()).toHaveLength(0));
    });

    it('keeps the spinner until the comments settle', async () => {
      hold.comments = true;
      get.mockResolvedValue({ events: [event()], summary });
      renderPage(false, true);
      await open();
      await screen.findByTestId('owner-comments');
      await new Promise((r) => setTimeout(r, 50));
      expect(spinners()).toHaveLength(1);
    });

    it('does not wait for comments the user cannot read', async () => {
      get.mockResolvedValue({ events: [event()], summary });
      renderPage(true, false);
      await open();
      await waitFor(() => expect(screen.getByTestId('sales-calendar-detail')).toBeInTheDocument());
      await waitFor(() => expect(spinners()).toHaveLength(0));
    });
  });
});

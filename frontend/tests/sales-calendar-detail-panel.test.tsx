import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalesCalendarDetailPanel } from '../src/pages/sales/calendar/components/SalesCalendarDetailPanel';
import { fetchItemStock, fetchOrderLineDetail, fetchPlanDetail } from '../src/pages/sales/calendar/services/salesCalendar.service';
import type { SalesCalendarEvent } from '../src/pages/sales/calendar/types/salesCalendar.types';

vi.mock('../src/pages/sales/calendar/services/salesCalendar.service', () => ({
  fetchPlanDetail: vi.fn(), fetchOrderLineDetail: vi.fn(), fetchItemStock: vi.fn(),
}));

const plan = vi.mocked(fetchPlanDetail);
const line = vi.mocked(fetchOrderLineDetail);
const stockApi = vi.mocked(fetchItemStock);
const emptyStock = { materialId: 10, onhandQty: '0', warehouses: [], recentReceipts: [], recentDeliveries: [], incoming: [] };

function ev(overrides: Partial<SalesCalendarEvent> = {}): SalesCalendarEvent {
  return {
    kind: 'PLAN', eventId: 11, eventDate: '2026-12-17', planNo: 'DP-11', orderNo: 'SO-1', salesOrderId: 1,
    salesOrderDetailId: 10, customerId: 5, materialId: 77, onhandQty: '0', customerName: 'A업체', materialCode: 'P1', materialName: '제품A',
    unit: 'EA', qty: '100', shippedQty: '60', remainingQty: '40', shipmentStatus: 'PARTIAL', late: true,
    statementStatus: 'PARTIAL', closingStatus: 'NONE', hasPlan: true, deliveryCount: 2, statementedCount: 1,
    closedCount: 0, remark: '메모', ...overrides,
  };
}

const delivery = (id: number, overrides = {}) => ({
  salesDeliveryDetailId: id, deliveryNo: `DL-${id}`, deliveryDt: '2026-12-16', deliveryQty: '30',
  statementNo: null as string | null, closed: false, ...overrides,
});

describe('SalesCalendarDetailPanel', () => {
  beforeEach(() => { plan.mockReset(); line.mockReset(); stockApi.mockReset(); stockApi.mockResolvedValue(emptyStock); });

  it('shows the plan summary immediately and the linked deliveries once loaded', async () => {
    plan.mockResolvedValue({ event: ev(), deliveries: [delivery(1, { statementNo: 'ST-1' }), delivery(2)] });
    render(<SalesCalendarDetailPanel selected={ev()} />);
    expect(screen.getByText('DP-11')).toBeInTheDocument();
    expect(screen.getByText(/A업체/)).toBeInTheDocument();
    expect(screen.getByText('지연')).toBeInTheDocument();
    const list = await screen.findByRole('table', { name: '연결된 출하등록' });
    expect(within(list).getByText('DL-1')).toBeInTheDocument();
    expect(within(list).getByText('ST-1')).toBeInTheDocument();
    expect(within(list).getByText('DL-2')).toBeInTheDocument();
    expect(plan).toHaveBeenCalledWith(11, expect.anything());
  });

  it('draws the five-stage progress from the aggregate statuses', async () => {
    plan.mockResolvedValue({ event: ev(), deliveries: [] });
    render(<SalesCalendarDetailPanel selected={ev()} />);
    const steps = within(screen.getByRole('list', { name: '진행 단계' })).getAllByRole('listitem');
    expect(steps.map((step) => step.getAttribute('data-state'))).toEqual(['done', 'done', 'partial', 'partial', 'none']);
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining('수주'), expect.stringContaining('출하계획'), expect.stringContaining('출하등록'),
      expect.stringContaining('거래명세서'), expect.stringContaining('매출마감'),
    ]);
    await waitFor(() => expect(plan).toHaveBeenCalled());
  });

  it('marks the in-progress stage as the current position with a status word per stage and counts finished steps', async () => {
    plan.mockResolvedValue({ event: ev(), deliveries: [] });
    render(<SalesCalendarDetailPanel selected={ev()} />);
    const steps = within(screen.getByRole('list', { name: '진행 단계' })).getAllByRole('listitem');
    expect(steps.map((step) => step.getAttribute('aria-current'))).toEqual([null, null, null, 'step', null]);
    expect(screen.getByTestId('stage-count')).toHaveTextContent('STEP 2 / 5');
    expect(steps.map((step) => within(step).getByTestId('stage-status').textContent)).toEqual(['완료', '완료', '진행 중', '진행 중', '대기']);
    expect(screen.getAllByTestId('stage-arrow')).toHaveLength(4);
    await waitFor(() => expect(plan).toHaveBeenCalled());
  });

  it('shows the last stage as current and finished when everything is closed', async () => {
    const closed = ev({ shipmentStatus: 'DONE', statementStatus: 'ALL', closingStatus: 'ALL', late: false });
    plan.mockResolvedValue({ event: closed, deliveries: [] });
    render(<SalesCalendarDetailPanel selected={closed} />);
    const steps = within(screen.getByRole('list', { name: '진행 단계' })).getAllByRole('listitem');
    expect(steps.map((step) => step.getAttribute('aria-current'))).toEqual([null, null, null, null, 'step']);
    expect(within(steps[4]).getByTestId('stage-status')).toHaveTextContent('완료');
    expect(screen.getByTestId('stage-count')).toHaveTextContent('STEP 5 / 5');
    await waitFor(() => expect(plan).toHaveBeenCalled());
  });

  it('shows the next step as in progress and later steps waiting for a planless order line', async () => {
    const planless = ev({ kind: 'ORDER_DUE', hasPlan: false, shipmentStatus: 'PLANNED', statementStatus: null, closingStatus: null, shippedQty: '0' });
    line.mockResolvedValue({ event: planless, plans: [] });
    render(<SalesCalendarDetailPanel selected={planless} />);
    const steps = within(screen.getByRole('list', { name: '진행 단계' })).getAllByRole('listitem');
    expect(steps.map((step) => within(step).getByTestId('stage-status').textContent)).toEqual(['완료', '진행 중', '대기', '대기', '대기']);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
  });

  it('labels a plan chip whose order line is overdue even when the plan itself is not late', async () => {
    const overdue = ev({ late: false, orderLate: true });
    plan.mockResolvedValue({ event: overdue, deliveries: [] });
    render(<SalesCalendarDetailPanel selected={overdue} />);
    expect(screen.getByText('납기 지연')).toBeInTheDocument();
    await waitFor(() => expect(plan).toHaveBeenCalled());
  });

  it('does not print "null" when the unit is missing', async () => {
    const noUnit = ev({ unit: null as unknown as string });
    plan.mockResolvedValue({ event: noUnit, deliveries: [] });
    render(<SalesCalendarDetailPanel selected={noUnit} />);
    expect(screen.queryByText(/null/)).toBeNull();
    await waitFor(() => expect(plan).toHaveBeenCalled());
  });

  it('says when a plan has no shipment yet', async () => {
    plan.mockResolvedValue({ event: ev({ shippedQty: '0', deliveryCount: 0 }), deliveries: [] });
    render(<SalesCalendarDetailPanel selected={ev({ shippedQty: '0', deliveryCount: 0, shipmentStatus: 'PLANNED', late: false })} />);
    expect(await screen.findByText('연결된 출하등록이 없습니다.')).toBeInTheDocument();
  });

  it('loads an order-due line with its plans and shows the no-plan notice with the stage list', async () => {
    const due = ev({ kind: 'ORDER_DUE', eventId: 900, planNo: '', hasPlan: false });
    line.mockResolvedValue({ event: due, plans: [] });
    render(<SalesCalendarDetailPanel selected={due} />);
    expect(await screen.findByText('출하계획 미등록')).toBeInTheDocument();
    expect(line).toHaveBeenCalledWith(900, expect.anything());
    expect(plan).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: '진행 단계' })).not.toBeNull();
  });

  it('lists the plans linked to an order-due line', async () => {
    const due = ev({ kind: 'ORDER_DUE', eventId: 900, planNo: '' });
    line.mockResolvedValue({ event: due, plans: [ev({ eventId: 21, planNo: 'DP-21' }), ev({ eventId: 22, planNo: 'DP-22' })] });
    render(<SalesCalendarDetailPanel selected={due} />);
    const list = await screen.findByRole('table', { name: '연결된 출하계획' });
    expect(within(list).getByText('DP-21')).toBeInTheDocument();
    expect(within(list).getByText('DP-22')).toBeInTheDocument();
  });

  it('keeps a load failure inside the panel and retries', async () => {
    plan.mockRejectedValueOnce(new Error('상세 조회에 실패했습니다.'));
    render(<SalesCalendarDetailPanel selected={ev()} />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('상세 조회에 실패했습니다.');
    expect(screen.getByText('DP-11')).toBeInTheDocument();
    plan.mockResolvedValue({ event: ev(), deliveries: [delivery(1)] });
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('DL-1')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores a slow response for a previously selected event', async () => {
    let resolveFirst!: (value: { event: SalesCalendarEvent; deliveries: ReturnType<typeof delivery>[] }) => void;
    plan.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    const { rerender } = render(<SalesCalendarDetailPanel selected={ev({ eventId: 11, planNo: 'DP-11' })} />);
    plan.mockResolvedValueOnce({ event: ev({ eventId: 12 }), deliveries: [delivery(2)] });
    rerender(<SalesCalendarDetailPanel selected={ev({ eventId: 12, planNo: 'DP-12' })} />);
    expect(await screen.findByText('DL-2')).toBeInTheDocument();
    resolveFirst({ event: ev(), deliveries: [delivery(1)] });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText('DL-1')).toBeNull();
    expect(screen.getByText('DP-12')).toBeInTheDocument();
  });

  it('is read-only: no edit actions, comments or history', async () => {
    plan.mockResolvedValue({ event: ev(), deliveries: [] });
    render(<SalesCalendarDetailPanel selected={ev()} />);
    await waitFor(() => expect(plan).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /저장|수정|삭제|댓글|이력/ })).toBeNull();
  });

  describe('stock status', () => {
    const stock = {
      materialId: 77, onhandQty: '150.5',
      warehouses: [{ warehouseName: '제품창고', stockQty: '120.5' }, { warehouseName: '외주창고', stockQty: '30' }],
      recentReceipts: [{ postingDt: '2026-12-10', qty: '50', sourceNo: 'RC-1' }],
      recentDeliveries: [{ postingDt: '2026-12-16', qty: '600', sourceNo: 'SD-1' }, { postingDt: '2026-12-09', qty: '100', sourceNo: 'SD-2' }],
      incoming: [{ orderNo: 'PO-1', deliveryDt: '2026-12-20', orderQty: '10', receivedQty: '8', remainingQty: '2' }],
    };

    it('loads the item stock by material id and shows stock, receipts, deliveries and incoming', async () => {
      plan.mockResolvedValue({ event: ev(), deliveries: [] });
      stockApi.mockResolvedValue(stock);
      render(<SalesCalendarDetailPanel selected={ev()} />);
      const section = await screen.findByRole('region', { name: '재고 현황' });
      expect(stockApi).toHaveBeenCalledWith(77, expect.anything());
      expect(within(section).getByText('150.5')).toBeInTheDocument();
      expect(within(section).getByText('제품창고')).toBeInTheDocument();
      expect(within(section).getByText('RC-1')).toBeInTheDocument();
      expect(within(section).getByText('SD-1')).toBeInTheDocument();
      expect(within(section).getByText('SD-2')).toBeInTheDocument();
      expect(within(section).getByText('PO-1')).toBeInTheDocument();
    });

    it('shows empty messages for sections without data', async () => {
      plan.mockResolvedValue({ event: ev(), deliveries: [] });
      render(<SalesCalendarDetailPanel selected={ev()} />);
      const section = await screen.findByRole('region', { name: '재고 현황' });
      expect(within(section).getByText('입고 내역이 없습니다.')).toBeInTheDocument();
      expect(within(section).getByText('출하 내역이 없습니다.')).toBeInTheDocument();
      expect(within(section).getByText('입고예정이 없습니다.')).toBeInTheDocument();
    });

    it('works for order-due lines too', async () => {
      const due = ev({ kind: 'ORDER_DUE', eventId: 900, planNo: null, hasPlan: false });
      line.mockResolvedValue({ event: due, plans: [] });
      stockApi.mockResolvedValue(stock);
      render(<SalesCalendarDetailPanel selected={due} />);
      expect(await screen.findByRole('region', { name: '재고 현황' })).toBeInTheDocument();
      expect(stockApi).toHaveBeenCalledWith(77, expect.anything());
    });

    it('keeps a stock failure inside the stock section and retries only the stock', async () => {
      plan.mockResolvedValue({ event: ev(), deliveries: [delivery(1)] });
      stockApi.mockRejectedValueOnce(new Error('재고 조회에 실패했습니다.'));
      render(<SalesCalendarDetailPanel selected={ev()} />);
      const section = await screen.findByRole('region', { name: '재고 현황' });
      expect(await within(section).findByRole('alert')).toHaveTextContent('재고 조회에 실패했습니다.');
      expect(await screen.findByText('DL-1')).toBeInTheDocument();
      stockApi.mockResolvedValue(stock);
      fireEvent.click(within(section).getByRole('button', { name: '다시 시도' }));
      expect(await within(section).findByText('RC-1')).toBeInTheDocument();
      expect(plan).toHaveBeenCalledTimes(1);
    });

    it('does not request stock when the event has no material id', async () => {
      plan.mockResolvedValue({ event: ev(), deliveries: [] });
      render(<SalesCalendarDetailPanel selected={ev({ materialId: null })} />);
      await waitFor(() => expect(plan).toHaveBeenCalled());
      expect(stockApi).not.toHaveBeenCalled();
      expect(screen.queryByRole('region', { name: '재고 현황' })).toBeNull();
    });
  });
});

import { Profiler } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { SalesStatementCreatePage } from '../src/pages/sales/shipment/statement/create/SalesStatementCreatePage';
import { SalesStatementStatusPage } from '../src/pages/sales/shipment/statement/status/SalesStatementStatusPage';
import { StatementDetailPanel } from '../src/pages/sales/shipment/statement/status/components/StatementDetailPanel';
import { createStatement, deleteStatement, getStatement, getStatementStatus, searchStatementSources, updateStatement } from '../src/pages/sales/shipment/statement/services/salesStatement.service';
import { getDelivery } from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import type { ModuleItem } from '../src/pages/dashboard/types/dashboard';
import { getSystemDate } from '../src/shared/services/systemDateService';
import { ApiResponseError } from '../src/shared/services/apiErrors';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import type { StatementItem, StatementStatusRow } from '../src/pages/sales/shipment/statement/types/salesStatement.types';
import { createShortLink } from '../src/shared/services/shortLink.service';

vi.mock('../src/shared/services/shortLink.service', () => ({ createShortLink: vi.fn() }));

vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({
  ChangeHistoryPanel: ({ docType, docId }: { docType: string; docId: number }) => (
    <div data-testid="change-history" data-doc-type={docType} data-doc-id={docId} />
  ),
}));

vi.mock('../src/shared/components/feed/OwnerCommentsSection', async () => {
  const { useEffect } = await import('react');
  return {
  OwnerCommentsSection: ({ ownerType, ownerId, renderContentPreview, onSettled }: { ownerType: string; ownerId: number; renderContentPreview?: unknown; onSettled?: (id: number) => void }) => {
    useEffect(() => { if (!(globalThis as { __holdSettle?: boolean }).__holdSettle) onSettled?.(ownerId); }, [ownerId]);
    return (
    <div data-testid="owner-comments" data-owner-type={ownerType} data-owner-id={ownerId} data-preview-type={typeof renderContentPreview} />
    );
  },
  };
});
vi.mock('../src/shared/services/systemDateService', async (original) => ({
  ...await original<object>(),
  getSystemDate: vi.fn(),
}));
vi.mock('../src/pages/sales/shipment/statement/services/salesStatement.service', () => ({
  createStatement: vi.fn(), updateStatement: vi.fn(), deleteStatement: vi.fn(),
  getStatement: vi.fn(), getStatementStatus: vi.fn(), searchStatementSources: vi.fn(),
}));
vi.mock('../src/pages/sales/shipment/delivery/create/services/salesDelivery.service', async (original) => ({
  ...await original<object>(), getDelivery: vi.fn(),
}));
const source = { salesDeliveryId: 1, deliveryNo: 'SD-1', deliveryDt: '2026-11-09',
  deliveryType: 'DIRECT' as const, customerId: 5, customerName: '거래처', totalAmt: 220,
  salesDeliveryDetailIds: [2] };
const secondSource = { ...source, salesDeliveryId: 4, deliveryNo: 'SD-2', deliveryDt: '2026-11-10',
  salesDeliveryDetailIds: [3] };
const detail = { salesStatementDetailId: 2, salesDeliveryDetailId: 2, lineNo: 1, materialCode: 'M1', materialName: '품목',
  materialSpec: '규격', unit: 'EA', deliveryQty: 2, unitPrice: 100, supplyAmt: 200, vatAmt: 20, totalAmt: 220 };
const item = { ...source, salesStatementId: 3, statementNo: 'TS-1', statementDt: '2026-11-09',
  orderNo: null, supplierName: '공급자', supplierPostCode: '12345', supplierFacsimileNo: '02-555-0101',
  customerName: '거래처', customerPostCode: '54321', customerFacsimileNo: '02-555-0102', remark: '', details: [detail] };
const props = {
  selectedModule: { id: 'sales', tree: [{ pageKey: 'statement-create', permissions:
    { read: true, create: true, update: true, delete: true, excel: false } }] } as unknown as ModuleItem,
  currentMenuName: '거래명세서', content: { title: '거래명세서', description: '', cards: [], items: [] },
  breadcrumbItems: ['영업관리', '거래명세서'],
  selectedMenuPermissions: { read: true, create: true, update: true, delete: true, excel: false },
};
function mount(node: React.ReactNode, entry = '/') {
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: node }], { initialEntries: [entry] })} />);
}
it('detailPanel_rendersOwnerCommentsSection_withOwnerTypeAndId', () => {
  const handlers = { loading: false, error: '', canEdit: false, onClose: vi.fn(), onView: vi.fn(), onEdit: vi.fn(), onPrint: vi.fn() };
  const { rerender } = render(<StatementDetailPanel item={null} {...handlers} />);
  expect(screen.queryByTestId('owner-comments')).not.toBeInTheDocument();
  rerender(<StatementDetailPanel item={item} {...handlers} />);
  expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-owner-type', 'SALES_STATEMENT');
  expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-preview-type', 'function');
  expect(screen.getByTestId('owner-comments')).toHaveAttribute('data-owner-id', '3');
});
it('detailPanel_opensStatementChangeHistory', async () => {
  const handlers = { loading: false, error: '', canEdit: false, onClose: vi.fn(), onView: vi.fn(), onEdit: vi.fn(), onPrint: vi.fn() };
  render(<StatementDetailPanel item={item} {...handlers} />);

  fireEvent.click(screen.getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '이력보기' }));

  const history = await screen.findByTestId('change-history');
  expect(history).toHaveAttribute('data-doc-type', 'SALES_STATEMENT');
  expect(history).toHaveAttribute('data-doc-id', '3');
});
it('detailPanel_showsAnEmptyRowWhenThereAreNoStatementItems', () => {
  render(<StatementDetailPanel item={{ ...item, details: [] }} loading={false} loadError={null}
    onRetry={vi.fn()} canEdit={false} onClose={vi.fn()} onView={vi.fn()} onEdit={vi.fn()} onPrint={vi.fn()} />);

  const table = screen.getByRole('table', { name: '거래명세서 품목 목록' });
  expect(within(table).getByText('등록된 거래명세서 품목이 없습니다.')).toBeInTheDocument();
  expect(within(table).getAllByRole('cell')).toHaveLength(1);
});
it('detailPanel_matchesTheSalesDetailPresentationPattern', () => {
  render(<StatementDetailPanel item={{ ...item, createdByName: '작성자', createdAt: '2026-12-03 10:00' }}
    loading={false} loadError={null} onRetry={vi.fn()} canEdit={false}
    onClose={vi.fn()} onView={vi.fn()} onEdit={vi.fn()} onPrint={vi.fn()} />);

  const panel = screen.getByRole('region', { name: '거래명세서 상세' });
  expect(within(panel).getByText('작성자 · 등록 2026-12-03 10:00')).toBeInTheDocument();
  expect(within(panel).getByText('명세일')).toBeInTheDocument();
  expect(within(panel).getByText('출하번호')).toBeInTheDocument();
  expect(within(panel).getByRole('group', { name: '거래명세서 정보' })).toBeInTheDocument();
  expect(within(panel).getByRole('group', { name: '출하 정보' })).toBeInTheDocument();
  expect(within(panel).getByRole('heading', { name: '거래명세서 품목' })).toBeInTheDocument();
  expect(within(panel).getByText('1건')).toBeInTheDocument();
});
it('detailPanel_singleSpinner_untilCommentsSettled_thenShowsBodyAndComments', () => {
  const handlers = { loading: false, error: '', canEdit: false, onClose: vi.fn(), onView: vi.fn(), onEdit: vi.fn(), onPrint: vi.fn() };
  (globalThis as { __holdSettle?: boolean }).__holdSettle = true;
  try {
    render(<StatementDetailPanel item={item} {...handlers} />);
  } finally {
    (globalThis as { __holdSettle?: boolean }).__holdSettle = false;
  }
  expect(screen.getAllByRole('status', { name: '거래명세서를 불러오는 중입니다.' }).length).toBeGreaterThan(0);
  expect(screen.getByTestId('owner-comments')).not.toBeVisible();
});
it('detailPanel_loadError_noItem_showsErrorWithoutSpinner', () => {
  const handlers = { loading: false, loadError: 'server' as const, onRetry: vi.fn(), canEdit: false, onClose: vi.fn(), onView: vi.fn(), onEdit: vi.fn(), onPrint: vi.fn() };
  render(<StatementDetailPanel item={null} {...handlers} />);
  expect(screen.getByText('정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')).toBeVisible();
  expect(screen.queryByRole('status')).toBeNull();
});
it('statusPage_opensDetailFromQueryParam', async () => {
  mount(<SalesStatementStatusPage {...props} />, '/?statementId=3');
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  expect(await within(panel).findByTestId('owner-comments')).toHaveAttribute('data-owner-id', '3');
  expect(getStatement).toHaveBeenCalledWith(3);
});
it('statusPage_invalidParam_showsNoCrash', async () => {
  mount(<SalesStatementStatusPage {...props} />, '/?statementId=abc');
  await waitFor(() => expect(getStatementStatus).toHaveBeenCalled());
  expect(screen.queryByRole('region', { name: '거래명세서 상세' })).not.toBeInTheDocument();
  expect(getStatement).not.toHaveBeenCalled();
});
it('statusPage_missingDocument_showsPanelError', async () => {
  vi.mocked(getStatement).mockRejectedValue(new ApiResponseError('거래명세서를 찾을 수 없습니다.', 404));
  mount(<SalesStatementStatusPage {...props} />, '/?statementId=999');
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  expect(await within(panel).findByText('삭제되었거나 존재하지 않는 문서입니다.')).toBeInTheDocument();
  expect(within(panel).queryByRole('status')).not.toBeInTheDocument();
  expect(screen.queryByTestId('owner-comments')).not.toBeInTheDocument();
});
async function searchPicker(picker: HTMLElement) {
  const input = within(picker).getByRole('textbox', { name: '출하번호·거래처 검색' });
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSystemDate).mockResolvedValue('2000-02-03');
  vi.mocked(searchStatementSources).mockResolvedValue([source]);
  vi.mocked(getStatement).mockResolvedValue(item);
  vi.mocked(getStatementStatus).mockResolvedValue([]);
});
it.each([false, true])('starts statement list loading in the first eligible page commit (initial permission: %s)', async (initialRead) => {
  const row: StatementStatusRow = { ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 };
  const requests: Array<{ resolve: (rows: StatementStatusRow[]) => void; reject: (error: Error) => void }> = [];
  vi.mocked(getStatementStatus).mockImplementation(() => new Promise<StatementStatusRow[]>((resolve, reject) => {
    requests.push({ resolve, reject });
  }));
  const commits: Array<boolean | null> = [];
  const page = (read: boolean) => <MemoryRouter><Profiler id="statement-list" onRender={() => {
    commits.push((screen.queryByRole('button', { name: '조회', exact: true }) as HTMLButtonElement | null)?.disabled ?? null);
  }}><SalesStatementStatusPage {...props} selectedMenuPermissions={{ ...props.selectedMenuPermissions, read }} /></Profiler></MemoryRouter>;
  const mounted = render(page(initialRead));
  if (!initialRead) {
    expect(requests).toHaveLength(0);
    commits.length = 0;
    mounted.rerender(page(true));
  }
  expect(commits[0]).toBe(true);
  await act(async () => requests[0].reject(new Error('Owned statement list failure')));
  expect(screen.getByText('Owned statement list failure')).toBeInTheDocument();
  commits.length = 0;
  fireEvent.click(screen.getByRole('button', { name: '조회', exact: true }));
  expect(commits[0]).toBe(true);
  await act(async () => requests[1].resolve([row]));
  const input = screen.getByRole('textbox', { name: '거래명세서현황 빠른 검색' });
  fireEvent.change(input, { target: { value: 'Owned changed' } });
  expect(requests).toHaveLength(2);
  commits.length = 0;
  fireEvent.click(screen.getByRole('button', { name: '조회', exact: true }));
  expect(commits[0]).toBe(true);
  mounted.rerender(page(false));
  mounted.rerender(page(true));
  expect(requests).toHaveLength(4);
  await act(async () => requests[2].resolve([{ ...row, statementNo: 'OWNED-STALE' }]));
  expect(screen.queryByRole('button', { name: 'OWNED-STALE 상세 보기' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '조회', exact: true })).toBeDisabled();
  await act(async () => requests[3].resolve([row]));
  expect(screen.getByRole('button', { name: 'TS-1 상세 보기' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '조회', exact: true })).toBeEnabled();
  expect(createStatement).not.toHaveBeenCalled();
  expect(updateStatement).not.toHaveBeenCalled();
});
it('starts statement detail loading in its first page commit and ignores a closed request on reopen', async () => {
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  const requests: Array<{ resolve: (value: StatementItem) => void; reject: (error: Error) => void }> = [];
  vi.mocked(getStatement).mockImplementation(() => new Promise<StatementItem>((resolve, reject) => {
    requests.push({ resolve, reject });
  }));
  const commits: Array<{ loading: boolean; oldError: boolean }> = [];
  mount(<Profiler id="statement-detail" onRender={() => {
    const panel = screen.queryByRole('region', { name: '거래명세서 상세' });
    if (panel) commits.push({
      loading: Boolean(panel.querySelector('[data-testid="post-detail-panel-content"][role="status"]')),
      oldError: panel.textContent?.includes('조회 권한이 없습니다. 접근 권한을 확인해 주세요.') ?? false,
    });
  }}><SalesStatementStatusPage {...props} /></Profiler>);
  const open = await screen.findByRole('button', { name: 'TS-1 상세 보기' });
  fireEvent.click(open);
  expect(commits[0]).toEqual({ loading: true, oldError: false });
  await act(async () => requests[0].reject(new ApiResponseError('Owned statement detail failure', 403)));
  expect(screen.getByText('조회 권한이 없습니다. 접근 권한을 확인해 주세요.')).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('region', { name: '거래명세서 상세' })).getByRole('button', { name: '상세 닫기' }));
  commits.length = 0;
  fireEvent.click(open);
  expect(commits[0]).toEqual({ loading: true, oldError: false });
  fireEvent.click(within(screen.getByRole('region', { name: '거래명세서 상세' })).getByRole('button', { name: '상세 닫기' }));
  commits.length = 0;
  fireEvent.click(open);
  expect(commits[0]).toEqual({ loading: true, oldError: false });
  expect(requests).toHaveLength(3);
  await act(async () => requests[1].resolve({ ...item, statementNo: 'OWNED-STALE' }));
  const panel = screen.getByRole('region', { name: '거래명세서 상세' });
  expect(panel.querySelector('[data-testid="post-detail-panel-content"][role="status"]')).not.toBeNull();
  expect(panel).not.toHaveTextContent('OWNED-STALE');
  await act(async () => requests[2].resolve(item));
  expect(within(panel).getByRole('table', { name: '거래명세서 품목 목록' })).toBeInTheDocument();
  expect(createStatement).not.toHaveBeenCalled();
  expect(updateStatement).not.toHaveBeenCalled();
});
it('uses the server date as the initial statement date for a new statement', async () => {
  mount(<SalesStatementCreatePage {...props} />);

  expect(await screen.findByDisplayValue('2000-02-03')).toBeInTheDocument();
  expect(getSystemDate).toHaveBeenCalledOnce();
});
it('does not use the browser date when the server statement date cannot be loaded', async () => {
  vi.mocked(getSystemDate).mockRejectedValueOnce(new Error('offline'));
  mount(<SalesStatementCreatePage {...props} />);

  expect(await screen.findByText(/서버 기준일을 불러오지 못했습니다\./)).toBeInTheDocument();
  expect(screen.getByLabelText(/명세일/, { selector: 'input' })).toHaveValue('');
});
it('reloads the server date when starting a new statement', async () => {
  mount(<SalesStatementCreatePage {...props} />);
  const date = await screen.findByDisplayValue('2000-02-03');
  fireEvent.click(screen.getByRole('button', { name: '신규' }));

  await waitFor(() => expect(date).toHaveValue('2000-02-03'));
  expect(getSystemDate).toHaveBeenCalledTimes(2);
});
it('normalizes statement dates on blur and saves ISO without requiring blur', async () => {
  vi.mocked(updateStatement).mockResolvedValue(item);
  mount(<SalesStatementCreatePage {...props} statementId={3} />);
  await screen.findByDisplayValue('TS-1');
  expect(screen.getByRole('button', { name: '명세일 달력 열기' })).toBeEnabled();
  expect(screen.getByRole('button', { name: '출하일자 달력 열기' })).toBeDisabled();
  const input = screen.getByLabelText(/명세일/, { selector: 'input' });
  fireEvent.change(input, { target: { value: '20261117' } });
  fireEvent.blur(input);
  expect(input).toHaveValue('2026-11-17');
  fireEvent.change(input, { target: { value: '261118' } });
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(updateStatement).toHaveBeenCalledWith(
    3, expect.objectContaining({ statementDt: '2026-11-18' }),
  ));
}, 15000);
it.each(['20260230', ''])('blocks an invalid or missing statement date: %s', async (value) => {
  mount(<SalesStatementCreatePage {...props} statementId={3} />);
  await screen.findByDisplayValue('TS-1');
  const input = screen.getByLabelText(/명세일/, { selector: 'input' });
  fireEvent.change(input, { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveValue(value);
  expect(updateStatement).not.toHaveBeenCalled();
});
it('disables the statement date and calendar in view mode', async () => {
  mount(<SalesStatementCreatePage {...props} statementId={3} mode="view" />);
  await screen.findByDisplayValue('TS-1');
  expect(screen.getByLabelText(/명세일/, { selector: 'input' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '명세일 달력 열기' })).toBeDisabled();
});
it('groups selected detail lines from multiple same-customer deliveries into one statement', async () => {
  vi.mocked(searchStatementSources).mockResolvedValue([source, secondSource]);
  vi.mocked(getDelivery)
    .mockResolvedValueOnce({
      ...source, customerCode: 'C1', salesOrderId: null, orderNo: null, deliveryPlace: '', deliveryMethod: '', remark: '',
      details: [
        { ...detail, salesDeliveryDetailId: 2, materialId: 4, salesOrderDetailId: null, salesDeliveryPlanDetailId: null },
        { ...detail, salesStatementDetailId: 99, salesDeliveryDetailId: 99, lineNo: 2, materialCode: 'ISSUED',
          materialId: 9, salesOrderDetailId: null, salesDeliveryPlanDetailId: null },
      ],
    })
    .mockResolvedValueOnce({
      ...secondSource, customerCode: 'C1', salesOrderId: null, orderNo: null, deliveryPlace: '', deliveryMethod: '', remark: '',
      details: [{ ...detail, salesStatementDetailId: 3, salesDeliveryDetailId: 3, lineNo: 1, materialCode: 'M2',
        materialId: 5, salesOrderDetailId: null, salesDeliveryPlanDetailId: null }],
    });
  vi.mocked(createStatement).mockResolvedValue(item);
  mount(<SalesStatementCreatePage {...props} />);
  expect(screen.getByRole('region', { name: '거래명세서 입력 내용' })).toHaveStyle({
    paddingTop: '16px',
    paddingLeft: '16px',
    paddingRight: '16px',
    paddingBottom: '16px',
  });
  expect(screen.getByRole('grid', { name: '거래명세서 상세 목록' }).parentElement).toHaveStyle({
    paddingLeft: '16px', paddingRight: '16px',
  });
  fireEvent.click(screen.getByRole('button', { name: '출하 선택' }));
  const picker = screen.getByRole('dialog', { name: '출하 선택' });
  await searchPicker(picker);
  await within(picker).findByText('SD-1');
  fireEvent.click(within(picker).getByLabelText('1 행 선택'));
  fireEvent.click(within(picker).getByLabelText('4 행 선택'));
  fireEvent.click(within(picker).getByRole('button', { name: '선택', exact: true }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '출하 선택' })).not.toBeInTheDocument());
  await screen.findByDisplayValue(/SD-1.*SD-2/);
  const grid = screen.getByRole('grid', { name: '거래명세서 상세 목록' });
  expect(within(grid).queryByText('ISSUED')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByLabelText('2 행 선택'));
  fireEvent.click(await screen.findByLabelText('3 행 선택'));
  fireEvent.click(await screen.findByRole('button', { name: '저장', exact: true }));
  await screen.findByDisplayValue('TS-1');
  expect(createStatement).toHaveBeenCalledWith(expect.objectContaining({
    salesDeliveryDetailIds: [2, 3],
  }));
  expect(grid).toHaveTextContent('규격');
});
it('prevents grouping deliveries from different customers', async () => {
  vi.mocked(searchStatementSources).mockResolvedValue([
    source, { ...secondSource, customerId: 7, customerName: '다른 거래처' },
  ]);
  mount(<SalesStatementCreatePage {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '출하 선택' }));
  const picker = screen.getByRole('dialog', { name: '출하 선택' });
  await searchPicker(picker);
  await within(picker).findByText('SD-1');
  fireEvent.click(within(picker).getByLabelText('1 행 선택'));

  expect(within(picker).getByLabelText('4 행 선택').querySelector('input')).toBeDisabled();
});
it('requires at least one selected detail before creating a statement', async () => {
  vi.mocked(getDelivery).mockResolvedValue({
    ...source, customerId: 5, customerCode: 'C1', salesOrderId: null,
    orderNo: null, deliveryPlace: '', deliveryMethod: '', remark: '',
    details: [{ ...detail, salesDeliveryDetailId: 2, materialId: 4,
      salesOrderDetailId: null, salesDeliveryPlanDetailId: null }],
  });
  mount(<SalesStatementCreatePage {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '출하 선택' }));
  const picker = screen.getByRole('dialog', { name: '출하 선택' });
  await searchPicker(picker);
  await within(picker).findByText('SD-1');
  fireEvent.click(within(picker).getByLabelText('1 행 선택'));
  fireEvent.click(within(picker).getByRole('button', { name: '선택', exact: true }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '출하 선택' })).not.toBeInTheDocument());
  await screen.findByDisplayValue('SD-1');
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));

  expect(await screen.findByText('거래명세서 상세를 선택해 주세요.')).toBeInTheDocument();
  expect(createStatement).not.toHaveBeenCalled();
});
it('shows the 100-detail limit before submitting a statement', async () => {
  const ids = Array.from({ length: 101 }, (_, index) => index + 1);
  vi.mocked(searchStatementSources).mockResolvedValue([{ ...source, salesDeliveryDetailIds: ids }]);
  vi.mocked(getDelivery).mockResolvedValue({
    ...source, customerCode: 'C1', salesOrderId: null, orderNo: null, deliveryPlace: '', deliveryMethod: '', remark: '',
    details: ids.map((id) => ({ ...detail, salesDeliveryDetailId: id, lineNo: id, materialId: id,
      salesOrderDetailId: null, salesDeliveryPlanDetailId: null })),
  });
  mount(<SalesStatementCreatePage {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '출하 선택' }));
  const picker = screen.getByRole('dialog', { name: '출하 선택' });
  await searchPicker(picker);
  await within(picker).findByText('SD-1');
  fireEvent.click(within(picker).getByLabelText('1 행 선택'));
  fireEvent.click(within(picker).getByRole('button', { name: '선택', exact: true }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '출하 선택' })).not.toBeInTheDocument());
  await screen.findByDisplayValue('SD-1');
  const grid = screen.getByRole('grid', { name: '거래명세서 상세 목록' });
  fireEvent.click(within(grid).getAllByRole('checkbox')[0]);
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  expect(await screen.findByText(/100건/)).toBeInTheDocument();
  expect(createStatement).not.toHaveBeenCalled();
  vi.mocked(createStatement).mockResolvedValueOnce(item);
  fireEvent.click(within(grid).getAllByRole('checkbox')[1]);
  fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
  await waitFor(() => expect(createStatement).toHaveBeenCalledWith(
    expect.objectContaining({ salesDeliveryDetailIds: ids.slice(1) }),
  ));
}, 20000);
it('opens the same registration form from status detail and prints its stored snapshot', async () => {
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  mount(<SalesStatementStatusPage {...props} />);
  expect(screen.getByTestId('sales-status-content')).toHaveStyle({
    paddingTop: '16px',
    paddingBottom: '16px',
  });
  const status = await screen.findByRole('status');
  fireEvent.click(within(status).getByRole('button', { name: 'Close' }));
  expect(screen.getByTestId('sales-status-content')).toHaveStyle({ paddingTop: '16px' });
  fireEvent.click(await screen.findByRole('button', { name: 'TS-1 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  await within(panel).findByRole('table', { name: '거래명세서 품목 목록' });
  fireEvent.click(within(panel).getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '수정' }));
  const dialog = await screen.findByRole('dialog', { name: '거래명세서 수정' });
  expect(await within(dialog).findByDisplayValue('TS-1')).toBeInTheDocument();
  expect(within(dialog).getByRole('grid', { name: '거래명세서 상세 목록' })).toHaveTextContent('규격');
  fireEvent.click(within(dialog).getByRole('button', { name: '출력' }));
  const print = await screen.findByRole('dialog', { name: '거래명세표 미리보기' });
  expect(within(print).getAllByText('공급자', { selector: 'td' })).toHaveLength(2);
  for (const value of ['규격', '12345', '54321', '02-555-0101', '02-555-0102', 'M1']) {
    expect(print).toHaveTextContent(value);
  }
  await waitFor(() => expect(getStatement).toHaveBeenCalledWith(3));
});
it('copies the statement document link from the 더보기 menu 문서 공유하기 item', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.mocked(createShortLink).mockResolvedValue(`${window.location.origin}/s/${'A'.repeat(22)}`);
  Object.assign(navigator, { clipboard: { writeText } });
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  mount(<SalesStatementStatusPage {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: 'TS-1 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  await within(panel).findByRole('table', { name: '거래명세서 품목 목록' });
  fireEvent.click(within(panel).getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '문서 공유하기' }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/s/${'A'.repeat(22)}`));
  expect(createShortLink).toHaveBeenCalledWith('SALES_STATEMENT', 3);
});

it('refreshes the status list quietly after saving in the edit dialog', async () => {
  const row = { ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 };
  let finishReload!: (rows: StatementStatusRow[]) => void;
  vi.mocked(getStatementStatus).mockResolvedValueOnce([row])
    .mockImplementationOnce(() => new Promise((resolve) => { finishReload = resolve; }));
  vi.mocked(updateStatement).mockResolvedValue({ ...item, remark: '조용한 갱신' });
  mount(<SalesStatementStatusPage {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: 'TS-1 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  await within(panel).findByRole('table', { name: '거래명세서 품목 목록' });
  fireEvent.click(within(panel).getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '수정' }));
  const dialog = await screen.findByRole('dialog', { name: '거래명세서 수정' });
  await within(dialog).findByDisplayValue('TS-1');
  fireEvent.change(within(dialog).getByRole('textbox', { name: '비고' }), { target: { value: '조용한 갱신' } });
  const save = within(dialog).getByRole('button', { name: '저장', exact: true });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);

  await waitFor(() => expect(getStatementStatus).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '거래명세서 수정' })).not.toBeInTheDocument());
  const grid = screen.getByRole('grid', { name: '거래명세서현황 목록' });
  expect(grid).not.toHaveAttribute('aria-busy');
  expect(grid).toHaveTextContent('TS-1');
  await act(async () => finishReload([row]));
}, 20000);
it('disables the statement edit save until a value changes and disables it again after restoring', async () => {
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  render(<NotificationProvider><RouterProvider router={createMemoryRouter([
    { path: '/', element: <SalesStatementStatusPage {...props} /> }])} /></NotificationProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'TS-1 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  await within(panel).findByRole('table', { name: '거래명세서 품목 목록' });
  fireEvent.click(within(panel).getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '수정' }));
  const dialog = await screen.findByRole('dialog', { name: '거래명세서 수정' });
  await within(dialog).findByDisplayValue('TS-1');

  const save = within(dialog).getByRole('button', { name: '저장', exact: true });
  expect(save).toBeDisabled();
  const remark = within(dialog).getByRole('textbox', { name: '비고' });
  fireEvent.change(remark, { target: { value: '변경 비고' } });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.change(remark, { target: { value: '' } });
  await waitFor(() => expect(save).toBeDisabled());
  expect(updateStatement).not.toHaveBeenCalled();
});

async function openStatementEditor() {
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  render(<NotificationProvider><RouterProvider router={createMemoryRouter([
    { path: '/', element: <SalesStatementStatusPage {...props} /> }])} /></NotificationProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'TS-1 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '거래명세서 상세' });
  await within(panel).findByRole('table', { name: '거래명세서 품목 목록' });
  fireEvent.click(within(panel).getByRole('button', { name: '거래명세서 더보기' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '수정' }));
  const dialog = await screen.findByRole('dialog', { name: '거래명세서 수정' });
  await within(dialog).findByDisplayValue('TS-1');
  fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
  const confirm = await screen.findByRole('dialog', { name: '거래명세서 삭제' });
  fireEvent.click(within(confirm).getByRole('button', { name: '확인' }));
  return dialog;
}
it('shows the statement delete success as a toast after the edit dialog closes', async () => {
  vi.mocked(deleteStatement).mockResolvedValue(undefined);
  await openStatementEditor();
  await waitFor(() => expect(deleteStatement).toHaveBeenCalledWith(3));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '거래명세서 수정' })).not.toBeInTheDocument());
  expect(await screen.findByText('거래명세서가 삭제되었습니다. 명세번호: TS-1')).toBeInTheDocument();
}, 20000);
it('keeps a statement delete failure inside the edit dialog without a success toast', async () => {
  vi.mocked(deleteStatement).mockRejectedValue(new Error('서버가 삭제하지 못했습니다.'));
  const dialog = await openStatementEditor();
  expect(await within(dialog).findByText('서버가 삭제하지 못했습니다.')).toBeInTheDocument();
  expect(dialog).toBeInTheDocument();
  expect(screen.queryByText(/거래명세서가 삭제되었습니다/)).not.toBeInTheDocument();
}, 20000);
it('opens the source delivery detail panel from the status delivery number', async () => {
  vi.mocked(getStatementStatus).mockResolvedValue([{ ...detail, salesStatementId: 3, statementNo: 'TS-1',
    statementDt: '2026-11-09', deliveryNo: 'SD-1', sourceDeliveryId: 1, sourceDeliveryNo: 'SD-1',
    customerCode: 'C1', customerName: '거래처', lineTotalAmt: 220 }]);
  vi.mocked(getDelivery).mockResolvedValue({ salesDeliveryId: 1, deliveryNo: 'SD-1', deliveryDt: '2026-11-09',
    deliveryType: 'DIRECT', customerId: 5, customerCode: 'C1', customerName: '거래처', salesOrderId: null, orderNo: null,
    deliveryPlace: null, deliveryMethod: null, remark: null, totalAmt: 220, details: [] } as Awaited<ReturnType<typeof getDelivery>>);
  mount(<SalesStatementStatusPage {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: 'SD-1 출하 상세 보기' }));
  const panel = await screen.findByRole('region', { name: '출하 상세' });
  expect(await within(panel).findByText('출하번호: SD-1')).toBeInTheDocument();
  expect(getDelivery).toHaveBeenCalledWith(1);
}, 15000);
it('shows amount totals under the statement detail grid without a row-number column', async () => {
  mount(<SalesStatementCreatePage {...props} statementId={3} />);
  const totals = await screen.findByLabelText('거래명세서 금액 합계');
  expect(within(totals).getByText('공급가 합계')).toBeInTheDocument();
  expect(within(totals).getByText('총 합계')).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'No' })).not.toBeInTheDocument();
}, 15000);

// 창·패널 안 오류는 창 본문에 Alert을 바로 둔다(페이지용 PageMessageArea 바깥 여백 없음).
// PageMessageArea는 Alert 하나만 담은 여백 상자로 감싸므로, 부모가 다른 본문 내용과 같은 상자인지 확인한다.
function expectAlertWithoutPageGutter(alert: HTMLElement) {
  expect(alert.parentElement!.children.length).toBeGreaterThan(1);
}

it('shows a shipment picker search failure with the dialog content width', async () => {
  vi.mocked(searchStatementSources).mockRejectedValueOnce(new Error('출하 조회 실패'));
  mount(<SalesStatementCreatePage {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '출하 선택' }));
  const picker = screen.getByRole('dialog', { name: '출하 선택' });
  await searchPicker(picker);
  const message = await within(picker).findByText('출하 조회 실패');
  expectAlertWithoutPageGutter(message.closest('[role="alert"]') as HTMLElement);
});
it('shows the stock-pending banner with the pending line count in the statement editor', async () => {
  vi.mocked(getStatement).mockResolvedValue({
    ...item,
    details: [{ ...detail, stockPending: true }, { ...detail, salesStatementDetailId: 4, lineNo: 2, stockPending: true },
      { ...detail, salesStatementDetailId: 5, lineNo: 3, stockPending: false }],
  } as never);
  mount(<SalesStatementCreatePage {...props} statementId={3} />);
  await screen.findByDisplayValue('TS-1');
  expect(await screen.findByText(/재고 미처리 포함 \(2건\)/)).toBeInTheDocument();
});
it('shows no stock-pending banner in the statement editor when no line is pending', async () => {
  vi.mocked(getStatement).mockResolvedValue({ ...item, details: [{ ...detail, stockPending: false }] } as never);
  mount(<SalesStatementCreatePage {...props} statementId={3} />);
  await screen.findByDisplayValue('TS-1');
  expect(screen.queryByText(/재고 미처리 포함/)).not.toBeInTheDocument();
});

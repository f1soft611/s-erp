import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { StatementDetailPanel } from '../src/pages/sales/shipment/statement/status/components/StatementDetailPanel';
import { createStatementStatusColumns } from '../src/pages/sales/shipment/statement/status/data/statementStatusColumns';
import { RevenueClosingDetailGrid, createRevenueClosingColumns } from '../src/pages/sales/revenue/closing/components/RevenueClosingDetailGrid';
import { ChangeDiffView } from '../src/shared/components/change-history/ChangeDiffView';
import type { StatementItem, StatementStatusRow } from '../src/pages/sales/shipment/statement/types/salesStatement.types';
import type { RevenueClosingDetailRow } from '../src/pages/sales/revenue/closing/types/revenueClosing.types';

vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({ ChangeHistoryPanel: () => <div /> }));
vi.mock('../src/shared/components/feed/OwnerCommentsSection', async () => {
  const { useEffect } = await import('react');
  return { OwnerCommentsSection: ({ ownerId, onSettled }: { ownerId: number; onSettled?: (id: number) => void }) => {
    useEffect(() => { onSettled?.(ownerId); }, [ownerId, onSettled]);
    return <div />;
  } };
});
vi.mock('../src/shared/components/f1-grid', async (original) => ({
  ...await original<object>(),
  F1Grid: () => <div data-testid="grid" />,
}));

const statement = (pending: Array<boolean | undefined>) => ({
  salesStatementId: 1, statementNo: 'ST-1', totalAmt: '100', deliveryType: 'ORDER',
  details: pending.map((stockPending, index) => ({ salesStatementDetailId: index + 1, lineNo: index + 1, deliveryQty: '1', unitPrice: '1', totalAmt: '1', stockPending })),
}) as unknown as StatementItem;
const panel = (item: StatementItem) => render(<StatementDetailPanel item={item} loading={false} loadError={null} onRetry={vi.fn()} canEdit={false}
  onClose={vi.fn()} onView={vi.fn()} onEdit={vi.fn()} onPrint={vi.fn()} />);

it('warns on the statement detail panel only when a line is stock pending', async () => {
  panel(statement([true, false, true]));
  expect(await screen.findByText(/재고 미처리 포함 \(2건\) — 연결된 납품 중 재고가 반영되지 않은 품목이 있습니다\./)).toBeInTheDocument();
});
it('shows no statement warning when no line is pending or the field is absent (legacy response)', async () => {
  panel(statement([false, undefined]));
  await screen.findByRole('table', { name: '거래명세서 품목 목록' });
  expect(screen.queryByText(/재고 미처리 포함/)).not.toBeInTheDocument();
});
it('marks only pending rows of the statement status list with a chip', () => {
  const column = createStatementStatusColumns(vi.fn(), vi.fn()).find((item) => item.field === 'stockPending');
  expect(column?.headerName).toBe('재고');
  const cell = (row: Partial<StatementStatusRow>) => render(<div>{column?.renderCell?.({ row } as never)}</div>).container;
  expect(cell({ stockPending: true })).toHaveTextContent('⚠ 재고 미처리');
  expect(cell({ stockPending: false }).textContent).toBe('');
  expect(cell({}).textContent).toBe('');
});

const closingRow = (stockPending?: boolean) => ({ rowId: 1, deliveryNo: 'SD-1', stockPending }) as unknown as RevenueClosingDetailRow;
it('shows a summary warning above the revenue closing grid and a row chip only when a row is pending', () => {
  const { rerender } = render(<RevenueClosingDetailGrid rows={[closingRow(true), closingRow(false), closingRow(true)]} />);
  expect(screen.getByText(/재고 미처리 포함 \(2건\) — 재고가 반영되지 않은 납품 품목이 매출마감 대상에 있습니다\./)).toBeInTheDocument();
  rerender(<RevenueClosingDetailGrid rows={[closingRow(false), closingRow()]} />);
  expect(screen.queryByText(/재고 미처리 포함/)).not.toBeInTheDocument();
  const column = createRevenueClosingColumns().find((item) => item.field === 'stockPending');
  expect(column?.headerName).toBe('재고');
  expect(render(<div>{column?.renderCell?.({ row: closingRow(true) } as never)}</div>).container).toHaveTextContent('⚠ 재고 미처리');
  expect(render(<div>{column?.renderCell?.({ row: closingRow(false) } as never)}</div>).container.textContent).toBe('');
});

it('labels the new delivery stock fields and LOT lines in the change history diff', () => {
  render(<ChangeDiffView docType="SALES_DELIVERY"
    before={{ details: [{ lineNo: 1, stockStatus: 'PENDING', warehouseId: 1, lots: [] }] }}
    after={{ details: [{ lineNo: 1, stockStatus: 'APPLIED', warehouseId: 2, warehouseName: '제2창고', stockProcessedAt: '2026-12-09 10:00:00', stockProcessedBy: 'u1',
      lots: [{ salesDeliveryLotId: 1, lotSeq: 1, lotId: 11, lotNo: 'LOT-1', locationCode: 'A-01', expireDt: '2027-05-01', deliveryQty: '70' }] }] }} />);
  const table = screen.getByRole('table', { name: '변경 내용 비교' });
  for (const label of ['출고창고', '재고 처리 상태', '재고 처리일시', '재고 처리자']) {
    expect(within(table).getByText(new RegExp(`${label}$`))).toBeInTheDocument();
  }
  expect(within(table).getAllByText(/LOT번호$/).length).toBeGreaterThan(0);
  expect(within(table).getAllByText(/Location$/).length).toBeGreaterThan(0);
  expect(within(table).getAllByText(/배정수량$/).length).toBeGreaterThan(0);
  for (const raw of ['warehouseName', 'stockStatus', 'stockProcessedAt', 'lotNo', 'deliveryQty', 'warehouseId']) {
    expect(within(table).queryByText(new RegExp(raw))).not.toBeInTheDocument();
  }
});
it('hides the derived stockPending flag from the statement history diff', () => {
  render(<ChangeDiffView docType="SALES_STATEMENT"
    before={{ details: [{ lineNo: 1, stockPending: true, materialName: '품목' }] }}
    after={{ details: [{ lineNo: 1, stockPending: false, materialName: '품목' }] }} />);
  const table = screen.getByRole('table', { name: '변경 내용 비교' });
  expect(within(table).queryByText(/stockPending/)).not.toBeInTheDocument();
  expect(within(table).queryByText(/재고 미처리 여부/)).not.toBeInTheDocument();
});

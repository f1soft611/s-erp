import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { StockOpeningStatusDetailPanel } from '../src/pages/stock/opening/status/components/StockOpeningStatusDetailPanel';
import type { StockOpeningItem } from '../src/pages/stock/opening/create/types/stockOpening.types';

const { copyLink } = vi.hoisted(() => ({ copyLink: vi.fn() }));

vi.mock('../src/shared/components/feed/PostDetailPanel', () => ({
  PostDetailPanel: ({
    children,
    isLoading,
    keepChildrenMountedWhileLoading,
  }: {
    children: React.ReactNode;
    isLoading?: boolean;
    keepChildrenMountedWhileLoading?: boolean;
  }) => (
    <div
      data-testid="stock-opening-post-detail-panel"
      data-is-loading={String(Boolean(isLoading))}
      data-keeps-children-mounted={String(Boolean(keepChildrenMountedWhileLoading))}
    >
      {children}
    </div>
  ),
}));
vi.mock('../src/shared/components/feed/OwnerCommentsSection', () => ({
  OwnerCommentsSection: ({
    ownerId,
    renderContentPreview,
    onSettled,
  }: {
    ownerId: number;
    renderContentPreview?: (html: string) => React.ReactNode;
    onSettled?: (ownerId: number) => void;
  }) => (
    <>
      <div
        data-testid="stock-opening-comment-preview-renderer"
        data-renderer={typeof renderContentPreview}
        data-settled-callback={typeof onSettled}
      />
      {onSettled ? (
        <button onClick={() => onSettled(ownerId)}>댓글 로드 완료</button>
      ) : null}
    </>
  ),
}));
vi.mock('../src/shared/components/view-mode/PageAreaOverlay', () => ({
  PageAreaOverlay: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../src/shared/hooks/useCopyStockOpeningDocumentLink', () => ({
  useCopyStockOpeningDocumentLink: () => copyLink,
}));

describe('기초재고현황 상세 문서 공유', () => {
  it('passes a shared-link preview renderer to the comments section', () => {
    const item = {
      stockOpeningId: 42,
      openingNo: 'SB-20261209-0001',
      openingDt: '2026-12-09',
      useAt: 'Y',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
      remark: '',
      details: [],
    } as StockOpeningItem;
    render(
      <StockOpeningStatusDetailPanel
        item={item}
        loading={false}
        error=""
        canEdit={false}
        onClose={vi.fn()}
        onView={vi.fn()}
        onEdit={vi.fn()}
      />,
    );

    expect(screen.getByTestId('stock-opening-comment-preview-renderer'))
      .toHaveAttribute('data-renderer', 'function');
  });

  it('keeps the detail loading until the selected opening comments finish loading', () => {
    const item = {
      stockOpeningId: 42,
      openingNo: 'SB-20261209-0001',
      openingDt: '2026-12-09',
      useAt: 'Y',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
      remark: '',
      details: [],
    } as StockOpeningItem;
    render(
      <StockOpeningStatusDetailPanel
        item={item}
        loading={false}
        error=""
        canEdit={false}
        onClose={vi.fn()}
        onView={vi.fn()}
        onEdit={vi.fn()}
      />,
    );

    expect(screen.getByTestId('stock-opening-comment-preview-renderer'))
      .toHaveAttribute('data-settled-callback', 'function');
    expect(screen.getByTestId('stock-opening-post-detail-panel'))
      .toHaveAttribute('data-is-loading', 'true');
    expect(screen.getByTestId('stock-opening-post-detail-panel'))
      .toHaveAttribute('data-keeps-children-mounted', 'true');
    fireEvent.click(screen.getByRole('button', { name: '댓글 로드 완료' }));
    expect(screen.getByTestId('stock-opening-post-detail-panel'))
      .toHaveAttribute('data-is-loading', 'false');
  });

  it('shows the sales-detail menu order and copies the selected opening link', async () => {
    const item = {
      stockOpeningId: 42,
      openingNo: 'SB-20261209-0001',
      openingDt: '2026-12-09',
      useAt: 'Y',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
      remark: '',
      details: [],
    } as StockOpeningItem;
    render(
      <StockOpeningStatusDetailPanel
        item={item}
        loading={false}
        error=""
        canEdit
        onClose={vi.fn()}
        onView={vi.fn()}
        onEdit={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '기초재고 더보기' }));
    const share = await screen.findByRole('menuitem', { name: '문서 공유하기' });
    expect(screen.getByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '수정' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
    fireEvent.click(share);
    expect(copyLink).toHaveBeenCalledWith(42);
  });

  it('matches the sales-order item section with a count badge and a simple table', () => {
    const item = {
      stockOpeningId: 42,
      openingNo: 'SB-20261209-0001',
      openingDt: '2026-12-09',
      useAt: 'Y',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
      remark: '',
      details: [{
        stockOpeningDetailId: 1,
        lineNo: 1,
        materialId: 1,
        materialCode: 'M-1',
        materialName: '품목 1',
        materialSpec: null,
        unit: 'EA',
        warehouseId: 1,
        warehouseName: '창고',
        locationCode: null,
        locationName: null,
        openingQty: 1,
        manufactureDt: null,
        expireDt: null,
        lotNo: null,
        remark: null,
      }],
    } as StockOpeningItem;
    render(
      <StockOpeningStatusDetailPanel
        item={item}
        loading={false}
        error=""
        canEdit={false}
        onClose={vi.fn()}
        onView={vi.fn()}
        onEdit={vi.fn()}
      />,
    );

    const table = screen.getByRole('table', { name: '기초재고 품목 목록' });
    expect(screen.queryByRole('grid', { name: '기초재고 품목 목록' })).not.toBeInTheDocument();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(9);
    expect(within(table).getByText('M-1')).toBeInTheDocument();
    const itemHeading = screen.getByRole('heading', { name: '기초재고 품목' });
    expect(itemHeading).toBeInTheDocument();
    expect(within(itemHeading.parentElement!).getByText('1건')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '기초재고 품목' })).not.toBeInTheDocument();

    const headers = within(table).getAllByRole('columnheader');
    const cells = within(within(table).getAllByRole('row')[1]).getAllByRole('cell');
    const centerAlignedColumns = [0, 6, 7];
    centerAlignedColumns.forEach((columnIndex) => {
      expect(headers[columnIndex]).toHaveClass('MuiTableCell-alignCenter');
      expect(cells[columnIndex]).toHaveClass('MuiTableCell-alignCenter');
    });
    expect(headers[8]).toHaveClass('MuiTableCell-alignRight');
    expect(cells[8]).toHaveClass('MuiTableCell-alignRight');
    [1, 2, 3, 4, 5].forEach((columnIndex) => {
      expect(headers[columnIndex]).not.toHaveClass('MuiTableCell-alignCenter', 'MuiTableCell-alignRight');
      expect(cells[columnIndex]).not.toHaveClass('MuiTableCell-alignCenter', 'MuiTableCell-alignRight');
    });
  });
});

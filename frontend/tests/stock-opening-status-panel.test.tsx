import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StockOpeningStatusDetailPanel } from '../src/pages/stock/opening/status/components/StockOpeningStatusDetailPanel';
import { createStockOpeningStatusColumns } from '../src/pages/stock/opening/status/data/stockOpeningStatusColumns';
import type { StockOpeningItem } from '../src/pages/stock/opening/create/types/stockOpening.types';
import { getDocumentChangeHistory } from '../src/shared/services/changeHistory.service';

vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: vi.fn(async () => ({ items: [], total: 0 })),
}));

const mockedGet = vi.mocked(getDocumentChangeHistory);
const profileImage = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2040%2040'%3E%3Crect%20width='40'%20height='40'%20rx='20'%20fill='%234f46e5'/%3E%3Ccircle%20cx='20'%20cy='15'%20r='7'%20fill='white'/%3E%3Cpath%20d='M7%2039c0-8%206-14%2013-14s13%206%2013%2014'%20fill='white'/%3E%3C/svg%3E";

const item: StockOpeningItem = {
  stockOpeningId: 900,
  openingNo: 'SB-20261205-0001',
  openingDt: '2026-12-01',
  useAt: 'Y',
  remark: '도입 시점 실사',
  createdByName: '홍길동',
  createdByProfileImage: profileImage,
  createdAt: '2026-12-05 09:00:00',
  details: [{
    stockOpeningDetailId: 11, lineNo: 1, materialId: 101, materialCode: 'M-101', materialName: '품목 101',
    materialSpec: null, unit: 'KG', warehouseId: 5, warehouseName: '자재창고', locationCode: 'A-01',
    locationName: '선반 A-01', openingQty: 120.5, manufactureDt: '2026-10-01', expireDt: '2027-10-01',
    lotNo: 'L-001', remark: null,
  }],
};

async function renderPanel(overrides: Partial<StockOpeningItem> = {}, canEdit = true) {
  const handlers = { onClose: vi.fn(), onView: vi.fn(), onEdit: vi.fn() };
  render(
    <StockOpeningStatusDetailPanel item={{ ...item, ...overrides }} loading={false} error="" canEdit={canEdit} {...handlers} />,
  );
  await waitFor(() => {
    expect(screen.queryByRole('status', { name: '기초재고 상세를 불러오는 중입니다.' })).not.toBeInTheDocument();
  });
  return handlers;
}

describe('기초재고현황 상세 패널', () => {
  beforeEach(() => vi.clearAllMocks());

  it('헤더와 상세 행(창고·Location·LOT·수량)을 보여 준다', async () => {
    await renderPanel();
    expect(screen.getByText('문서번호: SB-20261205-0001')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '홍길동' })).toHaveAttribute(
      'src',
      profileImage,
    );
    const table = screen.getByRole('table', { name: '기초재고 품목 목록' });
    expect(screen.queryByRole('grid', { name: '기초재고 품목 목록' })).not.toBeInTheDocument();
    expect(within(table).getByText('자재창고')).toBeInTheDocument();
    expect(within(table).getByText('A-01 선반 A-01')).toBeInTheDocument();
    expect(within(table).getByText('L-001')).toBeInTheDocument();
    expect(within(table).getByText('120.5')).toBeInTheDocument();
    expect(screen.getByText('정상')).toBeInTheDocument();
  });

  it('수정 권한이 있고 취소되지 않은 문서만 수정 메뉴를 보인다', async () => {
    await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: '기초재고 더보기' }));
    expect(screen.getByRole('menuitem', { name: '수정' })).toBeInTheDocument();
  });

  it('수정 권한이 없으면 수정 메뉴가 없다', async () => {
    await renderPanel({}, false);
    fireEvent.click(screen.getByRole('button', { name: '기초재고 더보기' }));
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
  });

  it('이력보기는 STOCK_OPENING 변경 이력 창을 연다', async () => {
    await renderPanel();
    expect(mockedGet).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '기초재고 더보기' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '이력보기' }));
    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('문서번호: SB-20261205-0001')).toBeInTheDocument();
    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('STOCK_OPENING', 900, 1, 20));
  });

  it('취소된 문서는 취소 상태로 표시한다', async () => {
    await renderPanel({ useAt: 'N' });
    expect(screen.getByText('취소')).toBeInTheDocument();
  });
});

describe('기초재고현황 검색 열', () => {
  it('기준일은 필수 기간 조건, 상태는 필수 선택 조건이고 나머지는 검색 조건에서 숨긴다', () => {
    const columns = createStockOpeningStatusColumns();
    const date = columns.find((column) => column.field === 'openingDt');
    const status = columns.find((column) => column.field === 'status');
    expect(date?.search).toMatchObject({ required: true, defaultValue: { from: { type: 'systemDate', offset: { months: -1 } }, to: { type: 'systemDate' } } });
    expect(status?.search).toMatchObject({ required: true, allowEmpty: false });
    const visible = columns.filter((column) => column.search && !('hidden' in column.search && column.search.hidden));
    expect(visible.map((column) => column.field)).toEqual(['openingDt', 'status']);
  });
});

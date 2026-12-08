import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { PurchaseOutboundStatusDetailPanel } from '../src/pages/materials/outbound/status/components/PurchaseOutboundStatusDetailPanel';
import type { PurchaseOutboundRequestItem } from '../src/pages/materials/outbound/request/types/purchaseOutboundRequest.types';
import type { PurchaseOutboundHistoryRow } from '../src/pages/materials/outbound/status/types/purchaseOutboundStatus.types';
import { getDocumentChangeHistory } from '../src/shared/services/changeHistory.service';

vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: vi.fn(async () => ({ items: [], total: 0 })),
}));

const mockedGet = vi.mocked(getDocumentChangeHistory);

const item: PurchaseOutboundRequestItem = {
  purchaseOutboundRequestId: 300,
  requestNo: 'MQ-20261124-0001',
  requestDt: '2026-11-24',
  requesterName: '홍길동',
  requestDeptName: '생산지원팀',
  remark: null,
  createdByName: '홍길동',
  createdAt: '2026-11-24 08:38',
  updatedByName: null,
  updatedAt: null,
  details: [],
};

const history: PurchaseOutboundHistoryRow[] = [
  {
    purchaseOutboundId: 700,
    outboundNo: 'MO-20261125-0001',
    outboundDt: '2026-11-25',
    outbounderName: '김출고',
    status: 'ACTIVE',
    requestLineNo: 1,
    materialCode: 'M-101',
    materialName: '품목 101',
    outboundQty: 4,
    warehouseName: '원자재창고',
    lotNo: 'P2026C40001',
    locationCode: 'A-01',
    remark: null,
  },
  // 재고 연결 이전에 저장된 행(LOT·Location 없음)
  {
    purchaseOutboundId: 701,
    outboundNo: 'MO-20261120-0002',
    outboundDt: '2026-11-20',
    outbounderName: '김출고',
    status: 'ACTIVE',
    requestLineNo: 1,
    materialCode: 'M-101',
    materialName: '품목 101',
    outboundQty: 2,
    warehouseName: '원자재창고',
    lotNo: null,
    locationCode: null,
    remark: null,
  },
];

function renderPanel() {
  return render(
    <PurchaseOutboundStatusDetailPanel
      item={item}
      history={history}
      loading={false}
      error=""
      canEditRequest
      canOpenOutbound
      canEditOutbound
      canceled={false}
      onClose={vi.fn()}
      onViewRequest={vi.fn()}
      onEditRequest={vi.fn()}
      onOpenOutbound={vi.fn()}
    />,
  );
}

describe('출고의뢰·출고 변경 이력', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('이력보기를 누르기 전에는 이력을 조회하지 않는다', () => {
    renderPanel();

    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('출고의뢰 더보기의 이력보기가 의뢰 변경 이력 창을 연다', async () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: '출고의뢰 더보기' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('의뢰번호: MQ-20261124-0001')).toBeInTheDocument();
    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('PURCHASE_OUTBOUND_REQUEST', 300, 1, 20));
  });

  it('출고 이력 표에 LOT번호·Location을 보이고 재고 연결 이전 행은 -로 표시한다', () => {
    renderPanel();

    const table = screen.getByRole('table', { name: '출고 이력 목록' });
    expect(within(table).getByRole('columnheader', { name: 'LOT번호' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Location' })).toBeInTheDocument();
    const [, linked, legacy] = within(table).getAllByRole('row');
    expect(within(linked).getByText('P2026C40001')).toBeInTheDocument();
    expect(within(linked).getByText('A-01')).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: '소비기한' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: '제조일' })).toBeInTheDocument();
    // LOT번호·소비기한·제조일·Location이 모두 비어 있다.
    expect(within(legacy).getAllByText('-')).toHaveLength(4);
  });

  it('출고 이력 행의 이력 버튼이 해당 출고의 변경 이력 창을 연다', async () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'MO-20261125-0001 변경 이력' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('출고번호: MO-20261125-0001')).toBeInTheDocument();
    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('PURCHASE_OUTBOUND', 700, 1, 20));
  });
});

describe('출고의뢰·출고 컬럼명 등록부', () => {
  it('출고의뢰 키를 화면 컬럼명으로 바꾸고 ID 키는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_OUTBOUND_REQUEST', 'details[2].requestQty'))
      .toEqual({ label: '품목 2행 · 요청수량', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND_REQUEST', 'requestNo')).toEqual({ label: '의뢰번호', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND_REQUEST', 'purchaseOutboundRequestId').hidden).toBe(true);
    expect(describeChangePath('PURCHASE_OUTBOUND_REQUEST', 'details[1].purchaseOutboundRequestDetailId').hidden)
      .toBe(true);
  });

  it('출고 키를 화면 컬럼명으로 바꾸고 취소(사용여부)도 보인다', () => {
    expect(describeChangePath('PURCHASE_OUTBOUND', 'details[1].outboundQty'))
      .toEqual({ label: '품목 1행 · 출고수량', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND', 'outbounderName')).toEqual({ label: '출고담당자', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND', 'useAt').hidden).toBe(false);
    expect(describeChangePath('PURCHASE_OUTBOUND', 'purchaseOutboundId').hidden).toBe(true);
  });

  it('출고 LOT·Location 키를 화면 컬럼명으로 바꾸고 LOT ID는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_OUTBOUND', 'details[1].lotNo')).toEqual({ label: '품목 1행 · LOT번호', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND', 'details[2].locationCode'))
      .toEqual({ label: '품목 2행 · Location', hidden: false });
    expect(describeChangePath('PURCHASE_OUTBOUND', 'details[1].lotId').hidden).toBe(true);
  });
});

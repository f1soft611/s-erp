import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseArrivalStatusDetailPanel } from '../src/pages/materials/arrival/status/components/PurchaseArrivalStatusDetailPanel';
import type { PurchaseArrivalItem } from '../src/pages/materials/arrival/create/types/purchaseArrival.types';
import { PurchaseOrderStatusDetailPanel } from '../src/pages/materials/order/status/components/PurchaseOrderStatusDetailPanel';
import type { PurchaseOrderItem } from '../src/pages/materials/order/create/types/purchaseOrder.types';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

const apiGetMock = vi.mocked(apiGet);

const order = {
  purchaseOrderId: 700,
  orderNo: 'PO-20261113-0007',
  orderDt: '2026-11-13',
  supplierName: '테스트 구매처',
  ordererName: '홍길동',
  currencyCode: 'KRW',
  taxType: 'TAXABLE',
  vatIncludedAt: 'N',
  useAt: 'Y',
  details: [],
} as unknown as PurchaseOrderItem;

const arrival = {
  purchaseArrivalId: 800,
  arrivalNo: 'MP-20261116-0001',
  arrivalDt: '2026-11-16',
  supplierName: '테스트 구매처',
  receiverName: '홍길동',
  currencyCode: 'KRW',
  taxType: 'TAXABLE',
  vatIncludedAt: 'N',
  useAt: 'Y',
  details: [],
} as unknown as PurchaseArrivalItem;

function historyResponse(docType: string, docNo: string) {
  return {
    resultList: [{
      changeHistoryId: 7, moduleCd: 'MATERIALS', docType, docTypeNm: null, docId: 1, docNo, actionCd: 'UPDATE',
      changedBy: 'user02', changedByNm: '김변경', changedByLoginId: 'user02', changedAt: '2026-11-13T09:00:00',
      beforeSnapshot: { remark: '긴급' }, afterSnapshot: { remark: '일반' },
    }],
    resultCnt: 1,
  };
}

describe('purchase order change history', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  function renderOrderPanel(canEdit: boolean) {
    return render(
      <MemoryRouter>
        <PurchaseOrderStatusDetailPanel
          item={order}
          loading={false}
          error=""
          canEdit={canEdit}
          onClose={() => undefined}
          onView={() => undefined}
          onEdit={() => undefined}
          onReceiptClose={() => undefined}
          canPrint={false}
          onPrint={() => undefined}
        />
      </MemoryRouter>,
    );
  }

  it('opens the document change history from the 더보기 menu', async () => {
    const historyPath = '/api/v1/system/history/change/documents/PURCHASE_ORDER/700?page=1&size=20';
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve(historyResponse('PURCHASE_ORDER', 'PO-20261113-0007'))
      : Promise.resolve({}));
    renderOrderPanel(true);

    fireEvent.click(screen.getByRole('button', { name: '발주 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('발주번호: PO-20261113-0007')).toBeInTheDocument();
    expect(await within(dialog).findByText('김변경(user02)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '변경 이력' })).not.toBeInTheDocument());
  });

  it('keeps 이력보기 available even when the user cannot edit', async () => {
    renderOrderPanel(false);
    fireEvent.click(screen.getByRole('button', { name: '발주 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
  });
});

describe('purchase arrival change history', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  function renderArrivalPanel(canEdit: boolean) {
    return render(
      <MemoryRouter>
        <PurchaseArrivalStatusDetailPanel
          item={arrival}
          loading={false}
          error=""
          canEdit={canEdit}
          onClose={() => undefined}
          onView={() => undefined}
          onEdit={() => undefined}
        />
      </MemoryRouter>,
    );
  }

  it('opens the document change history from the 더보기 menu', async () => {
    const historyPath = '/api/v1/system/history/change/documents/PURCHASE_ARRIVAL/800?page=1&size=20';
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve(historyResponse('PURCHASE_ARRIVAL', 'MP-20261116-0001'))
      : Promise.resolve({}));
    renderArrivalPanel(true);

    fireEvent.click(screen.getByRole('button', { name: '가입고 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('가입고번호: MP-20261116-0001')).toBeInTheDocument();
    expect(await within(dialog).findByText('김변경(user02)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);
  });

  it('keeps 이력보기 available even when the user cannot edit', async () => {
    renderArrivalPanel(false);
    fireEvent.click(screen.getByRole('button', { name: '가입고 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
  });
});

describe('purchase order·arrival change field labels', () => {
  it('발주 필드를 화면 컬럼명으로 바꾸고 ID는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_ORDER', 'orderNo')).toEqual({ label: '발주번호', hidden: false });
    expect(describeChangePath('PURCHASE_ORDER', 'supplierName').label).toBe('구매처');
    expect(describeChangePath('PURCHASE_ORDER', 'details[2].orderQty').label).toBe('품목 2행 · 발주수량');
    expect(describeChangePath('PURCHASE_ORDER', 'details[1].receiptCloseAt').label).toBe('품목 1행 · 입고대기마감');
    for (const path of ['purchaseOrderId', 'supplierId', 'details[1].materialId', 'details[1].lineNo']) {
      expect(describeChangePath('PURCHASE_ORDER', path).hidden, path).toBe(true);
    }
  });

  it('가입고 필드를 화면 컬럼명으로 바꾸고 ID는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_ARRIVAL', 'arrivalNo')).toEqual({ label: '가입고번호', hidden: false });
    expect(describeChangePath('PURCHASE_ARRIVAL', 'receiverName').label).toBe('담당자');
    expect(describeChangePath('PURCHASE_ARRIVAL', 'details[3].arrivalQty').label).toBe('품목 3행 · 가입고수량');
    expect(describeChangePath('PURCHASE_ARRIVAL', 'details[1].unitPrice').label).toBe('품목 1행 · 가입고단가');
    for (const path of ['purchaseArrivalId', 'supplierId', 'details[1].purchaseOrderDetailId', 'details[1].lineNo']) {
      expect(describeChangePath('PURCHASE_ARRIVAL', path).hidden, path).toBe(true);
    }
  });
});

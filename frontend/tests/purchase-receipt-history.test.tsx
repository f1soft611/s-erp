import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseReceiptStatusDetailPanel } from '../src/pages/materials/receipt/status/components/PurchaseReceiptStatusDetailPanel';
import type { PurchaseReceiptItem } from '../src/pages/materials/receipt/create/types/purchaseReceipt.types';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

const apiGetMock = vi.mocked(apiGet);

const item: PurchaseReceiptItem = {
  purchaseReceiptId: 900,
  receiptNo: 'MI-20261117-0001',
  receiptDt: '2026-11-17',
  supplierName: '한빛식품',
  currencyCode: 'KRW',
  supplyAmt: 5000,
  vatAmt: 500,
  totalAmt: 5500,
  useAt: 'Y',
  details: [],
};

function renderPanel(canEdit = false) {
  return render(
    <MemoryRouter>
      <PurchaseReceiptStatusDetailPanel
        item={item}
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

describe('purchase receipt change history', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  it('offers 이력보기 in the 더보기 menu and opens the document change history', async () => {
    const historyPath = '/api/v1/system/history/change/documents/PURCHASE_RECEIPT/900?page=1&size=20';
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve({
        resultList: [{
          changeHistoryId: 7, moduleCd: 'MATERIALS', docType: 'PURCHASE_RECEIPT', docTypeNm: '입고', docId: 900,
          docNo: 'MI-20261117-0001', actionCd: 'UPDATE', changedBy: 'user02', changedByNm: '김변경',
          changedByLoginId: 'user02',
          changedAt: '2026-11-17T09:00:00', beforeSnapshot: { remark: '긴급' }, afterSnapshot: { remark: '일반' },
        }],
        resultCnt: 1,
      })
      : Promise.resolve({}));
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: '입고 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('입고번호: MI-20261117-0001')).toBeInTheDocument();
    expect(await within(dialog).findByText('김변경(user02)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '변경 이력' })).not.toBeInTheDocument());
  });

  it('keeps 이력보기 available even when the user cannot edit', async () => {
    renderPanel(false);
    fireEvent.click(screen.getByRole('button', { name: '입고 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
  });
});

describe('purchase receipt change field labels', () => {
  it('입고 필드를 화면 컬럼명으로 바꾸고 ID는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_RECEIPT', 'receiptNo')).toEqual({ label: '입고번호', hidden: false });
    expect(describeChangePath('PURCHASE_RECEIPT', 'supplyAmt').label).toBe('공급가액');
    expect(describeChangePath('PURCHASE_RECEIPT', 'useAt').label).toBe('사용여부');
    expect(describeChangePath('PURCHASE_RECEIPT', 'details[2].receiptQty').label).toBe('품목 2행 · 입고수량');
    expect(describeChangePath('PURCHASE_RECEIPT', 'details[1].warehouseName').label).toBe('품목 1행 · 입고창고');
    expect(describeChangePath('PURCHASE_RECEIPT', 'details[1].closingMonth').label).toBe('품목 1행 · 마감월');
    for (const path of ['purchaseReceiptId', 'supplierId', 'details[1].materialId', 'details[1].lineNo',
      'details[1].purchaseArrivalDetailId', 'details[1].warehouseId']) {
      expect(describeChangePath('PURCHASE_RECEIPT', path).hidden, path).toBe(true);
    }
  });
});

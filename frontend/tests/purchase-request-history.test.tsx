import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseRequestStatusDetailPanel } from '../src/pages/materials/request/status/components/PurchaseRequestStatusDetailPanel';
import type { PurchaseRequestItem } from '../src/pages/materials/request/create/types/purchaseRequest.types';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

const apiGetMock = vi.mocked(apiGet);

const item: PurchaseRequestItem = {
  purchaseRequestId: 300,
  requestNo: 'MR-20261112-0001',
  requestDt: '2026-11-12',
  requesterName: '홍길동',
  requestDeptName: '생산지원팀',
  status: 'REQUESTED',
  remark: null,
  createdByName: '홍길동',
  createdAt: '2026-11-12 08:38',
  updatedByName: null,
  updatedAt: null,
  details: [],
};

function renderPanel() {
  return render(
    <MemoryRouter>
      <PurchaseRequestStatusDetailPanel
        item={item}
        loading={false}
        error=""
        canEdit={false}
        onClose={() => undefined}
        onView={() => undefined}
        onEdit={() => undefined}
      />
    </MemoryRouter>,
  );
}

describe('purchase request change history', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  it('offers 이력보기 in the 더보기 menu and opens the document change history', async () => {
    const historyPath = '/api/v1/system/history/change/documents/PURCHASE_REQUEST/300?page=1&size=20';
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve({
        resultList: [{
          changeHistoryId: 7, moduleCd: 'MATERIALS', docType: 'PURCHASE_REQUEST', docTypeNm: '구매요청', docId: 300,
          docNo: 'MR-20261112-0001', actionCd: 'UPDATE', changedBy: 'user02', changedByNm: '김변경',
          changedByLoginId: 'user02',
          changedAt: '2026-11-12T09:00:00', beforeSnapshot: { remark: '긴급' }, afterSnapshot: { remark: '일반' },
        }],
        resultCnt: 1,
      })
      : Promise.resolve({}));
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: '구매요청 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('구매요청번호: MR-20261112-0001')).toBeInTheDocument();
    expect(await within(dialog).findByText('김변경(user02)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '변경 이력' })).not.toBeInTheDocument());
  });

  it('keeps 이력보기 available even when the user cannot edit', async () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: '구매요청 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
  });
});

describe('purchase request·confirm change field labels', () => {
  it('구매요청 필드를 화면 컬럼명으로 바꾸고 ID는 숨긴다', () => {
    expect(describeChangePath('PURCHASE_REQUEST', 'requestNo')).toEqual({ label: '구매요청번호', hidden: false });
    expect(describeChangePath('PURCHASE_REQUEST', 'requestDeptName').label).toBe('요청부서');
    expect(describeChangePath('PURCHASE_REQUEST', 'details[2].requestQty').label).toBe('품목 2행 · 요청수량');
    expect(describeChangePath('PURCHASE_REQUEST', 'details[1].useTypeName').label).toBe('품목 1행 · 사용용도');
    for (const path of ['purchaseRequestId', 'requesterId', 'details[1].materialId', 'details[1].lineNo']) {
      expect(describeChangePath('PURCHASE_REQUEST', path).hidden, path).toBe(true);
    }
  });

  it('구매요청확정 필드를 화면 컬럼명으로 바꾼다', () => {
    expect(describeChangePath('PURCHASE_CONFIRM', 'confirmNo')).toEqual({ label: '확정번호', hidden: false });
    expect(describeChangePath('PURCHASE_CONFIRM', 'useAt').label).toBe('사용여부');
    expect(describeChangePath('PURCHASE_CONFIRM', 'details[#2].confirmQty').label).toBe('품목 2번째 · 확정수량');
    expect(describeChangePath('PURCHASE_CONFIRM', 'details[#1].orderCloseAt').label).toBe('품목 1번째 · 발주대기 마감');
    expect(describeChangePath('PURCHASE_CONFIRM', 'details[#1].supplierName').label).toBe('품목 1번째 · 구매처명');
    for (const path of ['purchaseConfirmId', 'details[#1].warehouseId', 'details[#1].supplierId']) {
      expect(describeChangePath('PURCHASE_CONFIRM', path).hidden, path).toBe(true);
    }
  });
});

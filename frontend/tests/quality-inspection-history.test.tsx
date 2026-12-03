import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QualityInspectionStatusDetailPanel } from '../src/pages/quality/inspect/status/components/QualityInspectionStatusDetailPanel';
import type { QualityInspectionItem } from '../src/pages/quality/inspect/create/types/qualityInspection.types';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

const apiGetMock = vi.mocked(apiGet);

const item: QualityInspectionItem = {
  qualityInspectionId: 950,
  inspectionNo: 'QI-20261117-0001',
  inspectionDt: '2026-11-17',
  inspectorName: '박검사',
  useAt: 'Y',
  status: 'ACTIVE',
  details: [],
};

function renderPanel(canEdit = false) {
  return render(
    <MemoryRouter>
      <QualityInspectionStatusDetailPanel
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

describe('quality inspection change history', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  it('offers 이력보기 in the 더보기 menu and opens the document change history', async () => {
    const historyPath = '/api/v1/system/history/change/documents/QUALITY_INSPECTION/950?page=1&size=20';
    apiGetMock.mockImplementation((path: string) => path === historyPath
      ? Promise.resolve({
        resultList: [{
          changeHistoryId: 8, moduleCd: 'QUALITY', docType: 'QUALITY_INSPECTION', docTypeNm: '수입검사', docId: 950,
          docNo: 'QI-20261117-0001', actionCd: 'CREATE', changedBy: 'user03', changedByNm: '이등록',
          changedByLoginId: 'user03',
          changedAt: '2026-11-17T09:30:00', beforeSnapshot: null, afterSnapshot: { inspectionNo: 'QI-20261117-0001' },
        }],
        resultCnt: 1,
      })
      : Promise.resolve({}));
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: '검사 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '이력보기' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 이력' });
    expect(within(dialog).getByText('검사번호: QI-20261117-0001')).toBeInTheDocument();
    expect(await within(dialog).findByText('이등록(user03)')).toBeInTheDocument();
    expect(apiGetMock).toHaveBeenCalledWith(historyPath);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '변경 이력' })).not.toBeInTheDocument());
  });

  it('keeps 이력보기 available even when the user cannot edit', async () => {
    renderPanel(false);
    fireEvent.click(screen.getByRole('button', { name: '검사 더보기' }));
    expect(await screen.findByRole('menuitem', { name: '자세히보기' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '수정' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '이력보기' })).toBeInTheDocument();
  });
});

describe('quality inspection change field labels', () => {
  it('수입검사 필드를 화면 컬럼명으로 바꾸고 ID는 숨긴다', () => {
    expect(describeChangePath('QUALITY_INSPECTION', 'inspectionNo')).toEqual({ label: '검사번호', hidden: false });
    expect(describeChangePath('QUALITY_INSPECTION', 'inspectorName').label).toBe('검사자');
    expect(describeChangePath('QUALITY_INSPECTION', 'details[2].passQty').label).toBe('품목 2행 · 합격량');
    expect(describeChangePath('QUALITY_INSPECTION', 'details[1].failQty').label).toBe('품목 1행 · 불합격량');
    for (const path of ['qualityInspectionId', 'inspectorId', 'details[1].materialId', 'details[1].lineNo',
      'details[1].purchaseArrivalDetailId']) {
      expect(describeChangePath('QUALITY_INSPECTION', path).hidden, path).toBe(true);
    }
  });
});

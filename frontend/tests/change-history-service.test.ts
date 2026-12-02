import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getChangeHistory } from '../src/pages/settings/system/history/services/changeHistory.service';
import { getDocumentChangeHistory } from '../src/shared/services/changeHistory.service';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn() }));

const queryOf = (call: unknown[]) => new URLSearchParams(String(call[0]).split('?')[1]);

describe('getDocumentChangeHistory 서비스', () => {
  beforeEach(() => vi.clearAllMocks());

  it('문서 종류·ID를 경로에, 페이지·크기를 쿼리에 싣고 resultList/resultCnt를 items/total로 바꾼다', async () => {
    const item = { changeHistoryId: 1 };
    vi.mocked(apiGet).mockResolvedValue({ resultList: [item], resultCnt: '45' } as never);

    const result = await getDocumentChangeHistory('SALES_ORDER', 300, 2, 20);

    const call = vi.mocked(apiGet).mock.calls[0];
    expect(String(call[0]).split('?')[0]).toBe('/api/v1/system/history/change/documents/SALES_ORDER/300');
    expect(Object.fromEntries(queryOf(call))).toEqual({ page: '2', size: '20' });
    expect(result).toEqual({ items: [item], total: 45 });
  });

  it('경로 값은 인코딩하고 빈 응답은 빈 목록으로 바꾼다', async () => {
    vi.mocked(apiGet).mockResolvedValue({} as never);

    const result = await getDocumentChangeHistory('A/B', 1, 1, 20);

    expect(String(vi.mocked(apiGet).mock.calls[0][0])).toContain('/documents/A%2FB/1?');
    expect(result).toEqual({ items: [], total: 0 });
  });
});

describe('getChangeHistory 서비스', () => {
  beforeEach(() => vi.clearAllMocks());

  it('모든 조건을 정해진 파라미터 이름으로 보낸다', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultList: [], resultCnt: 0 } as never);

    await getChangeHistory({
      from: '2026-11-20', to: '2026-11-25', moduleCd: 'SALES', docType: 'SALES_ORDER', actionCd: 'UPDATE',
      keyword: 'SO 1', unpaged: true, recentOnly: false,
      // 예전 호출부가 tenantId 를 실어도 요청에는 절대 실리지 않는다.
      ...({ tenantId: 7 } as object),
    });

    const call = vi.mocked(apiGet).mock.calls[0];
    expect(String(call[0]).split('?')[0]).toBe('/api/v1/system/history/change');
    expect(Object.fromEntries(queryOf(call))).toEqual({
      from: '2026-11-20', to: '2026-11-25', moduleCd: 'SALES', docType: 'SALES_ORDER', actionCd: 'UPDATE',
      keyword: 'SO 1', unpaged: 'true', recentOnly: 'false',
    });
  });

  it('지정하지 않은 선택 조건은 URL에서 뺀다', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultList: [], resultCnt: 0 } as never);

    await getChangeHistory({ from: '2026-11-20', to: '2026-11-25', unpaged: true, recentOnly: true });

    expect([...queryOf(vi.mocked(apiGet).mock.calls[0]).keys()].sort()).toEqual(['from', 'recentOnly', 'to', 'unpaged']);
  });
});

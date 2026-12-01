import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccessHistory } from '../src/pages/settings/system/history/services/accessHistory.service';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn() }));

describe('getAccessHistory 서비스', () => {
  beforeEach(() => vi.clearAllMocks());

  it('모든 조건을 정해진 파라미터 이름으로 보내고 resultList/resultCnt를 items/total로 바꾼다', async () => {
    const item = { accessLogId: 1 };
    vi.mocked(apiGet).mockResolvedValue({ resultList: [item], resultCnt: 45 } as never);
    const result = await getAccessHistory({
      from: '2026-11-20', to: '2026-11-25', eventCd: 'LOGIN_FAIL', keyword: '홍 길', page: 2, size: 20,
      // 예전 호출부가 tenantId 를 실어도 요청에는 절대 실리지 않는다.
      ...({ tenantId: 7 } as object),
    });
    const [url] = vi.mocked(apiGet).mock.calls[0];
    const [path, query] = String(url).split('?');
    expect(path).toBe('/api/v1/system/history/access');
    const params = new URLSearchParams(query);
    expect(Object.fromEntries(params)).toEqual({
      from: '2026-11-20', to: '2026-11-25', eventCd: 'LOGIN_FAIL', keyword: '홍 길', page: '2', size: '20',
    });
    expect(params.has('tenantId')).toBe(false);
    expect(result).toEqual({ items: [item], total: 45 });
  });

  it('지정하지 않은 선택 조건은 URL에서 뺀다', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultList: [], resultCnt: 0 } as never);
    await getAccessHistory({ from: '2026-11-20', to: '2026-11-25', page: 1, size: 20 });
    const params = new URLSearchParams(String(vi.mocked(apiGet).mock.calls[0][0]).split('?')[1]);
    expect([...params.keys()].sort()).toEqual(['from', 'page', 'size', 'to']);
  });

  it('resultCnt가 문자열이어도 숫자로, resultList가 없으면 빈 목록으로 바꾼다', async () => {
    vi.mocked(apiGet).mockResolvedValue({ resultCnt: '12' } as never);
    expect(await getAccessHistory({ from: 'a', to: 'b', page: 1, size: 20 })).toEqual({ items: [], total: 12 });
    vi.mocked(apiGet).mockResolvedValue({} as never);
    expect(await getAccessHistory({ from: 'a', to: 'b', page: 1, size: 20 })).toEqual({ items: [], total: 0 });
  });
});

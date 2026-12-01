import { apiGet, apiPost } from '../../../../../shared/services/apiClient';
import type { AccessHistoryQuery, AccessHistoryResult, AccessLogRow } from '../types/accessHistory.types';

const endpoint = '/api/v1/system/history/access';

export async function getAccessHistory(query: AccessHistoryQuery): Promise<AccessHistoryResult> {
  const params = new URLSearchParams({
    from: query.from,
    to: query.to,
    page: String(query.page),
    size: String(query.size),
  });
  if (query.eventCd) params.set('eventCd', query.eventCd);
  if (query.keyword) params.set('keyword', query.keyword);
  if (query.tenantId !== undefined) params.set('tenantId', String(query.tenantId));
  const data = await apiGet<{ resultList?: AccessLogRow[]; resultCnt?: number | string }>(`${endpoint}?${params.toString()}`);
  return { items: data.resultList ?? [], total: Number(data.resultCnt ?? 0) || 0 };
}

/**
 * 메뉴 진입을 서버에 기록한다. 응답을 기다리지 않으며 모든 오류(네트워크·비2xx·동기 예외)를 삼킨다.
 * apiClient는 전역 토스트를 띄우지 않으므로 호출 실패가 화면에 영향을 주지 않는다.
 */
export function recordMenuOpen(menuUrl: string): void {
  try {
    void Promise.resolve(apiPost(`${endpoint}/menu-open`, { menuUrl })).catch(() => undefined);
  } catch {
    // 이력 기록 실패는 메뉴 사용을 막지 않는다.
  }
}

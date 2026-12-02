import { apiGet } from '../../../../../shared/services/apiClient';
import { toChangeHistoryResult } from '../../../../../shared/services/changeHistory.service';
import type { ChangeHistoryQuery, ChangeHistoryResult } from '../types/changeHistory.types';

const endpoint = '/api/v1/system/history/change';

/** 이력관리 통합 조회. 조회 범위는 서버가 항상 로그인 사용자의 테넌트로 제한한다. */
export async function getChangeHistory(query: ChangeHistoryQuery): Promise<ChangeHistoryResult> {
  const params = new URLSearchParams({
    from: query.from,
    to: query.to,
    unpaged: String(query.unpaged),
    recentOnly: String(query.recentOnly),
  });
  if (query.moduleCd) params.set('moduleCd', query.moduleCd);
  if (query.docType) params.set('docType', query.docType);
  if (query.actionCd) params.set('actionCd', query.actionCd);
  if (query.keyword) params.set('keyword', query.keyword);
  const data = await apiGet<{ resultList?: ChangeHistoryResult['items']; resultCnt?: number | string }>(
    `${endpoint}?${params.toString()}`,
  );
  return toChangeHistoryResult(data);
}

import type { ChangeHistoryResult, ChangeHistoryRow } from '../types/changeHistory';
import { apiGet } from './apiClient';

type ChangeHistoryResponse = { resultList?: ChangeHistoryRow[]; resultCnt?: number | string };

export const toChangeHistoryResult = (data: ChangeHistoryResponse): ChangeHistoryResult => ({
  items: data.resultList ?? [],
  total: Number(data.resultCnt ?? 0) || 0,
});

/**
 * 문서 하나의 업무 변경 이력을 최신순으로 조회한다. 권한은 서버가 해당 문서 메뉴(예: 수주현황)의 READ로 확인하고
 * 조회 범위는 항상 로그인 사용자의 테넌트다.
 */
export async function getDocumentChangeHistory(
  docType: string, docId: number, page: number, size: number,
): Promise<ChangeHistoryResult> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  const data = await apiGet<ChangeHistoryResponse>(
    `/api/v1/system/history/change/documents/${encodeURIComponent(docType)}/${encodeURIComponent(String(docId))}?${params.toString()}`,
  );
  return toChangeHistoryResult(data);
}

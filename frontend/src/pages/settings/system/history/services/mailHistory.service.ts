import { apiGet } from '../../../../../shared/services/apiClient';
import type { MailHistoryQuery, MailHistoryResult, MailHistoryRow } from '../types/mailHistory.types';

const endpoint = '/api/v1/system/mail-history';

export async function getMailHistory(query: MailHistoryQuery): Promise<MailHistoryResult> {
  const params = new URLSearchParams({
    pageIndex: String(query.pageIndex),
    pageUnit: String(query.pageUnit),
  });
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.statusCd) params.set('statusCd', query.statusCd);
  if (query.recipient) params.set('recipient', query.recipient);
  if (query.mailTypeCd) params.set('mailTypeCd', query.mailTypeCd);
  const data = await apiGet<{ resultList?: MailHistoryRow[]; resultCnt?: number | string }>(
    `${endpoint}?${params.toString()}`,
  );
  return { items: data.resultList ?? [], total: Number(data.resultCnt ?? 0) || 0 };
}

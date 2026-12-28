import { apiGet } from '../../../../../shared/services/apiClient';
import type { WorkdayItem } from '../../../../co/master/workday/types/workday.types';

export async function fetchWorkdayMarks(from: string, to: string, signal?: AbortSignal): Promise<WorkdayItem[]> {
  const response = await apiGet<{ items?: WorkdayItem[] }>(
    `/api/v1/co/master/workday/calendar?from=${from}&to=${to}`, signal);
  return Array.isArray(response.items) ? response.items : [];
}

import { apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import { fetchCommonCodeGroups, fetchCommonCodeItems } from '../../common-code/services/commonCodeManagement.service';
import type { WorkdayGenerateRequest, WorkdayItem, WorkdayWeek } from '../types/workday.types';

const BASE_PATH = '/api/v1/co/master/workday';

export async function listWorkdays(year: number): Promise<WorkdayItem[]> {
  const result = await apiGet<{ items?: WorkdayItem[] }>(`${BASE_PATH}?year=${year}`);
  return result.items ?? [];
}

export async function listWeeks(year: number): Promise<WorkdayWeek[]> {
  const result = await apiGet<{ items?: WorkdayWeek[] }>(
    `${BASE_PATH}/weeks?from=${year}-01-01&to=${year}-12-31`,
  );
  return result.items ?? [];
}

export async function saveWorkdays(items: WorkdayItem[]): Promise<void> {
  await apiPut(`${BASE_PATH}/batch`, { items });
}

export async function generateWorkdays(request: WorkdayGenerateRequest): Promise<void> {
  await apiPost(`${BASE_PATH}/generate`, request);
}

export async function refreshHolidays(year: number): Promise<number> {
  const result = await apiPost<{ updatedCount?: number }>(`${BASE_PATH}/refresh-holidays`, { year });
  return result.updatedCount ?? 0;
}

/** 유형 표시명(공통코드 WORKDAY_TYPE, 항목 코드 → 이름). */
export async function fetchWorkdayTypeNames(): Promise<Record<string, string>> {
  const group = (await fetchCommonCodeGroups()).find((row) => row.groupCode === 'WORKDAY_TYPE');
  if (!group) return {};
  const items = await fetchCommonCodeItems(group.id);
  return Object.fromEntries(items.filter((item) => item.useAt === 'Y').map((item) => [item.itemCode, item.itemNm]));
}

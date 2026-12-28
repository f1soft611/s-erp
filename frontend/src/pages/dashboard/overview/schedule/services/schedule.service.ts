import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import type { ScheduleInput, ScheduleList } from '../types/schedule';

const PATH = '/api/v1/groupware/schedules';

export async function fetchSchedules(startDate: string, endDate: string, signal?: AbortSignal): Promise<ScheduleList> {
  const response = await apiGet<{ item?: ScheduleList }>(`${PATH}?startDate=${startDate}&endDate=${endDate}`, signal);
  if (!Array.isArray(response.item?.schedules)) throw new Error('일정 응답을 확인할 수 없습니다.');
  return response.item;
}

export async function saveSchedule(scheduleId: number | null, input: ScheduleInput): Promise<void> {
  await (scheduleId === null ? apiPost(PATH, input) : apiPut(`${PATH}/${scheduleId}`, input));
}

export async function deleteSchedule(scheduleId: number): Promise<void> {
  await apiDelete(`${PATH}/${scheduleId}`);
}

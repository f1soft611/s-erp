import { apiGet, apiPost } from '../../../../shared/services/apiClient';
import type { WorkplaceRow, WorkplaceWorkerRow, WorkplaceWorkerSavePayload } from '../types/workplaceWorker.types';

const invalidWorkplaces = () => new Error('작업장 목록 응답을 확인해 주세요.');
const invalidWorkers = () => new Error('작업자 목록 응답을 확인해 주세요.');

function toWorkplaces(value: unknown): WorkplaceRow[] {
  if (!Array.isArray(value)) throw invalidWorkplaces();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidWorkplaces();
    const row = item as WorkplaceRow;
    if (!(Number(row.groupId) > 0) || typeof row.name !== 'string') throw invalidWorkplaces();
    return { ...row, inactive: Boolean(row.inactive), workerCount: Number(row.workerCount) || 0 };
  });
}

function toWorkers(value: unknown): WorkplaceWorkerRow[] {
  if (!Array.isArray(value)) throw invalidWorkers();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidWorkers();
    const row = item as WorkplaceWorkerRow;
    if (!(Number(row.mapId) > 0) || !(Number(row.userId) > 0)) throw invalidWorkers();
    return { ...row, teamLeader: Boolean(row.teamLeader), sortSeq: Number(row.sortSeq) || 0 };
  });
}

/** 테넌트의 작업장 목록(설정인원 포함)을 이름순으로 조회한다. */
export async function fetchWorkplaces(): Promise<WorkplaceRow[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/pr/workplace-workers/workplaces');
  return toWorkplaces(result.resultList);
}

/** 작업장에 소속된 작업자 목록을 표시 순서대로 조회한다. */
export async function fetchWorkers(groupId: number): Promise<WorkplaceWorkerRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(`/api/v1/pr/workplace-workers/${groupId}/workers`);
  return toWorkers(result.resultList);
}

/** 작업장 하나의 작업자 추가/조장 토글/삭제를 한 번에 저장한다. */
export async function saveWorkers(groupId: number, payload: WorkplaceWorkerSavePayload): Promise<WorkplaceWorkerRow[]> {
  const result = await apiPost<{ resultList?: unknown }>(`/api/v1/pr/workplace-workers/${groupId}/workers/save-batch`, payload);
  return toWorkers(result.resultList);
}

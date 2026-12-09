import { apiDelete, apiGet, apiPost, apiPut } from '../../../../shared/services/apiClient';
import type {
  WorkStandardCreateRequest,
  WorkStandardFormulaRecord,
  WorkStandardHeaderRecord,
  WorkStandardProcessOption,
  WorkStandardRecord,
  WorkStandardReviseRequest,
  WorkStandardUpdateRequest,
} from '../types/workStandard.types';
import type { WorkStandardSearchFilters } from '../types/workStandard.types';

const BASE_PATH = '/api/v1/co/master/work-standard';

function requireRecord<T>(item: T | undefined, label: string): T {
  if (!item || typeof item !== 'object') throw new Error(`${label} 응답을 확인할 수 없습니다.`);
  return item;
}

function requireList<T>(rows: T[] | undefined, label: string): T[] {
  if (!Array.isArray(rows)) throw new Error(`${label} 응답을 확인할 수 없습니다.`);
  return rows;
}

function listPath(filters: WorkStandardSearchFilters): string {
  const query = new URLSearchParams();
  for (const key of ['keyword', 'ingredientName', 'changeType', 'itemKind', 'periodFrom', 'periodTo'] as const) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  query.set('latestOnly', String(filters.latestOnly));
  const search = query.toString();
  return search ? `${BASE_PATH}?${search}` : BASE_PATH;
}

export async function listWorkStandards(
  filters: WorkStandardSearchFilters,
): Promise<WorkStandardHeaderRecord[]> {
  const result = await apiGet<{ resultList?: WorkStandardHeaderRecord[] }>(listPath(filters));
  return requireList(result.resultList, '작업표준서 목록');
}

export async function listProcessOptions(): Promise<WorkStandardProcessOption[]> {
  const result = await apiGet<{ resultList?: WorkStandardProcessOption[] }>(
    `${BASE_PATH}/process-options`,
  );
  return requireList(result.resultList, '작업표준서 공정 옵션');
}

/** 원료의 최신 리비전 작업표준서 배합비(반제품 하위 행 표시용, 읽기 전용). 작업표준서가 없으면 빈 목록. */
export async function getSemiFormula(materialId: number): Promise<WorkStandardFormulaRecord[]> {
  const result = await apiGet<{ resultList?: WorkStandardFormulaRecord[] }>(
    `${BASE_PATH}/semi-formula?materialId=${materialId}`,
  );
  return requireList(result.resultList, '반제품 배합비');
}

export async function getWorkStandard(workStandardId: number): Promise<WorkStandardRecord> {
  const result = await apiGet<{ item?: WorkStandardRecord }>(`${BASE_PATH}/${workStandardId}`);
  return requireRecord(result.item, '작업표준서 상세');
}

export async function createWorkStandard(
  request: WorkStandardCreateRequest,
): Promise<WorkStandardRecord> {
  const result = await apiPost<{ item?: WorkStandardRecord }>(BASE_PATH, request);
  return requireRecord(result.item, '작업표준서 등록');
}

export async function updateWorkStandard(
  workStandardId: number,
  request: WorkStandardUpdateRequest,
): Promise<WorkStandardRecord> {
  const result = await apiPut<{ item?: WorkStandardRecord }>(
    `${BASE_PATH}/${workStandardId}`,
    request,
  );
  return requireRecord(result.item, '작업표준서 수정');
}

/** 버전 갱신: 기준 Revision에서 새 Revision을 만든다. 응답은 새 Revision의 aggregate다. */
export async function reviseWorkStandard(
  workStandardId: number,
  request: WorkStandardReviseRequest,
): Promise<WorkStandardRecord> {
  const result = await apiPost<{ item?: WorkStandardRecord }>(
    `${BASE_PATH}/${workStandardId}/revisions`,
    request,
  );
  return requireRecord(result.item, '작업표준서 버전 갱신');
}

export async function deleteWorkStandard(workStandardId: number): Promise<void> {
  await apiDelete<{ item?: { workStandardId: number } }>(`${BASE_PATH}/${workStandardId}`);
}

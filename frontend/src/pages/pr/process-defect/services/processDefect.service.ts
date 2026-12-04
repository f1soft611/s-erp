import { apiGet, apiPost } from '../../../../shared/services/apiClient';
import type {
  DefectItemChanges, DefectItemRow, DefectProcessRow, ProcessDefectLinkRow, ProcessDefectLinkSavePayload, UnitOption,
} from '../types/processDefect.types';

const invalidDefectItems = () => new Error('불량항목 목록 응답을 확인해 주세요.');
const invalidProcesses = () => new Error('공정 목록 응답을 확인해 주세요.');
const invalidLinks = () => new Error('연결된 불량항목 응답을 확인해 주세요.');
const invalidUnits = () => new Error('단위 목록 응답을 확인해 주세요.');

function toDefectItems(value: unknown): DefectItemRow[] {
  if (!Array.isArray(value)) throw invalidDefectItems();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidDefectItems();
    const row = item as DefectItemRow;
    if (typeof row.id !== 'string' || typeof row.name !== 'string') throw invalidDefectItems();
    return {
      ...row,
      useAt: row.useAt === 'N' ? 'N' : 'Y',
      sortOrder: Number(row.sortOrder) || 0,
      linkedProcessCount: Number(row.linkedProcessCount) || 0,
    };
  });
}

function toProcesses(value: unknown): DefectProcessRow[] {
  if (!Array.isArray(value)) throw invalidProcesses();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidProcesses();
    const row = item as DefectProcessRow;
    if (!(Number(row.processId) > 0) || typeof row.name !== 'string') throw invalidProcesses();
    return { ...row, inactive: Boolean(row.inactive), linkedDefectItemCount: Number(row.linkedDefectItemCount) || 0 };
  });
}

function toLinks(value: unknown): ProcessDefectLinkRow[] {
  if (!Array.isArray(value)) throw invalidLinks();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidLinks();
    const row = item as ProcessDefectLinkRow;
    if (!(Number(row.mapId) > 0) || !(Number(row.defectItemId) > 0)) throw invalidLinks();
    return { ...row, sortSeq: Number(row.sortSeq) || 0 };
  });
}

function toUnits(value: unknown): UnitOption[] {
  if (!Array.isArray(value)) throw invalidUnits();
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalidUnits();
    const row = item as UnitOption;
    if (typeof row.itemCode !== 'string' || typeof row.itemNm !== 'string') throw invalidUnits();
    return row;
  });
}

/** 불량항목 마스터 목록(연결된 공정 수 포함)을 조회한다. */
export async function fetchDefectItems(): Promise<DefectItemRow[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/pr/process-defects/defect-items');
  return toDefectItems(result.resultList);
}

/** 불량항목 마스터 신규/수정/삭제를 한 번에 저장한다. */
export async function saveDefectItems(changes: DefectItemChanges): Promise<DefectItemRow[]> {
  const result = await apiPost<{ resultList?: unknown }>('/api/v1/pr/process-defects/defect-items/save-batch', changes);
  return toDefectItems(result.resultList);
}

/** 불량항목 단위 콤보에 쓰는 ITEM_UNIT 공통코드 선택지를 조회한다. */
export async function fetchUnits(): Promise<UnitOption[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/pr/process-defects/units');
  return toUnits(result.resultList);
}

/** 테넌트의 공정 목록(연결된 불량항목 수 포함)을 조회한다. */
export async function fetchProcesses(): Promise<DefectProcessRow[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/pr/process-defects/processes');
  return toProcesses(result.resultList);
}

/** 공정에 연결된 불량항목 목록을 표시 순서대로 조회한다. */
export async function fetchProcessDefectItems(processId: number): Promise<ProcessDefectLinkRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(`/api/v1/pr/process-defects/${processId}/defect-items`);
  return toLinks(result.resultList);
}

/** 공정 하나의 불량항목 연결 추가/삭제를 한 번에 저장한다. */
export async function saveProcessDefectItems(
  processId: number, payload: ProcessDefectLinkSavePayload,
): Promise<ProcessDefectLinkRow[]> {
  const result = await apiPost<{ resultList?: unknown }>(
    `/api/v1/pr/process-defects/${processId}/defect-items/save-batch`, payload,
  );
  return toLinks(result.resultList);
}

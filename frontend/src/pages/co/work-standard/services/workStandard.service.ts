import { fetchMaterials } from '../../master/materials/services/materialManagement.service';
import type {
  MasterPickerOption,
  MasterPickerSearch,
} from '../../../../shared/components/master-picker/masterPicker.types';
import {
  buildMaterialsById,
  SAMPLE_MATERIALS,
  SAMPLE_WORK_STANDARDS,
} from '../data/workStandard.data';
import type {
  WorkStandardGroupSource,
  WorkStandardItem,
  WorkStandardMaterialInfo,
  WorkStandardSavePayload,
  WorkStandardSearchFilters,
  WorkStandardStatusRow,
} from '../types/workStandard.types';
import {
  classifyItem,
  closePreviousEndDate,
  hasNewerGroupRevision,
  ITEM_KIND_LABELS,
  nextRevision,
  pickSelfProcessRows,
  resolveGroupRevision,
} from './workStandardRules';
import { fetchProcesses } from '../../../pr/process/services/processManagement.service';
import type { ProcessRow } from '../../../pr/process/types/processManagement.types';

const CURRENT_USER = '현재 사용자';

function cloneItem(item: WorkStandardItem): WorkStandardItem {
  return structuredClone(item);
}

/** 백엔드 API 연결 전까지 메모리에 보관하는 작업표준서. 새로고침하면 초기 예시 데이터로 돌아간다. */
let store: WorkStandardItem[] = SAMPLE_WORK_STANDARDS.map(cloneItem);
let nextId = 1000;

export function resetWorkStandardMock(): void {
  store = SAMPLE_WORK_STANDARDS.map(cloneItem);
  nextId = 1000;
}

function now(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function latestRevisionOf(materialId: number): WorkStandardItem | null {
  const sameMaterial = store.filter((item) => item.materialId === materialId);
  if (!sameMaterial.length) return null;
  return sameMaterial.reduce((latest, item) => (item.revision > latest.revision ? item : latest));
}

function latestGroupRevision(groupMaterialId: number | null): number {
  return groupMaterialId === null ? 0 : (latestRevisionOf(groupMaterialId)?.revision ?? 0);
}

export function filterWorkStandards(
  items: WorkStandardItem[],
  filters: WorkStandardSearchFilters,
): WorkStandardItem[] {
  const keyword = filters.keyword.trim().toLowerCase();
  const latestByMaterial = new Map<number, number>();
  items.forEach((item) => {
    if (item.materialId === null) return;
    latestByMaterial.set(item.materialId, Math.max(latestByMaterial.get(item.materialId) ?? 0, item.revision));
  });
  return items.filter((item) => {
    if (filters.latestOnly && item.materialId !== null && latestByMaterial.get(item.materialId) !== item.revision) {
      return false;
    }
    if (filters.changeType && item.changeType !== filters.changeType) return false;
    if (filters.itemKind && item.itemKind !== filters.itemKind) return false;
    if (filters.periodFrom && item.applyStartDt < filters.periodFrom) return false;
    if (filters.periodTo && item.applyStartDt > filters.periodTo) return false;
    if (!keyword) return true;
    return [item.materialCode, item.materialName, item.managementNo]
      .some((value) => value.toLowerCase().includes(keyword));
  });
}

export function toWorkStandardStatusRow(item: WorkStandardItem): WorkStandardStatusRow {
  return {
    workStandardId: item.workStandardId,
    managementNo: item.managementNo,
    materialCode: item.materialCode,
    materialName: item.materialName,
    itemKind: item.itemKind,
    itemKindLabel: ITEM_KIND_LABELS[item.itemKind],
    revision: item.revision,
    changeType: item.changeType,
    applyStartDt: item.applyStartDt,
    applyEndDt: item.applyEndDt,
    establishedDt: item.establishedDt,
    revisedDt: item.revisedDt,
    productionManager: item.productionManager,
    createdBy: item.createdBy,
    createdAt: item.createdAt,
    groupNewer:
      item.itemKind === 'child' &&
      hasNewerGroupRevision(item.groupRevision, latestGroupRevision(item.groupMaterialId)),
  };
}

/** 백엔드 API 연결 전까지 메모리 데이터를 조회 결과로 반환한다. */
export async function searchWorkStandards(
  filters: WorkStandardSearchFilters,
): Promise<WorkStandardStatusRow[]> {
  return filterWorkStandards(store, filters).map(toWorkStandardStatusRow);
}

export async function getWorkStandard(workStandardId: number): Promise<WorkStandardItem> {
  const item = store.find((candidate) => candidate.workStandardId === workStandardId);
  if (!item) throw new Error('작업표준서를 찾을 수 없습니다.');
  return cloneItem(item);
}

/** 품목의 최신 Revision 작업표준서. 없으면 null. 등록 화면에서 개정 여부를 판단한다. */
export async function findLatestWorkStandardByMaterial(
  materialId: number,
): Promise<WorkStandardItem | null> {
  const latest = latestRevisionOf(materialId);
  return latest ? cloneItem(latest) : null;
}

export async function getWorkStandardMaterialInfo(
  materialId: number,
): Promise<WorkStandardMaterialInfo | null> {
  return SAMPLE_MATERIALS.find((material) => material.materialId === materialId) ?? null;
}

/** 품규 화면에 합쳐 보여 줄 품군 작업표준서. revision을 주면 그 Revision, 없으면 최신을 반환한다. */
export async function getWorkStandardGroupSource(
  groupMaterialId: number,
  revision: number | null,
): Promise<WorkStandardGroupSource | null> {
  const candidates = store.filter((item) => item.materialId === groupMaterialId);
  if (!candidates.length) return null;
  const latest = candidates.reduce((max, item) => (item.revision > max.revision ? item : max));
  const target = revision === null ? latest : (candidates.find((item) => item.revision === revision) ?? latest);
  return {
    workStandardId: target.workStandardId,
    materialId: groupMaterialId,
    materialName: target.materialName,
    revision: target.revision,
    latestRevision: latest.revision,
    processRows: structuredClone(target.processRows),
    formulaRows: structuredClone(target.formulaRows),
  };
}

export async function saveWorkStandard(payload: WorkStandardSavePayload): Promise<WorkStandardItem> {
  const { header } = payload;
  if (header.materialId === null) throw new Error('품목을 선택해 주세요.');
  const materials = buildMaterialsById();
  const material = materials.get(header.materialId);
  if (!material) throw new Error('품목 정보를 찾을 수 없습니다.');
  const itemKind = classifyItem(material, materials);
  const groupMaterialId = itemKind === 'child' ? material.parentMaterialId : null;
  const groupLatest = latestGroupRevision(groupMaterialId);

  const content = {
    processRows: pickSelfProcessRows(payload.processRows).map((row) => ({ ...row })),
    // 품규는 배합비를 저장하지 않는다. 품군 배합비를 참조로만 표시한다.
    formulaRows: itemKind === 'child' ? [] : payload.formulaRows.map((row) => ({ ...row })),
    subMaterialRows: payload.subMaterialRows.map((row) => ({ ...row })),
    setProductRows: payload.setProductRows.map((row) => ({ ...row })),
  };

  if (payload.mode === 'edit') {
    const index = store.findIndex((item) => item.workStandardId === payload.workStandardId);
    if (index < 0) throw new Error('작업표준서를 찾을 수 없습니다.');
    const current = store[index];
    const updated: WorkStandardItem = {
      ...current,
      ...header,
      revision: current.revision,
      materialId: current.materialId,
      materialCode: current.materialCode,
      materialName: current.materialName,
      itemKind: current.itemKind,
      ...content,
      updatedBy: CURRENT_USER,
      updatedAt: now(),
    };
    store[index] = updated;
    return cloneItem(updated);
  }

  const sameMaterial = store.filter((item) => item.materialId === header.materialId);
  const previous = latestRevisionOf(header.materialId);
  const revision = nextRevision(sameMaterial);
  if (previous) {
    previous.applyEndDt = closePreviousEndDate(header.applyStartDt);
  }
  const created: WorkStandardItem = {
    ...header,
    revision,
    workStandardId: nextId++,
    itemKind,
    groupMaterialId,
    groupRevision: itemKind === 'child' && groupLatest > 0 ? resolveGroupRevision(groupLatest) : null,
    ...content,
    establishedDt: previous ? previous.establishedDt : header.establishedDt,
    createdBy: CURRENT_USER,
    createdAt: now(),
    updatedBy: CURRENT_USER,
    updatedAt: now(),
  };
  store.push(created);
  return cloneItem(created);
}

export async function deleteWorkStandard(workStandardId: number): Promise<void> {
  const index = store.findIndex((item) => item.workStandardId === workStandardId);
  if (index < 0) throw new Error('작업표준서를 찾을 수 없습니다.');
  store.splice(index, 1);
}

/** 작업표준서 대상 품목 선택. parent_at 반영 전까지 예시 품목만 반환한다. */
export const searchWorkStandardTargetItems: MasterPickerSearch = async (keyword) => {
  const text = keyword.trim().toLowerCase();
  const materials = buildMaterialsById();
  return SAMPLE_MATERIALS.filter(
    (material) =>
      !text ||
      material.materialCode.toLowerCase().includes(text) ||
      material.materialName.toLowerCase().includes(text),
  ).map((material): MasterPickerOption => ({
    id: material.materialId,
    code: material.materialCode,
    name: material.materialName,
    details: [
      { label: '품목규격', value: material.spec },
      { label: '품목계정', value: material.itemAccount },
      { label: '구분', value: ITEM_KIND_LABELS[classifyItem(material, materials)] },
    ],
  }));
};

/** 배합비·부재료·셋트제품의 원료 선택. 품목관리의 실제 품목을 조회한다. */
export const searchWorkStandardMaterials: MasterPickerSearch = async (keyword) => {
  const materials = await fetchMaterials({ keyword });
  return materials.map((material): MasterPickerOption => {
    const details = (
      [
        ['품목규격', material.materialSpec],
        ['단위', material.unit],
        ['품목계정', material.materialTypeCode],
      ] as [string, string | null | undefined][]
    )
      .filter(([, value]) => typeof value === 'string' && value.trim())
      .map(([label, value]) => ({ label, value: String(value).trim() }));
    return {
      id: Number(material.materialId),
      code: String(material.materialCode ?? ''),
      name: String(material.materialName ?? ''),
      ...(details.length ? { details } : {}),
    };
  });
};

/** 공정절차 추가용 공정 트리. 공정관리에 등록된 작업장과 연결된 공정을 조회한다. */
export async function searchWorkStandardProcessTree(): Promise<ProcessRow[]> {
  return (await fetchProcesses()).filter((row) => !row.inactive);
}

import { fetchMaterials } from '../../master/materials/services/materialManagement.service';
import type {
  MasterPickerOption,
  MasterPickerSearch,
} from '../../../../shared/components/master-picker/masterPicker.types';
import type {
  WorkStandardGroupSource,
  WorkStandardFormulaRecord,
  WorkStandardFormulaRow,
  WorkStandardHeader,
  WorkStandardHeaderRecord,
  WorkStandardItem,
  WorkStandardMaterialInfo,
  WorkStandardProcessOption,
  WorkStandardProcessRecord,
  WorkStandardProcessRow,
  WorkStandardRevisePayload,
  WorkStandardSavePayload,
  WorkStandardSaveRequest,
  WorkStandardSearchFilters,
  WorkStandardStatusRow,
  WorkStandardTimestamp,
  WorkStandardUpdateRequest,
} from '../types/workStandard.types';
import { BOM_TYPE_PURCHASE, MATERIAL_ACCOUNT_LABELS, NEW_CHANGE_TYPE_CODE } from '../data/workStandard.data';
import {
  CHANGE_REASON_MAX_LENGTH,
  classifyItem,
  hasNewerGroupRevision,
  ITEM_KIND_LABELS,
  MANAGEMENT_NO_REQUIRED_MESSAGE,
  normalizeInputOrder,
  pickSelfProcessRows,
  pruneInputLinks,
  validateInputOrder,
} from './workStandardRules';
import {
  createWorkStandard as createWorkStandardApi,
  deleteWorkStandard as deleteWorkStandardApi,
  getSemiFormula as getSemiFormulaApi,
  getWorkStandard as getWorkStandardApi,
  listProcessOptions,
  listWorkStandards,
  reviseWorkStandard as reviseWorkStandardApi,
  updateWorkStandard as updateWorkStandardApi,
} from './workStandardApi';
import type { ProcessRow } from '../../../pr/process/types/processManagement.types';

const API_FILTER_DEFAULTS: WorkStandardSearchFilters = { keyword: '', latestOnly: true };

function isPositiveId(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isSafeInteger(value) && value > 0;
}

function toMaterialInfo(material: Awaited<ReturnType<typeof fetchMaterials>>[number]): WorkStandardMaterialInfo {
  const itemAccount =
    material.materialTypeCode === 'PRODUCT' ? '제품' :
      material.materialTypeCode === 'SEMI' ? '반제품' : '원료';
  return {
    materialId: Number(material.materialId),
    materialCode: material.materialCode,
    materialName: material.materialName,
    spec: material.materialSpec,
    itemAccount,
    parentAt: material.parentAt === 'Y',
    parentMaterialId: material.parentMaterialId == null ? null : Number(material.parentMaterialId),
    materialDivisionCode: material.materialDivisionCode ?? '',
  };
}

function mapHeader(header: WorkStandardHeaderRecord): WorkStandardHeader {
  return {
    materialId: header.materialId,
    materialCode: header.materialCode,
    materialName: header.materialName,
    spec: header.materialSpec ?? '',
    itemAccount: '',
    materialDivisionCode: header.materialDivisionCode ?? '',
    revision: header.revision,
    changeType: header.changeTypeName ?? header.changeTypeCode,
    changeTypeCode: header.changeTypeCode,
    changeTypeCodes: header.changeTypeCodes ?? undefined,
    workStandardNo: header.workStandardNo ?? '',
    managementNo: header.managementNo ?? '',
    changeReason: header.changeReason ?? '',
    applyStartDt: header.applyStartDt,
    applyEndDt: header.applyEndDt ?? '',
    establishedDt: header.establishedDt ?? '',
    revisedDt: header.revisedDt ?? '',
    productionManager: header.productionManagerName ?? '',
    researcher: header.researcherName ?? '',
    salesManager: header.salesManagerName ?? '',
    productionManagerId: header.productionManagerId,
    researcherId: header.researcherId,
    salesManagerId: header.salesManagerId,
  };
}

function mapProcessRow(
  row: WorkStandardProcessRecord | WorkStandardProcessOption,
  index = 0,
): WorkStandardProcessRow {
  if ('processDetailId' in row) {
    return {
      rowId: String(row.processDetailId),
      processDetailId: row.processDetailId,
      source: 'self',
      processMapId: row.processMapId,
      processId: row.processId,
      groupId: row.groupId,
      groupName: row.groupName,
      processGroup: row.groupName,
      processName: row.processName,
      // 연결의 기준은 배합비 상세 ID(= 배합비 행 rowId)이고, inputMaterials는 서버가 만든 표시값이다.
      inputFormulaRowIds: (row.inputFormulaDetailIds ?? []).map(String),
      inputMaterials: row.inputMaterials ?? '',
      processImage: row.processImage ?? null,
      description: row.description,
      important: row.important,
      tempFrom: row.tempFrom,
      tempTo: row.tempTo,
      tempTol: row.tempTol,
      durationFrom: row.durationFrom,
      durationTo: row.durationTo,
      durationTol: row.durationTol,
      rpmFrom: row.rpmFrom,
      rpmTo: row.rpmTo,
      rpmTol: row.rpmTol,
      filterTool: row.filterTool,
      filterValue: row.filterValue,
      filterUnit: row.filterUnit,
      remark: row.remark,
    };
  }
  return {
    rowId: `process-option-${row.processMapId}-${index}`,
    source: 'self',
    processMapId: row.processMapId,
    processId: row.processId,
    groupId: row.groupId,
    groupName: row.groupName,
    processGroup: row.groupName,
    processName: row.processName,
    inputFormulaRowIds: [],
    inputMaterials: '',
    description: '',
    important: false,
    tempFrom: 0,
    tempTo: 0,
    tempTol: 0,
    durationFrom: 0,
    durationTo: 0,
    durationTol: 0,
    rpmFrom: 0,
    rpmTo: 0,
    rpmTol: 0,
    filterTool: '',
    filterValue: 0,
    filterUnit: '',
    remark: '',
  };
}

function mapFormulaRow(row: WorkStandardFormulaRecord): WorkStandardItem['formulaRows'][number] {
  return {
    rowId: String(row.formulaDetailId),
    formulaDetailId: row.formulaDetailId,
    inputOrder: row.inputOrder,
    materialId: row.materialId,
    materialCode: row.materialCode,
    materialName: row.materialName,
    spec: row.materialSpec ?? '',
    unit: row.unit ?? '',
    contentWeight: row.contentWeight ?? null,
    contentPercent: row.contentPercent,
    contentWeight: row.contentWeight,
    // 예전에 저장된 빈 값은 기본값(구매품)으로 보여 준다. 저장하면 PURCHASE가 저장된다.
    bomType: row.bomType?.trim() ? row.bomType : BOM_TYPE_PURCHASE,
    materialDissolving: row.materialDissolving,
  };
}

function mapWorkStandard(record: Awaited<ReturnType<typeof getWorkStandardApi>>): WorkStandardItem {
  const header = mapHeader(record.header);
  const changeTypeCodes = record.changeTypeCodes
    ?? record.header.changeTypeCodes
    ?? (header.changeTypeCode ? [header.changeTypeCode] : []);
  return {
    ...header,
    changeTypeCodes,
    workStandardId: record.header.workStandardId,
    itemKind: record.header.itemKind,
    groupMaterialId: record.header.groupMaterialId,
    groupRevision: record.header.groupRevision,
    processRows: record.processRows.map((row, index) => mapProcessRow(row, index)),
    formulaRows: record.formulaRows.map(mapFormulaRow),
    subMaterialRows: record.subMaterialRows.map((row) => ({
      rowId: String(row.subMaterialDetailId),
      subMaterialDetailId: row.subMaterialDetailId,
      materialId: row.materialId,
      materialCode: row.materialCode,
      materialName: row.materialName,
      unit: row.unit ?? '',
      requiredQty: row.requiredQty,
      consumeProcess: row.consumeProcess,
      bomType: row.bomType,
    })),
    setProductRows: record.setProductRows.map((row) => ({
      rowId: String(row.setProductDetailId),
      setProductDetailId: row.setProductDetailId,
      materialId: row.materialId,
      materialCode: row.materialCode,
      materialName: row.materialName,
      qty: row.qty,
      unit: row.unit ?? '',
      consumeProcess: row.consumeProcess ?? '',
      bomType: row.bomType ?? '',
      remark: row.remark,
    })),
    createdBy: String(record.header.createdBy ?? ''),
    createdByName: record.header.createdByName ?? undefined,
    createdByProfileImage: record.header.createdByProfileImage ?? null,
    createdByLoginCode: record.header.createdByLoginCode ?? undefined,
    createdAt: record.header.createdAt ?? '',
    updatedBy: String(record.header.updatedBy ?? ''),
    updatedByName: record.header.updatedByName ?? undefined,
    updatedByLoginCode: record.header.updatedByLoginCode ?? undefined,
    updatedAt: record.header.updatedAt ?? '',
  };
}

function mapGroupSource(
  source: Awaited<ReturnType<typeof getWorkStandardApi>>['groupSource'],
): WorkStandardGroupSource | null {
  if (!source) return null;
  return {
    workStandardId: source.workStandardId,
    materialId: source.materialId,
    materialName: source.materialName,
    revision: source.revision,
    latestRevision: source.latestRevision,
    processRows: source.processRows.map((row, index) => mapProcessRow(row, index)),
    formulaRows: source.formulaRows.map(mapFormulaRow),
  };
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
    const ingredient = filters.ingredientName?.trim().toLowerCase();
    if (ingredient && !item.formulaRows.some((row) => row.materialName.toLowerCase().includes(ingredient))) return false;
    if (!keyword) return true;
    return [item.materialCode, item.materialName, item.workStandardNo, item.managementNo]
      .some((value) => value.toLowerCase().includes(keyword));
  });
}

export function toWorkStandardStatusRow(item: WorkStandardItem): WorkStandardStatusRow {
  return {
    workStandardId: item.workStandardId,
    workStandardNo: item.workStandardNo,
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
    groupNewer: false,
  };
}

export async function searchWorkStandards(
  filters: WorkStandardSearchFilters,
): Promise<WorkStandardStatusRow[]> {
  const records = await listWorkStandards(filters);
  const revisionRecords = records.some(
    (record) => record.itemKind === 'child' && record.groupMaterialId !== null,
  )
    ? await listWorkStandards({ ...API_FILTER_DEFAULTS, latestOnly: false })
    : records;
  const latestRevisionByMaterial = new Map<number, number>();
  revisionRecords.forEach((record) => {
    latestRevisionByMaterial.set(
      record.materialId,
      Math.max(latestRevisionByMaterial.get(record.materialId) ?? 0, record.revision),
    );
  });
  return records.map((record) => {
    const header = mapHeader(record);
    return {
      workStandardId: record.workStandardId,
      workStandardNo: header.workStandardNo,
      managementNo: header.managementNo,
      materialCode: record.materialCode,
      materialName: record.materialName,
      itemKind: record.itemKind,
      itemKindLabel: ITEM_KIND_LABELS[record.itemKind],
      revision: record.revision,
      changeType: header.changeType,
      applyStartDt: record.applyStartDt,
      applyEndDt: record.applyEndDt ?? '',
      establishedDt: record.establishedDt ?? '',
      revisedDt: record.revisedDt ?? '',
      productionManager: header.productionManager,
      createdBy: String(record.createdBy ?? ''),
      createdAt: record.createdAt ?? '',
      groupNewer:
        record.itemKind === 'child' &&
        hasNewerGroupRevision(
          record.groupRevision,
          record.groupMaterialId === null ? 0 : latestRevisionByMaterial.get(record.groupMaterialId) ?? 0,
        ),
    };
  });
}

export async function getWorkStandard(workStandardId: number): Promise<WorkStandardItem> {
  return mapWorkStandard(await getWorkStandardApi(workStandardId));
}

/** 반제품 원료의 최신 리비전 배합비를 읽기 전용 하위 행으로 읽어 온다. 저장하지 않는다. */
export async function fetchSemiFormula(materialId: number): Promise<WorkStandardFormulaRow[]> {
  if (!isPositiveId(materialId)) throw new Error('반제품 원료를 선택해 주세요.');
  const rows = await getSemiFormulaApi(materialId);
  return rows.map((row) => ({ ...mapFormulaRow(row), readOnly: true }));
}

/** The documented list/detail endpoints provide the latest item; no revision-specific route is assumed. */
export async function findLatestWorkStandardByMaterial(
  materialId: number,
): Promise<WorkStandardItem | null> {
  const rows = await listWorkStandards({ ...API_FILTER_DEFAULTS, latestOnly: false });
  const latest = rows
    .filter((row) => row.materialId === materialId)
    .reduce<WorkStandardHeaderRecord | null>(
      (current, row) => current === null || row.revision > current.revision ? row : current,
      null,
    );
  return latest ? getWorkStandard(latest.workStandardId) : null;
}

export async function getWorkStandardMaterialInfo(
  materialId: number,
): Promise<WorkStandardMaterialInfo | null> {
  const materials = await fetchMaterials();
  const material = materials.find((row) => Number(row.materialId) === materialId);
  return material ? toMaterialInfo(material) : null;
}

/** Resolve a group source only through the supported list and aggregate detail operations. */
export async function getWorkStandardGroupSource(
  groupMaterialId: number,
  revision: number | null,
): Promise<WorkStandardGroupSource | null> {
  const rows = await listWorkStandards({ ...API_FILTER_DEFAULTS, latestOnly: false });
  const candidates = rows.filter((row) => row.materialId === groupMaterialId);
  if (!candidates.length) return null;
  const selected = revision === null
    ? candidates.reduce((latest, row) => row.revision > latest.revision ? row : latest)
    : candidates.find((row) => row.revision === revision);
  if (!selected) return null;
  const aggregate = await getWorkStandardApi(selected.workStandardId);
  const latestRevision = candidates.reduce(
    (latest, row) => Math.max(latest, row.revision),
    0,
  );
  return mapGroupSource(aggregate.groupSource ?? {
    workStandardId: aggregate.header.workStandardId,
    materialId: aggregate.header.materialId,
    materialName: aggregate.header.materialName,
    revision: aggregate.header.revision,
    latestRevision,
    processRows: aggregate.processRows,
    formulaRows: aggregate.formulaRows,
  });
}

function optionalDate(value: string): string | null {
  return value.trim() ? value : null;
}

function optionalId(value: number | null | undefined, label: string): number | null {
  if (value == null) return null;
  if (!isPositiveId(value)) throw new Error(`${label} ID를 확인해 주세요.`);
  return value;
}

function toSaveRequest(payload: WorkStandardSavePayload): WorkStandardSaveRequest {
  const header = payload.header;
  if (!isPositiveId(header.materialId)) throw new Error('품목을 선택해 주세요.');
  const managementNo = (header.managementNo ?? '').trim();
  if (!managementNo) throw new Error(MANAGEMENT_NO_REQUIRED_MESSAGE);
  if (!header.changeTypeCode?.trim()) throw new Error('변경구분 코드를 선택해 주세요.');
  // 품규는 자체 배합이 없고, 반제품 하위(읽기 전용) 행은 저장하지 않는다. 최상위 행만 보낸다.
  const ownFormulaRows = payload.itemKind === 'child' ? [] : payload.formulaRows.filter((row) => !row.readOnly);

  const base = {
    materialId: header.materialId,
    managementNo,
    changeType: header.changeTypeCode,
    applyStartDt: header.applyStartDt,
    applyEndDt: optionalDate(header.applyEndDt),
    establishedDt: optionalDate(header.establishedDt),
    revisedDt: optionalDate(header.revisedDt),
    productionManagerId: optionalId(header.productionManagerId, '생산책임자'),
    researcherId: optionalId(header.researcherId, '담당연구원'),
    salesManagerId: optionalId(header.salesManagerId, '영업담당자'),
    processRows: pruneInputLinks(pickSelfProcessRows(payload.processRows), ownFormulaRows).map((row) => {
      if (!isPositiveId(row.processMapId)) throw new Error('공정 연결 ID를 선택해 주세요.');
      const processDetailId = payload.mode === 'edit'
        ? optionalId(row.processDetailId, '공정 상세')
        : null;
      return {
        ...(processDetailId === null ? {} : { processDetailId }),
        processMapId: row.processMapId,
        inputFormulaKeys: payload.itemKind === 'child' ? [] : row.inputFormulaRowIds,
        description: row.description,
        important: row.important,
        tempFrom: row.tempFrom,
        tempTo: row.tempTo,
        tempTol: row.tempTol,
        durationFrom: row.durationFrom,
        durationTo: row.durationTo,
        durationTol: row.durationTol,
        rpmFrom: row.rpmFrom,
        rpmTo: row.rpmTo,
        rpmTol: row.rpmTol,
        filterTool: row.filterTool,
        filterValue: row.filterValue,
        filterUnit: row.filterUnit,
        remark: row.remark,
      };
    }),
    formulaRows: ownFormulaRows.map((row, index) => {
      if (!isPositiveId(row.materialId)) throw new Error('배합비 품목을 선택해 주세요.');
      const inputOrder = normalizeInputOrder(row.inputOrder);
      if (!inputOrder) throw new Error(`배합비 ${index + 1}행의 투입순서를 입력해 주세요.`);
      const inputOrderMessage = validateInputOrder(inputOrder);
      if (inputOrderMessage) throw new Error(`배합비 ${index + 1}행: ${inputOrderMessage}`);
      const formulaDetailId = payload.mode === 'edit'
        ? optionalId(row.formulaDetailId, '배합비 상세')
        : null;
      const contentPercent = Number(row.contentPercent);
      if (row.contentWeight === null || row.contentWeight === undefined
          || !Number.isFinite(row.contentWeight) || row.contentWeight < 0) {
        throw new Error(`배합비 ${index + 1}행의 중량을 입력해 주세요.`);
      }
      if (!Number.isFinite(contentPercent) || contentPercent < 0 || contentPercent > 100) {
        throw new Error(`배합비 ${index + 1}행의 함량은 0 이상 100 이하여야 합니다.`);
      }
      const contentWeight = row.contentWeight === null || row.contentWeight === undefined
        ? null
        : Number(row.contentWeight);
      if (contentWeight !== null && (!Number.isFinite(contentWeight) || contentWeight <= 0)) {
        throw new Error(`배합비 ${index + 1}행의 중량은 0보다 커야 합니다.`);
      }
      return {
        ...(formulaDetailId === null ? {} : { formulaDetailId }),
        clientKey: row.rowId,
        inputOrder,
        materialId: row.materialId,
        contentWeight: row.contentWeight,
        contentPercent,
        contentWeight,
        bomType: row.bomType.trim() || BOM_TYPE_PURCHASE,
        materialDissolving: row.materialDissolving,
      };
    }),
    subMaterialRows: payload.subMaterialRows.flatMap((row) => {
      const hasValues = row.requiredQty !== 0 || row.consumeProcess.trim() !== '' || row.bomType.trim() !== '';
      if (!row.materialId && !hasValues) return [];
      if (!isPositiveId(row.materialId)) throw new Error('부재료 품목을 선택해 주세요.');
      const subMaterialDetailId = payload.mode === 'edit'
        ? optionalId(row.subMaterialDetailId, '부재료 상세')
        : null;
      return [{
        ...(subMaterialDetailId === null ? {} : { subMaterialDetailId }),
        materialId: row.materialId,
        requiredQty: row.requiredQty,
        consumeProcess: row.consumeProcess,
        bomType: row.bomType,
      }];
    }),
    setProductRows: payload.setProductRows.flatMap((row) => {
      const hasValues = row.qty !== 0 || row.consumeProcess.trim() !== '' || row.bomType.trim() !== ''
        || row.remark.trim() !== '';
      if (!row.materialId && !hasValues) return [];
      if (!isPositiveId(row.materialId)) throw new Error('셋트제품 품목을 선택해 주세요.');
      const setProductDetailId = payload.mode === 'edit'
        ? optionalId(row.setProductDetailId, '셋트제품 상세')
        : null;
      return [{
        ...(setProductDetailId === null ? {} : { setProductDetailId }),
        materialId: row.materialId,
        qty: row.qty,
        consumeProcess: row.consumeProcess,
        bomType: row.bomType,
        remark: row.remark,
      }];
    }),
  };

  if (payload.mode === 'edit') {
    if (!isPositiveId(payload.workStandardId)) throw new Error('작업표준서 ID를 확인해 주세요.');
    if (!payload.expectedUpdatedAt) throw new Error('수정 기준 시각(expectedUpdatedAt)이 필요합니다.');
    return { ...base, expectedUpdatedAt: payload.expectedUpdatedAt as WorkStandardTimestamp };
  }
  return base;
}

export async function saveWorkStandard(payload: WorkStandardSavePayload): Promise<WorkStandardItem> {
  const request = toSaveRequest(payload);
  const saved = payload.mode === 'edit'
    ? await updateWorkStandardApi(payload.workStandardId as number, request as Extract<WorkStandardSaveRequest, { expectedUpdatedAt: string }>)
    : await createWorkStandardApi(request as Exclude<WorkStandardSaveRequest, { expectedUpdatedAt: string }>);
  return mapWorkStandard(saved);
}

/**
 * 버전 갱신. 현재 화면 내용을 기준 Revision의 수정 요청 형태로 만들고, 변경구분·변경사유를 더해
 * 새 Revision 생성 API로 보낸다. 신규등록(NEW)은 버전 갱신의 변경구분으로 쓸 수 없다.
 */
export async function reviseWorkStandard(
  workStandardId: number,
  payload: WorkStandardRevisePayload,
): Promise<WorkStandardItem> {
  const changeTypeCodes = Array.from(new Set(payload.changeTypeCodes.map((code) => code.trim()).filter(Boolean)));
  if (
    changeTypeCodes.length === 0
    || changeTypeCodes.some((code) => code.toUpperCase() === NEW_CHANGE_TYPE_CODE)
  ) {
    throw new Error('버전 갱신의 변경구분을 선택해 주세요.');
  }
  const changeReason = payload.changeReason.trim();
  if (changeReason.length > CHANGE_REASON_MAX_LENGTH) {
    throw new Error(`변경사유는 ${CHANGE_REASON_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  const request = toSaveRequest({
    ...payload,
    mode: 'edit',
    workStandardId,
    header: { ...payload.header, changeTypeCode: changeTypeCodes[0] },
  }) as WorkStandardUpdateRequest;
  const revised = await reviseWorkStandardApi(workStandardId, {
    ...request,
    changeType: changeTypeCodes[0],
    changeTypeCodes,
    changeReason,
  });
  return mapWorkStandard(revised);
}

export async function deleteWorkStandard(workStandardId: number): Promise<void> {
  await deleteWorkStandardApi(workStandardId);
}

/** Work-standard item lookup uses the existing material master API, not sample fixture data. */
export const searchWorkStandardTargetItems: MasterPickerSearch = async (keyword) => {
  const materials = await fetchMaterials({ keyword });
  const infos = materials.map(toMaterialInfo);
  const byId = new Map(infos.map((material) => [material.materialId, material]));
  return infos.map((material): MasterPickerOption => ({
    id: material.materialId,
    code: material.materialCode,
    name: material.materialName,
    details: [
      { label: '품목규격', value: material.spec },
      { label: '품목계정', value: material.itemAccount },
      { label: '구분', value: ITEM_KIND_LABELS[classifyItem(material, byId)] },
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
        ['품목계정', MATERIAL_ACCOUNT_LABELS[String(material.materialTypeCode ?? '').trim()] ?? material.materialTypeCode],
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

/** Convert supported process mapping options into the existing picker tree row contract. */
export function getWorkStandardProcessOptions(): Promise<WorkStandardProcessOption[]> {
  return listProcessOptions();
}

export async function searchWorkStandardProcessTree(): Promise<ProcessRow[]> {
  const options = await listProcessOptions();
  const groups = new Map<number, ProcessRow>();
  const processes = options.map((option: WorkStandardProcessOption) => {
    const groupId = `g:${option.groupId}`;
    if (!groups.has(option.groupId)) {
      groups.set(option.groupId, {
        id: groupId,
        parentId: null,
        code: String(option.groupId),
        processId: null,
        name: option.groupName,
        description: '',
        image: '',
        inactive: false,
        productionOutsource: false,
        purchaseOutsource: false,
        inspection: false,
        packing: false,
        stockManagement: false,
        previousStockOut: false,
        finalProcess: false,
        plannedEquipment: false,
        actualEquipmentRequired: false,
      });
    }
    return {
      id: `m:${option.processMapId}`,
      parentId: groupId,
      code: String(option.processId),
      processId: option.processId,
      name: option.processName,
      description: '',
      image: '',
      inactive: false,
      productionOutsource: false,
      purchaseOutsource: false,
      inspection: false,
      packing: false,
      stockManagement: false,
      previousStockOut: false,
      finalProcess: false,
      plannedEquipment: false,
      actualEquipmentRequired: false,
    };
  });
  return [...groups.values(), ...processes];
}

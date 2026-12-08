import { apiGet, apiPost } from '../../../../../shared/services/apiClient';
import { normalizeClassificationId } from '../../classification/services/classification.service';
import { GridSaveReconciliationError, resolveSavedGridRows, type F1GridSavedRow } from '../../../../../shared/components/f1-grid';
import {
  emptyMaterialPayload, expiryStatuses, materialTextFields, materialUseAts,
  type ExpiryStatus, type MaterialBatchPayload, type MaterialFilters,
  type MaterialOption, type MaterialPayload, type MaterialRow, type MaterialUseAt,
} from '../types/materialManagement.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireExpiryStatus(value: unknown): ExpiryStatus {
  const status = expiryStatuses.find((candidate) => candidate === value);
  if (!status) throw new Error('소비기한기준은 NONE/DAY/MONTH/YEAR 중 하나여야 합니다.');
  return status;
}

function requireUseAt(value: unknown): MaterialUseAt {
  if (value == null || value === '') return 'Y';
  const useAt = materialUseAts.find((candidate) => candidate === value);
  if (!useAt) throw new Error('사용 여부는 Y 또는 N이어야 합니다.');
  return useAt;
}

function optionalPositiveId(value: unknown, label: string): number | null {
  if (value == null || value === '') return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`${label} ID를 확인해 주세요.`);
  return id;
}

function numeric(value: unknown, label: string, integer = false): number | null {
  if (value == null || value === '') return null;
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      (typeof value === 'string' && !value.trim())) {
    throw new Error(`${label} 숫자를 확인해 주세요.`);
  }
  const result = Number(value);
  if (!Number.isFinite(result) || (integer && !Number.isSafeInteger(result))) {
    throw new Error(`${label} ${integer ? '정수' : '숫자'}를 확인해 주세요.`);
  }
  return result;
}

export function toMaterialPayload(row: MaterialPayload, isNew: boolean): MaterialPayload {
  const payload = emptyMaterialPayload();
  for (const definition of materialTextFields) {
    const text = row[definition.field].trim();
    if ([...text].length > definition.max) {
      throw new Error(`${definition.label}은 ${definition.max}자 이하로 입력해 주세요.`);
    }
    payload[definition.field] = text;
  }
  if (!payload.materialName) throw new Error('품목명은 필수입니다.');
  if (!payload.materialTypeCode) throw new Error('품목계정코드는 필수입니다.');
  if (!isNew && !payload.materialCode) throw new Error('수정 시 품목코드를 입력해 주세요.');
  payload.materialWeight = numeric(row.materialWeight, '단위중량');
  payload.pkgWeight = numeric(row.pkgWeight, 'PKG중량');
  payload.pkgQty = numeric(row.pkgQty, 'PKG수량');
  payload.plateQty = numeric(row.plateQty, '판당수량');
  for (const [label, value] of [
    ['단위중량', payload.materialWeight], ['PKG중량', payload.pkgWeight], ['PKG수량', payload.pkgQty], ['판당수량', payload.plateQty],
  ] as const) {
    if (value !== null && value < 0) throw new Error(`${label}은 0 이상이어야 합니다.`);
  }
  if ((payload.pkgWeight === null) !== (payload.pkgQty === null)) throw new Error('PKG중량과 PKG수량은 함께 입력해 주세요.');
  if (payload.pkgWeight !== null && !(payload.materialWeight !== null && payload.materialWeight > 0)) {
    throw new Error('PKG중량·PKG수량은 단위중량을 먼저 입력해야 합니다.');
  }
  payload.itemClsId = normalizeClassificationId(row.itemClsId);
  payload.parentMaterialId = optionalPositiveId(row.parentMaterialId, '품군');
  payload.useAt = requireUseAt(row.useAt);
  payload.safeInvoice = numeric(row.safeInvoice, '안전재고');
  payload.expiryedStatus = requireExpiryStatus(row.expiryedStatus);
  payload.expiryedCount = numeric(row.expiryedCount, '소비기한 숫자', true);
  if (payload.expiryedStatus === 'NONE' && payload.expiryedCount !== null) {
    throw new Error('소비기한 기준이 없음이면 숫자를 비워 주세요.');
  }
  if (payload.expiryedStatus !== 'NONE' && payload.expiryedCount === null) {
    throw new Error('소비기한 숫자를 입력해 주세요.');
  }
  if (
    payload.expiryedCount !== null &&
    (payload.expiryedCount < 1 || payload.expiryedCount > 2147483647)
  ) {
    throw new Error('소비기한 숫자는 1~2147483647의 정수여야 합니다.');
  }
  return payload;
}

function positiveId(value: unknown): number {
  const id = numeric(value, '품목 ID', true);
  if (id == null || id <= 0) throw new Error('품목 ID 응답을 확인할 수 없습니다.');
  return id;
}

export function normalizeMaterialRow(source: Record<string, unknown>): MaterialRow {
  const row: MaterialRow = { ...emptyMaterialPayload(), materialId: positiveId(source.materialId) };
  for (const { field } of materialTextFields) {
    const value = source[field];
    if (value != null && typeof value !== 'string') throw new Error(`품목 ${field} 응답을 확인할 수 없습니다.`);
    row[field] = value ?? '';
  }
  row.materialWeight = numeric(source.materialWeight, '단위중량');
  row.pkgWeight = numeric(source.pkgWeight, 'PKG중량');
  row.pkgQty = numeric(source.pkgQty, 'PKG수량');
  row.plateQty = numeric(source.plateQty, '판당수량');
  row.itemClsId = normalizeClassificationId(source.itemClsId);
  if (source.itemClsPath != null && typeof source.itemClsPath !== 'string') {
    throw new Error('품목분류 경로 응답을 확인할 수 없습니다.');
  }
  row.itemClsPath = source.itemClsPath ?? '';
  row.parentMaterialId = optionalPositiveId(source.parentMaterialId, '품군');
  row.useAt = requireUseAt(source.useAt);
  for (const field of ['parentMaterialCode', 'parentMaterialName'] as const) {
    const value = source[field];
    if (value != null && typeof value !== 'string') throw new Error(`품목 ${field} 응답을 확인할 수 없습니다.`);
    row[field] = value ?? '';
  }
  row.customerName = typeof source.customerName === 'string' ? source.customerName : '';
  row.materialModelName = typeof source.materialModelName === 'string' ? source.materialModelName : '';
  row.childCount = numeric(source.childCount, '품규 수', true) ?? 0;
  row.setComponentCount = numeric(source.setComponentCount, '셋트 구성 제품 수', true) ?? 0;
  row.parentAt = source.parentAt === 'Y' ? 'Y' : 'N';
  row.contextOnly = source.contextOnly === true;
  const imageCount = Number(source.imageCount);
  row.imageCount = Number.isSafeInteger(imageCount) && imageCount > 0 ? imageCount : 0;
  row.safeInvoice = numeric(source.safeInvoice, '안전재고');
  row.expiryedCount = numeric(source.expiryedCount, '소비기한계산숫자', true);
  row.expiryedStatus = requireExpiryStatus(source.expiryedStatus);
  if (source.tenantId != null) row.tenantId = positiveId(source.tenantId);
  for (const field of ['createdBy', 'createdAt', 'updatedBy', 'updatedAt'] as const) {
    if (source[field] != null) row[field] = String(source[field]);
  }
  return row;
}

function rowsFromResponse(value: unknown): MaterialRow[] {
  if (!Array.isArray(value) || !value.every(isRecord)) throw new Error('품목 목록 응답을 확인할 수 없습니다.');
  return value.map(normalizeMaterialRow);
}

export async function fetchMaterials(filters: MaterialFilters = {}): Promise<MaterialRow[]> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value?.trim()) query.set(key, value.trim());
  });
  const result = await apiGet<{ resultList?: unknown }>(
    `/api/v1/co/master/materials${query.size ? `?${query}` : ''}`,
  );
  return rowsFromResponse(result.resultList);
}

export async function fetchMaterialOptions(): Promise<MaterialOption[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/co/master/materials/options');
  if (!Array.isArray(result.resultList)) throw new Error('품목 공통코드 응답을 확인할 수 없습니다.');
  return result.resultList.map((item: unknown) => {
    if (!isRecord(item) || typeof item.groupCode !== 'string' ||
        typeof item.itemCode !== 'string' || typeof item.itemName !== 'string') {
      throw new Error('품목 공통코드 항목을 확인할 수 없습니다.');
    }
    return { groupCode: item.groupCode, itemCode: item.itemCode, itemName: item.itemName };
  });
}

export async function saveMaterialBatch(payload: MaterialBatchPayload): Promise<MaterialRow[]> {
  const result = await apiPost<{ item?: { materials?: unknown } }>(
    '/api/v1/co/master/materials/save-batch', payload,
  );
  return rowsFromResponse(result.item?.materials);
}

export async function saveMaterialRows(
  payload: MaterialBatchPayload,
  requested: MaterialRow[],
): Promise<F1GridSavedRow<MaterialRow>[]> {
  const result = await apiPost<{ item?: { materials?: unknown; rowIdMappings?: unknown } }>(
    '/api/v1/co/master/materials/save-batch', payload,
  );
  try {
    return resolveSavedGridRows(requested, rowsFromResponse(result.item?.materials), result.item?.rowIdMappings, 'materialId');
  } catch (cause) {
    throw new GridSaveReconciliationError(cause);
  }
}

import { apiGet } from './apiClient';
import type { WarehouseFilters, WarehouseRow } from '../types/warehouse';

type ApiRow = Record<string, unknown>;

function isApiRow(value: unknown): value is ApiRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown, fieldName: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`창고 ${fieldName} 응답을 확인할 수 없습니다.`);
  }
  return parsed;
}

function toNullableNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toText(value: unknown): string {
  return value == null ? '' : String(value);
}

function toYn(value: unknown, fieldName: string): 'Y' | 'N' {
  if (value !== 'Y' && value !== 'N') {
    throw new Error(`창고 ${fieldName} 응답을 확인할 수 없습니다.`);
  }
  return value;
}

export function normalizeWarehouseRow(source: ApiRow): WarehouseRow {
  return {
    warehouseId: toNumber(source.warehouseId, 'ID'),
    tenantId: source.tenantId == null ? undefined : toNumber(source.tenantId, '테넌트 ID'),
    warehouseCode: toText(source.warehouseCode),
    warehouseName: toText(source.warehouseName),
    warehouseType: toText(source.warehouseType),
    deleteLockAt: toYn(source.deleteLockAt, '삭제불가여부'),
    disuseAt: toYn(source.disuseAt, '불용창고여부'),
    useAt: toYn(source.useAt, '사용여부'),
    stockQtyDispAt: toYn(source.stockQtyDispAt, '현재고표시여부'),
    stockIoAt: toYn(source.stockIoAt, '수불처리여부'),
    safetyStockAlertAt: toYn(source.safetyStockAlertAt, '안전재고미달알림여부'),
    stockDefaultAt: toYn(source.stockDefaultAt, '재고현황기본조회여부'),
    plantId: toNullableNumber(source.plantId),
    customerId: toNullableNumber(source.customerId),
    managerUserId: toNullableNumber(source.managerUserId),
    managerUserName: toText(source.managerUserName),
    departmentId: toNullableNumber(source.departmentId),
    departmentName: toText(source.departmentName),
    telNo: toText(source.telNo),
    faxNo: toText(source.faxNo),
    address: toText(source.address),
    remark: toText(source.remark),
    createdBy: source.createdBy == null ? undefined : toNumber(source.createdBy, '등록자 ID'),
    createdAt: source.createdAt == null ? undefined : String(source.createdAt),
    updatedBy: source.updatedBy == null ? undefined : toNumber(source.updatedBy, '수정자 ID'),
    updatedAt: source.updatedAt == null ? undefined : String(source.updatedAt),
  };
}

export async function fetchWarehouses(filters: WarehouseFilters = {}): Promise<WarehouseRow[]> {
  const query = new URLSearchParams();
  if (filters.keyword?.trim()) query.set('keyword', filters.keyword.trim());
  if (filters.warehouseType?.trim()) query.set('warehouseType', filters.warehouseType.trim());
  if (filters.disuseAt) query.set('disuseAt', filters.disuseAt);
  if (filters.useAt) query.set('useAt', filters.useAt);
  const queryString = query.toString();
  const result = await apiGet<{ resultList?: unknown }>(
    `/api/v1/co/master/warehouses${queryString ? `?${queryString}` : ''}`,
  );
  if (!Array.isArray(result.resultList) || !result.resultList.every(isApiRow)) {
    throw new Error('창고 목록 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map(normalizeWarehouseRow);
}

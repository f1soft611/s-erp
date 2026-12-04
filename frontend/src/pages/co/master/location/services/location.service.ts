import { apiGet, apiPost } from '../../../../../shared/services/apiClient';
import { fetchWarehouses } from '../../warehouse/services/warehouseManagement.service';
import type {
  LocationFilters,
  LocationMaterialRow,
  LocationMaterialSavePayload,
  LocationRow,
  LocationSavePayload,
  LocationSaveResult,
  LocationWarehouseOption,
} from '../types/location.types';

const LOCATION_PATH = '/api/v1/co/master/locations';

type ApiRow = Record<string, unknown>;

function isApiRow(value: unknown): value is ApiRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toId(value: unknown, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error(`${label} 응답을 확인할 수 없습니다.`);
  return parsed;
}

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toCount(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function toText(value: unknown): string {
  return value == null ? '' : String(value);
}

function toYn(value: unknown, label: string): 'Y' | 'N' {
  if (value !== 'Y' && value !== 'N') throw new Error(`Location ${label} 응답을 확인할 수 없습니다.`);
  return value;
}

export function normalizeLocationRow(source: ApiRow): LocationRow {
  return {
    locationId: toId(source.locationId, 'Location ID'),
    warehouseId: toId(source.warehouseId, '창고 ID'),
    locationCode: toText(source.locationCode),
    locationName: toText(source.locationName),
    systemAt: toYn(source.systemAt, '미지정 여부'),
    useAt: toYn(source.useAt, '사용여부'),
    sortOrder: toNumber(source.sortOrder),
    remark: toText(source.remark),
    materialCount: toCount(source.materialCount),
    stockQty: toNumber(source.stockQty),
    updatedAt: toText(source.updatedAt),
  };
}

export function normalizeLocationMaterialRow(source: ApiRow): LocationMaterialRow {
  return {
    locationMaterialId: toId(source.locationMaterialId, '품목 지정 ID'),
    materialId: toId(source.materialId, '품목 ID'),
    materialCode: toText(source.materialCode),
    materialName: toText(source.materialName),
    materialSpec: toText(source.materialSpec),
    unit: toText(source.unit),
    defaultAt: source.defaultAt === 'Y' ? 'Y' : 'N',
    otherLocations: toText(source.otherLocations),
  };
}

function rowsOf<T>(value: unknown, label: string, normalize: (row: ApiRow) => T): T[] {
  if (!Array.isArray(value) || !value.every(isApiRow)) throw new Error(`${label} 응답을 확인할 수 없습니다.`);
  return value.map(normalize);
}

/** 검색 영역의 창고 목록. 사용 중인 창고만 쓴다. */
export async function fetchLocationWarehouses(): Promise<LocationWarehouseOption[]> {
  const warehouses = await fetchWarehouses({ useAt: 'Y' });
  return warehouses.map((warehouse) => ({
    warehouseId: Number(warehouse.warehouseId),
    warehouseCode: warehouse.warehouseCode,
    warehouseName: warehouse.warehouseName,
  }));
}

export function buildLocationQuery(filters: LocationFilters): string {
  const query = new URLSearchParams();
  query.set('warehouseId', String(filters.warehouseId));
  if (filters.keyword?.trim()) query.set('keyword', filters.keyword.trim());
  if (filters.useAt) query.set('useAt', filters.useAt);
  return `?${query.toString()}`;
}

/** 창고의 Location 목록. 미지정 시스템 행이 맨 위에 온다. */
export async function fetchLocations(filters: LocationFilters): Promise<LocationRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(`${LOCATION_PATH}${buildLocationQuery(filters)}`);
  return rowsOf(result.resultList, 'Location 목록', normalizeLocationRow);
}

/** Location 일괄 저장. 참조가 있는 삭제 요청은 서버가 미사용으로 바꾸고 `disabledCount`로 알려 준다. */
export async function saveLocations(payload: LocationSavePayload): Promise<LocationSaveResult> {
  const result = await apiPost<{ item?: unknown }>(`${LOCATION_PATH}/save-batch`, payload);
  const item = result.item;
  if (!isApiRow(item)) throw new Error('Location 저장 응답을 확인할 수 없습니다.');
  return {
    createdCount: toCount(item.createdCount),
    updatedCount: toCount(item.updatedCount),
    deletedCount: toCount(item.deletedCount),
    disabledCount: toCount(item.disabledCount),
    items: item.items == null ? [] : rowsOf(item.items, 'Location 저장', normalizeLocationRow),
  };
}

export async function fetchLocationMaterials(locationId: number): Promise<LocationMaterialRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(`${LOCATION_PATH}/${locationId}/materials`);
  return rowsOf(result.resultList, '지정 품목 목록', normalizeLocationMaterialRow);
}

/** 품목 지정 일괄 저장. 기본 위치로 저장하면 서버가 같은 품목+창고의 다른 기본 위치를 해제한다. */
export async function saveLocationMaterials(
  locationId: number,
  payload: LocationMaterialSavePayload,
): Promise<LocationMaterialRow[]> {
  const result = await apiPost<{ item?: unknown }>(`${LOCATION_PATH}/${locationId}/materials/save-batch`, payload);
  const item = result.item;
  if (!isApiRow(item)) throw new Error('지정 품목 저장 응답을 확인할 수 없습니다.');
  return rowsOf(item.items, '지정 품목 저장', normalizeLocationMaterialRow);
}

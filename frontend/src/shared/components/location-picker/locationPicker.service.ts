import { apiGet } from '../../services/apiClient';
import {
  UNASSIGNED_LOCATION_NAME,
  type LocationDefault,
  type LocationDefaultsResult,
  type LocationPickerFilters,
  type LocationPickerRow,
} from './locationPicker.types';

const LOCATION_PATH = '/api/v1/co/master/locations';

function text(value: unknown): string {
  return value == null ? '' : String(value);
}

function yesNo(value: unknown): 'Y' | 'N' {
  return value === 'Y' ? 'Y' : 'N';
}

function positiveId(value: unknown, label: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`기본 위치 ${label} 응답을 확인할 수 없습니다.`);
  return id;
}

/**
 * 위치 표시 문구. 미지정(빈 코드)이면 "미지정", 그 외에는 "코드 이름"이다.
 * `nameOnly`이면 이름만 보여 준다(저장된 입고 조회 화면).
 */
export function formatLocationLabel(
  locationCode: string | null | undefined,
  locationName: string | null | undefined,
  nameOnly = false,
): string {
  const code = (locationCode ?? '').trim();
  if (!code) return UNASSIGNED_LOCATION_NAME;
  const name = (locationName ?? '').trim();
  if (nameOnly) return name || code;
  return name ? `${code} ${name}` : code;
}

/** 구분: 이 품목의 기본 위치는 "기본", 그 밖에 지정된 위치는 "지정", 지정되지 않은 위치는 빈칸. */
export function locationKindLabel(row: Pick<LocationPickerRow, 'assignedAt' | 'defaultAt'>): string {
  if (row.defaultAt === 'Y') return '기본';
  return row.assignedAt === 'Y' ? '지정' : '';
}

export function normalizePickerLocation(source: Record<string, unknown>): LocationPickerRow {
  const locationCode = text(source.locationCode).trim();
  if (!locationCode) throw new Error('위치 코드 응답을 확인할 수 없습니다.');
  return {
    locationCode,
    locationName: text(source.locationName),
    assignedAt: yesNo(source.assignedAt),
    defaultAt: yesNo(source.defaultAt),
  };
}

/** 조회 조건을 쿼리 문자열로 만든다(빈 조건은 보내지 않는다). */
export function buildLocationPickerQuery(filters: LocationPickerFilters): string {
  const query = new URLSearchParams();
  query.set('warehouseId', String(filters.warehouseId));
  if (filters.materialId != null) query.set('materialId', String(filters.materialId));
  if (filters.keyword.trim()) query.set('keyword', filters.keyword.trim());
  return `?${query.toString()}`;
}

/**
 * 위치 선택 도움창용 Location을 조회한다(`GET /api/v1/co/master/locations/picker`).
 * 사용 중 Location만 오고 미지정 행은 없다. 순서는 서버 정렬(기본 → 지정 → 지정 안 됨)을 그대로 쓴다.
 */
export async function fetchPickerLocations(
  filters: LocationPickerFilters,
  signal?: AbortSignal,
): Promise<LocationPickerRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(
    `${LOCATION_PATH}/picker${buildLocationPickerQuery(filters)}`,
    signal,
  );
  if (!Array.isArray(result.resultList)) throw new Error('위치 목록 응답을 확인할 수 없습니다.');
  return result.resultList.map((row: Record<string, unknown>) => normalizePickerLocation(row));
}

/**
 * WMS 사용 여부와 품목+창고별 기본 위치를 한 번에 조회한다(`GET /api/v1/co/master/locations/defaults`).
 * 품목이 없으면 `materialIds`를 보내지 않으며 이때 기본 위치는 빈 배열이다.
 */
export async function fetchLocationDefaults(
  materialIds: Array<number | null | undefined>,
  signal?: AbortSignal,
): Promise<LocationDefaultsResult> {
  const ids = [...new Set(materialIds.filter((id): id is number => Number.isSafeInteger(id) && Number(id) > 0))];
  const suffix = ids.length > 0 ? `?materialIds=${ids.join(',')}` : '';
  const result = await apiGet<{ wmsEnabled?: unknown; defaults?: unknown }>(`${LOCATION_PATH}/defaults${suffix}`, signal);
  const defaults = Array.isArray(result.defaults) ? result.defaults : [];
  return {
    wmsEnabled: result.wmsEnabled === true,
    defaults: defaults.map((row: Record<string, unknown>): LocationDefault => ({
      warehouseId: positiveId(row.warehouseId, '창고'),
      materialId: positiveId(row.materialId, '품목'),
      locationCode: text(row.locationCode).trim(),
      locationName: text(row.locationName),
    })),
  };
}

/** (창고, 품목)의 기본 위치. 없으면 미지정(빈 코드)이다. */
export function findDefaultLocation(
  defaults: LocationDefault[],
  warehouseId: number | string | null | undefined,
  materialId: number | null | undefined,
): { locationCode: string; locationName: string } {
  const warehouse = Number(warehouseId);
  const found = materialId == null || !Number.isSafeInteger(warehouse) || warehouse <= 0
    ? undefined
    : defaults.find((item) => item.warehouseId === warehouse && item.materialId === materialId);
  return found
    ? { locationCode: found.locationCode, locationName: found.locationName }
    : { locationCode: '', locationName: UNASSIGNED_LOCATION_NAME };
}

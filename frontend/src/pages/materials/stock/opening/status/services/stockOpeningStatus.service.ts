import { formatLocationLabel } from '../../../../../../shared/components/location-picker';
import type { PageSearchFieldValue } from '../../../../../../shared/components/page-search/searchFields';
import { apiGet } from '../../../../../../shared/services/apiClient';
import type {
  StockOpeningStatusFilters,
  StockOpeningStatusRow,
  StockOpeningStatusSearchSession,
  StockOpeningStatusSearchValues,
} from '../types/stockOpeningStatus.types';

const OPENING_PATH = '/api/v1/materials/stock-openings';

/** 상태 조회 조건: 정상(기본), 취소, 전체(취소 포함). */
export const STOCK_OPENING_STATUS_DEFAULT = 'ACTIVE';
export const STOCK_OPENING_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '정상' },
  { value: 'CANCELED', label: '취소' },
  { value: 'ALL', label: '전체' },
];

export function stockOpeningStatusLabel(status: string | null | undefined): string {
  return STOCK_OPENING_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? String(status ?? '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPageSearchFieldValue(value: unknown): value is PageSearchFieldValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (!isRecord(value)) return false;
  return (
    Object.keys(value).every((key) => key === 'from' || key === 'to') &&
    (value.from === undefined || typeof value.from === 'string') &&
    (value.to === undefined || typeof value.to === 'string')
  );
}

export function isStockOpeningStatusSearchSession(value: unknown): value is StockOpeningStatusSearchSession {
  return (
    isRecord(value) &&
    typeof value.keyword === 'string' &&
    isRecord(value.detailValues) &&
    Object.values(value.detailValues).every(isPageSearchFieldValue)
  );
}

export function cloneStockOpeningStatusSearchValues(values: StockOpeningStatusSearchValues): StockOpeningStatusSearchValues {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      value !== null && typeof value === 'object' ? { ...value } : value,
    ]),
  );
}

function readText(values: StockOpeningStatusSearchValues, field: string) {
  const value = values[field];
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).trim() || undefined;
}

function readDateRange(values: StockOpeningStatusSearchValues, field: string) {
  const value = values[field];
  if (!value || typeof value !== 'object') return {};
  return { from: value.from?.trim() || undefined, to: value.to?.trim() || undefined };
}

export function toStockOpeningStatusFilters(
  keyword: string,
  values: StockOpeningStatusSearchValues,
): StockOpeningStatusFilters {
  const openingDt = readDateRange(values, 'openingDt');
  const filters: StockOpeningStatusFilters = {
    keyword: keyword.trim() || undefined,
    openingDtFrom: openingDt.from,
    openingDtTo: openingDt.to,
    // 상태를 비우면 서버도 정상만 조회하므로 같은 값을 명시해 둔다.
    status: readText(values, 'status') ?? STOCK_OPENING_STATUS_DEFAULT,
  };
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined),
  ) as StockOpeningStatusFilters;
}

type RawStatusRow = Omit<StockOpeningStatusRow, 'status' | 'locationLabel' | 'openingQty'> & { openingQty: number | string };

export function normalizeStatusRow(row: RawStatusRow): StockOpeningStatusRow {
  return {
    ...row,
    openingQty: Number(row.openingQty),
    status: row.useAt === 'N' ? 'CANCELED' : 'ACTIVE',
    locationLabel: formatLocationLabel(row.locationCode, row.locationName),
  };
}

export async function searchStockOpeningStatus(filters: StockOpeningStatusFilters): Promise<StockOpeningStatusRow[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.append(key, value);
  });
  const query = params.toString();
  const response = await apiGet<{ resultList?: RawStatusRow[] }>(query ? `${OPENING_PATH}?${query}` : OPENING_PATH);
  return (response?.resultList ?? []).map(normalizeStatusRow);
}

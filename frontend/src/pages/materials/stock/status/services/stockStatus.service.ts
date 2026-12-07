import { formatLocationLabel } from '../../../../../shared/components/location-picker';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { apiGet } from '../../../../../shared/services/apiClient';
import { fetchWarehouses } from '../../../../co/master/warehouse/services/warehouseManagement.service';
import type {
  StockExpireStatus,
  StockLedgerResult,
  StockLedgerRow,
  StockStatusFilters,
  StockStatusResult,
  StockStatusRow,
  StockStatusSearchSession,
  StockStatusSearchValues,
  StockStatusView,
} from '../types/stockStatus.types';

const STOCK_STATUS_PATH = '/api/v1/materials/stock-status';

export const STOCK_STATUS_DEFAULT_VIEW: StockStatusView = 'LOT';
export const STOCK_STATUS_DEFAULT_NEAR_DAYS = 30;

function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 조회기간 기본값: 이번 달 1일 ~ 오늘(종료일이 오늘이면 재고수량은 현재고와 같다). */
export function defaultStockStatusPeriod(today: Date = new Date()): { from: string; to: string } {
  return { from: formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: formatLocalDate(today) };
}
export const STOCK_STATUS_ZERO_OPTIONS = [
  { value: 'N', label: '제외' },
  { value: 'Y', label: '포함' },
];
export const STOCK_STATUS_VIEW_OPTIONS: { value: StockStatusView; label: string }[] = [
  { value: 'LOT', label: 'LOT별' },
  { value: 'WAREHOUSE_ITEM', label: '창고·품목별 합산' },
  { value: 'ITEM', label: '품목별 합산' },
];

const EXPIRE_LABELS: Record<StockExpireStatus, string> = {
  NONE: '',
  NORMAL: '',
  NEAR: '임박',
  EXPIRED: '경과',
};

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

export function isStockStatusSearchSession(value: unknown): value is StockStatusSearchSession {
  return (
    isRecord(value) &&
    typeof value.keyword === 'string' &&
    isRecord(value.detailValues) &&
    Object.values(value.detailValues).every(isPageSearchFieldValue)
  );
}

export function cloneStockStatusSearchValues(values: StockStatusSearchValues): StockStatusSearchValues {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      value !== null && typeof value === 'object' ? { ...value } : value,
    ]),
  );
}

function readText(values: StockStatusSearchValues, field: string) {
  const value = values[field];
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).trim() || undefined;
}

function readDateRange(values: StockStatusSearchValues, field: string) {
  const value = values[field];
  if (!value || typeof value !== 'object') return {};
  return { from: value.from?.trim() || undefined, to: value.to?.trim() || undefined };
}

function readView(values: StockStatusSearchValues): StockStatusView {
  const view = readText(values, 'groupBy');
  return STOCK_STATUS_VIEW_OPTIONS.some((option) => option.value === view)
    ? (view as StockStatusView)
    : STOCK_STATUS_DEFAULT_VIEW;
}

function readNearDays(values: StockStatusSearchValues): number {
  const parsed = Number(readText(values, 'nearDays'));
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 3650 ? parsed : STOCK_STATUS_DEFAULT_NEAR_DAYS;
}

export function toStockStatusFilters(keyword: string, values: StockStatusSearchValues): StockStatusFilters {
  const expireDt = readDateRange(values, 'expireDt');
  const periodDt = readDateRange(values, 'periodDt');
  const groupBy = readView(values);
  const filters: StockStatusFilters = {
    groupBy,
    warehouseId: readText(values, 'warehouseId'),
    // Location은 LOT별 보기에서만 조건이 된다(합산 보기에는 Location 단위가 없다).
    locationCode: groupBy === 'LOT' ? readText(values, 'locationCode') : undefined,
    materialKeyword: keyword.trim() || undefined,
    lotNo: readText(values, 'lotNo'),
    expireFrom: expireDt.from,
    expireTo: expireDt.to,
    periodFrom: periodDt.from,
    periodTo: periodDt.to,
    includeZero: readText(values, 'includeZero') === 'Y' ? true : undefined,
    nearDays: readNearDays(values),
  };
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined),
  ) as StockStatusFilters;
}

type RawStatusRow = Omit<
  StockStatusRow,
  'rowKey' | 'locationLabel' | 'expireLabel' | 'carryQty' | 'inQty' | 'outQty' | 'stockQty' | 'lotCount'
> & {
  carryQty?: number | string | null;
  inQty?: number | string | null;
  outQty?: number | string | null;
  stockQty: number | string;
  lotCount?: number | string | null;
};

export function normalizeStockStatusRow(row: RawStatusRow, view: StockStatusView): StockStatusRow {
  const expireStatus = row.expireStatus ?? 'NONE';
  return {
    ...row,
    expireStatus,
    expireLabel: EXPIRE_LABELS[expireStatus] ?? '',
    carryQty: Number(row.carryQty ?? 0),
    inQty: Number(row.inQty ?? 0),
    outQty: Number(row.outQty ?? 0),
    stockQty: Number(row.stockQty),
    lotCount: Number(row.lotCount ?? 1),
    locationLabel: view === 'LOT' ? formatLocationLabel(row.locationCode, row.locationName) : '',
    rowKey: [row.warehouseId ?? 'all', row.locationCode ?? '', row.materialId, row.lotId ?? 'all'].join(':'),
  };
}

export async function searchStockStatus(filters: StockStatusFilters): Promise<StockStatusResult> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.append(key, String(value));
  });
  const response = await apiGet<{
    item?: {
      rows?: RawStatusRow[];
      totalCarryQty?: number | string;
      totalInQty?: number | string;
      totalOutQty?: number | string;
      totalQty?: number | string;
    };
  }>(
    `${STOCK_STATUS_PATH}?${params.toString()}`,
  );
  const rows = (response?.item?.rows ?? []).map((row) => normalizeStockStatusRow(row, filters.groupBy));
  const item = response?.item;
  return {
    rows,
    totalCarryQty: Number(item?.totalCarryQty ?? 0),
    totalInQty: Number(item?.totalInQty ?? 0),
    totalOutQty: Number(item?.totalOutQty ?? 0),
    totalQty: Number(item?.totalQty ?? 0),
  };
}

export type StockLedgerQuery = {
  /** 품목별 합산 보기에서는 생략한다(전 창고). */
  warehouseId?: number;
  materialId: number;
  /** LOT별 보기에서만 지정한다(미지정 Location은 빈 문자열). */
  locationCode?: string;
  lotId?: number;
};

type RawLedgerRow = Omit<StockLedgerRow, 'ioQty' | 'signedQty' | 'runningQty'> & {
  ioQty: number | string;
  signedQty: number | string;
  runningQty: number | string;
};

export async function fetchStockLedger(query: StockLedgerQuery): Promise<StockLedgerResult> {
  const params = new URLSearchParams({ materialId: String(query.materialId) });
  if (query.warehouseId !== undefined) params.append('warehouseId', String(query.warehouseId));
  if (query.lotId !== undefined) {
    params.append('lotId', String(query.lotId));
    params.append('locationCode', query.locationCode ?? '');
  }
  const response = await apiGet<{
    item?: { rows?: RawLedgerRow[]; balanceQty?: number | string; truncated?: boolean };
  }>(`${STOCK_STATUS_PATH}/ledger?${params.toString()}`);
  return {
    rows: (response?.item?.rows ?? []).map((row) => ({
      ...row,
      ioQty: Number(row.ioQty),
      signedQty: Number(row.signedQty),
      runningQty: Number(row.runningQty),
    })),
    balanceQty: Number(response?.item?.balanceQty ?? 0),
    truncated: response?.item?.truncated === true,
  };
}

export async function fetchStockWarehouseOptions(): Promise<{ value: string; label: string }[]> {
  const warehouses = await fetchWarehouses({ disuseAt: 'N', useAt: 'Y' });
  return warehouses.map((warehouse) => ({ value: String(warehouse.warehouseId), label: warehouse.warehouseName }));
}

const LINK_TARGETS = {
  RECEIPT: { path: '/materials/receipt/receipt-status', stateKey: 'receiptId' },
  OUTBOUND_REQUEST: { path: '/materials/outbound/outbound-request-status', stateKey: 'requestId' },
  OPENING: { path: '/materials/stock/opening-status', stateKey: 'openingId' },
} as const;

/** 근거 문서 현황 화면으로 이동하는 정보. 대상 ID는 주소가 아니라 navigate state로 전달한다(UI-009). */
export type StockLedgerLink = { path: string; state: Record<string, number> };

export function stockLedgerLink(row: Pick<StockLedgerRow, 'linkType' | 'linkId' | 'linkOutboundId'>): StockLedgerLink | null {
  if (!row.linkType || row.linkId == null) return null;
  const target = LINK_TARGETS[row.linkType];
  if (!target) return null;
  const state: Record<string, number> = { [target.stateKey]: row.linkId };
  // 출고 근거는 출고의뢰 현황이 해당 출고 창까지 연다.
  if (row.linkType === 'OUTBOUND_REQUEST' && row.linkOutboundId != null) state.outboundId = row.linkOutboundId;
  return { path: target.path, state };
}

/** 이동해 온 화면이 navigate state에서 대상 ID를 읽는다. 올바른 양의 정수가 아니면 null. */
export function readLinkedId(state: unknown, key: string): number | null {
  if (typeof state !== 'object' || state === null) return null;
  const value = (state as Record<string, unknown>)[key];
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

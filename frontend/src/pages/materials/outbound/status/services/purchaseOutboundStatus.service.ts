import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { apiGet } from '../../../../../shared/services/apiClient';
import type {
  PurchaseOutboundHistoryResponse,
  PurchaseOutboundHistoryRow,
  PurchaseOutboundStatusFilters,
  PurchaseOutboundStatusListResponse,
  PurchaseOutboundStatusRow,
  PurchaseOutboundStatusSearchSession,
  PurchaseOutboundStatusSearchValues,
} from '../types/purchaseOutboundStatus.types';

const STATUS_PATH = '/api/v1/materials/outbound-request-status';

/** 상태 조회 조건: 정상(기본), 취소, 전체(취소 포함). 취소 이력이 있는 모든 현황 화면의 공통 규칙이다. */
export const PURCHASE_OUTBOUND_STATUS_DEFAULT = 'ACTIVE';
export const PURCHASE_OUTBOUND_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '정상' },
  { value: 'CANCELED', label: '취소' },
  { value: 'ALL', label: '전체' },
];

/** 출고 진행. 서버가 수량으로 계산한 코드를 화면에서 이름으로 바꿔 보여 준다. */
export const PURCHASE_OUTBOUND_PROGRESS_OPTIONS = [
  { value: 'NONE', label: '미출고' },
  { value: 'PARTIAL', label: '부분출고' },
  { value: 'DONE', label: '출고완료' },
];

export function purchaseOutboundProgressLabel(progress: string | null | undefined): string {
  return PURCHASE_OUTBOUND_PROGRESS_OPTIONS.find((option) => option.value === progress)?.label ?? String(progress ?? '');
}

export function purchaseOutboundStatusLabel(status: string | null | undefined): string {
  return PURCHASE_OUTBOUND_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? String(status ?? '');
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

function hasRequiredRequestDtRange(values: Record<string, unknown>): boolean {
  const range = values.requestDt;
  return isRecord(range) && Boolean(range.from) && Boolean(range.to);
}

/** 저장된 검색 세션이 유효한지 본다. 기준일(의뢰일 기간)이 없으면 복원하지 않고 기본값으로 다시 시작한다. */
export function isPurchaseOutboundStatusSearchSession(value: unknown): value is PurchaseOutboundStatusSearchSession {
  return (
    isRecord(value) &&
    typeof value.keyword === 'string' &&
    isRecord(value.detailValues) &&
    Object.values(value.detailValues).every(isPageSearchFieldValue) &&
    hasRequiredRequestDtRange(value.detailValues)
  );
}

export function clonePurchaseOutboundStatusSearchValues(
  values: PurchaseOutboundStatusSearchValues,
): PurchaseOutboundStatusSearchValues {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      value !== null && typeof value === 'object' ? { ...value } : value,
    ]),
  );
}

function readText(values: PurchaseOutboundStatusSearchValues, field: string) {
  const value = values[field];
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).trim() || undefined;
}

function readDateRange(values: PurchaseOutboundStatusSearchValues, field: string) {
  const value = values[field];
  if (!value || typeof value !== 'object') return {};
  return { from: value.from?.trim() || undefined, to: value.to?.trim() || undefined };
}

export function toPurchaseOutboundStatusFilters(
  keyword: string,
  values: PurchaseOutboundStatusSearchValues,
): PurchaseOutboundStatusFilters {
  const requestDt = readDateRange(values, 'requestDt');
  const filters: PurchaseOutboundStatusFilters = {
    keyword: keyword.trim() || undefined,
    requestNo: readText(values, 'requestNo'),
    requestDtFrom: requestDt.from,
    requestDtTo: requestDt.to,
    requesterKeyword: readText(values, 'requesterName'),
    materialKeyword: readText(values, 'materialCode'),
    // 상태를 비우면 서버도 정상만 조회하므로 같은 값을 명시해 둔다.
    status: readText(values, 'status') ?? PURCHASE_OUTBOUND_STATUS_DEFAULT,
    progress: readText(values, 'progress'),
  };
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined),
  ) as PurchaseOutboundStatusFilters;
}

export async function searchPurchaseOutboundStatus(
  filters: PurchaseOutboundStatusFilters,
): Promise<PurchaseOutboundStatusRow[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.append(key, value);
  });
  const response = await apiGet<PurchaseOutboundStatusListResponse>(`${STATUS_PATH}?${params.toString()}`);
  return response?.resultList ?? [];
}

export async function fetchPurchaseOutboundHistory(
  purchaseOutboundRequestId: number,
): Promise<PurchaseOutboundHistoryRow[]> {
  const response = await apiGet<PurchaseOutboundHistoryResponse>(`${STATUS_PATH}/${purchaseOutboundRequestId}/history`);
  return response?.resultList ?? [];
}

export type OutboundItemTotal = { requestLineNo: number; materialName: string; qty: number; lotCount: number };

/** 의뢰 품목(순번)별 정상 출고 합계. 취소된 출고는 제외하고 LOT 행 수를 함께 센다. */
export function summarizeOutboundByItem(history: PurchaseOutboundHistoryRow[]): OutboundItemTotal[] {
  const totals = new Map<number, OutboundItemTotal>();
  history.forEach((row) => {
    if (row.status !== 'ACTIVE') return;
    const current = totals.get(row.requestLineNo) ?? {
      requestLineNo: row.requestLineNo,
      materialName: row.materialName ?? '',
      qty: 0,
      lotCount: 0,
    };
    current.qty += Number(row.outboundQty) || 0;
    current.lotCount += 1;
    totals.set(row.requestLineNo, current);
  });
  return Array.from(totals.values()).sort((a, b) => a.requestLineNo - b.requestLineNo);
}

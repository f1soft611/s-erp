import { apiGetWithExactDecimals, apiPost } from '../../../../../shared/services/apiClient';
import { compareGridExactDecimals } from '../../../../../shared/components/f1-grid/utils/gridExactDecimal';
import { MAX_STATEMENT_DETAIL_COUNT } from '../../../shared/statementDetailLimit';
import type { MasterPickerOption } from '../../../../../shared/components/master-picker/masterPicker.types';
import type {
  RevenueClosingCustomerSummaryRow,
  RevenueClosingDetailRow,
} from '../types/revenueClosing.types';

const PATH = '/api/v1/sales/revenue-closings/search';
const CUSTOMERS_PATH = '/api/v1/sales/revenue-closings/customers';
const CLOSE_PATH = '/api/v1/sales/revenue-closings/close';
const CANCEL_PATH = '/api/v1/sales/revenue-closings/cancel';

export type RevenueClosingSearch = {
  deliveryDtFrom: string;
  deliveryDtTo: string;
  keyword: string;
  customerIds: number[];
};

export type RevenueClosingSearchResult = {
  details: RevenueClosingDetailRow[];
  customerSummaries: RevenueClosingCustomerSummaryRow[];
};

export type RevenueClosingBatchItem = {
  salesStatementId: number;
  statementNo: string;
};

export async function searchRevenueClosings(
  search: RevenueClosingSearch,
): Promise<RevenueClosingSearchResult> {
  const params = new URLSearchParams({
    deliveryDtFrom: search.deliveryDtFrom,
    deliveryDtTo: search.deliveryDtTo,
    keyword: search.keyword.trim(),
  });
  search.customerIds.forEach((customerId) => params.append('customerIds', String(customerId)));

  const response = await apiGetWithExactDecimals<unknown>(`${PATH}?${params.toString()}`,
    ['quantity', 'salesAmount', 'vatAmount', 'totalAmount']);
  if (!isSearchResult(response)) {
    throw new Error('매출마감 조회 응답을 확인해 주세요.');
  }
  return response;
}

/** 기간 내 출하등록이 있는 거래처만 마감/미마감 건수와 함께 도움창 옵션으로 반환한다. */
export async function searchRevenueClosingCustomers(
  deliveryDtFrom: string,
  deliveryDtTo: string,
  keyword: string,
): Promise<MasterPickerOption[]> {
  const params = new URLSearchParams({ deliveryDtFrom, deliveryDtTo, keyword: keyword.trim() });
  const response = await apiGetWithExactDecimals<unknown>(`${CUSTOMERS_PATH}?${params.toString()}`, []);
  const customers = (response as { customers?: unknown } | null)?.customers;
  if (!Array.isArray(customers) || !customers.every(isCustomerSummaryRow)) {
    throw new Error('거래처 조회 응답을 확인해 주세요.');
  }
  return customers.map((row) => ({
    id: row.customerId, code: row.customerCode, name: row.customerName,
    progress: { label: '마감', done: row.closedCount, total: row.totalCount },
  }));
}

export async function closeRevenueClosings(
  salesDeliveryDetailIds: number[],
  statementDt: string,
): Promise<{ closedCount: number; items: RevenueClosingBatchItem[] }> {
  const ids = [...new Set(salesDeliveryDetailIds)];
  if (ids.length > MAX_STATEMENT_DETAIL_COUNT) {
    throw new Error('매출마감은 출하 상세를 최대 100건까지 처리할 수 있습니다.');
  }
  if (ids.length === 0 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('마감할 출하를 선택해 주세요.');
  }
  if (!isIsoDate(statementDt)) {
    throw new Error('명세일을 확인해 주세요.');
  }

  const response = await apiPost<unknown>(CLOSE_PATH, {
    salesDeliveryDetailIds: ids,
    statementDt,
  });
  if (!isBatchResult(response) || response.closedCount !== ids.length) {
    throw new Error('매출마감 처리 응답을 확인해 주세요.');
  }
  return response;
}

/** 매출마감을 취소한다. 명세서는 유지되고 라인 상태는 명세서발행으로 돌아간다. */
export async function cancelRevenueClosings(
  salesDeliveryDetailIds: number[],
): Promise<{ canceledCount: number }> {
  const ids = [...new Set(salesDeliveryDetailIds)];
  if (ids.length > MAX_STATEMENT_DETAIL_COUNT) {
    throw new Error('마감 취소는 출하 상세를 최대 100건까지 처리할 수 있습니다.');
  }
  if (ids.length === 0 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('마감 취소할 출하를 선택해 주세요.');
  }
  const response = await apiPost<unknown>(CANCEL_PATH, { salesDeliveryDetailIds: ids });
  const canceledCount = (response as { canceledCount?: unknown } | null)?.canceledCount;
  if (canceledCount !== ids.length) {
    throw new Error('마감 취소 처리 응답을 확인해 주세요.');
  }
  return { canceledCount };
}

function isSearchResult(value: unknown): value is RevenueClosingSearchResult {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Record<string, unknown>;
  return Array.isArray(result.details)
    && result.details.every(isDetailRow)
    && Array.isArray(result.customerSummaries)
    && result.customerSummaries.every(isCustomerSummaryRow);
}

function isDetailRow(value: unknown): value is RevenueClosingDetailRow {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return Number.isSafeInteger(row.rowId)
    && Number.isSafeInteger(row.customerId)
    && typeof row.deliveryNo === 'string'
    && typeof row.deliveryDt === 'string'
    && typeof row.customerCode === 'string'
    && typeof row.customerName === 'string'
    && typeof row.materialCode === 'string'
    && typeof row.materialName === 'string'
    && (row.orderNo === null || typeof row.orderNo === 'string')
    && (row.closingStatus === 'CLOSED' || row.closingStatus === 'OPEN')
    && typeof row.detailStatus === 'string'
    && isDecimal(row.quantity)
    && isDecimal(row.salesAmount)
    && isDecimal(row.vatAmount)
    && isDecimal(row.totalAmount);
}

function isCustomerSummaryRow(value: unknown): value is RevenueClosingCustomerSummaryRow {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return Number.isSafeInteger(row.customerId)
    && typeof row.customerCode === 'string'
    && typeof row.customerName === 'string'
    && isFiniteNumber(row.totalCount)
    && isFiniteNumber(row.closedCount)
    && isFiniteNumber(row.openCount);
}

function isBatchResult(
  value: unknown,
): value is { closedCount: number; items: RevenueClosingBatchItem[] } {
  if (typeof value !== 'object' || value === null || !Array.isArray((value as Record<string, unknown>).items)) {
    return false;
  }
  const result = value as Record<string, unknown>;
  return Number.isSafeInteger(result.closedCount)
    && (result.items as unknown[]).every((item) => {
      if (typeof item !== 'object' || item === null) return false;
      const statement = item as Record<string, unknown>;
      return Number.isSafeInteger(statement.salesStatementId)
        && typeof statement.statementNo === 'string';
    });
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDecimal(value: unknown): value is number | string {
  return isFiniteNumber(value) || (typeof value === 'string' && compareGridExactDecimals(value, value) === 0);
}

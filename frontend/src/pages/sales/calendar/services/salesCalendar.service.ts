import { apiGetWithExactDecimals } from '../../../../shared/services/apiClient';
import type {
  SalesCalendarFilters, SalesCalendarItemStock, SalesCalendarOrderLineDetail, SalesCalendarPlanDetail, SalesCalendarResult,
} from '../types/salesCalendar.types';

const PATH = '/api/v1/sales/calendar';
const DECIMAL_FIELDS = ['qty', 'shippedQty', 'remainingQty', 'deliveryQty', 'onhandQty', 'stockQty', 'orderQty', 'receivedQty'] as const;
/** 서버(SalesCalendarServiceImpl.MAX_PERIOD_DAYS)와 같은 값. */
export const SALES_CALENDAR_MAX_DAYS = 93;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** yyyy-MM-dd 문자열을 UTC 자정 기준 일수로 바꾼다. 형식·달력 오류면 null. 시간대·DST 영향이 없다. */
function utcDay(value: string): number | null {
  if (!DATE_FORMAT.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return ms / 86400000;
}

/** 달력이 처음 열 날짜: 조회 기간의 가운데 날(격자 전체 기간이어도 이전 달이 아닌 보려는 달이 열린다). */
export function focusDateOf(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return localDate(new Date((start.getTime() + end.getTime()) / 2));
}

export function defaultSalesCalendarFilters(date = new Date()): SalesCalendarFilters {
  return {
    // 월 보기 격자는 앞뒤 달 날짜까지 보여 주므로 처음부터 격자 전체(일요일 시작~토요일 끝)를 조회한다.
    startDate: localDate(new Date(date.getFullYear(), date.getMonth(), 1 - new Date(date.getFullYear(), date.getMonth(), 1).getDay())),
    endDate: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 6 - new Date(date.getFullYear(), date.getMonth() + 1, 0).getDay())),
    includePlan: true,
    includeOrderDue: true,
    keyword: '',
    customerKeyword: '',
    itemKeyword: '',
    orderNo: '',
    shipmentStatus: '',
    statementStatus: '',
    closingStatus: '',
  };
}

/** 기간 오류 문구, 정상이면 null. */
export function validSalesCalendarPeriod(filters: Pick<SalesCalendarFilters, 'startDate' | 'endDate'>): string | null {
  const from = utcDay(filters.startDate);
  const to = utcDay(filters.endDate);
  if (from === null || to === null || from > to) return '조회 기간의 시작일과 종료일을 확인해 주세요.';
  if (to - from + 1 > SALES_CALENDAR_MAX_DAYS) return `조회 기간은 최대 ${SALES_CALENDAR_MAX_DAYS}일까지 가능합니다.`;
  return null;
}

export function validateSalesCalendarFilters(filters: SalesCalendarFilters): string | null {
  const periodError = validSalesCalendarPeriod(filters);
  if (periodError) return periodError;
  if (!filters.includePlan && !filters.includeOrderDue) return '표시 대상을 1개 이상 선택해 주세요.';
  return null;
}

function toQuery(filters: SalesCalendarFilters) {
  const params = new URLSearchParams();
  params.set('startDate', filters.startDate);
  params.set('endDate', filters.endDate);
  params.set('include', [filters.includePlan ? 'PLAN' : '', filters.includeOrderDue ? 'ORDER_DUE' : ''].filter(Boolean).join(','));
  const text: Array<[string, string]> = [
    ['keyword', filters.keyword], ['customerKeyword', filters.customerKeyword], ['itemKeyword', filters.itemKeyword], ['orderNo', filters.orderNo],
    ['shipmentStatus', filters.shipmentStatus],
    ['statementStatus', filters.statementStatus], ['closingStatus', filters.closingStatus],
  ];
  text.forEach(([key, value]) => { if (value.trim()) params.set(key, value.trim()); });
  return params;
}

export async function fetchSalesCalendarEvents(filters: SalesCalendarFilters, signal?: AbortSignal): Promise<SalesCalendarResult> {
  const invalid = validateSalesCalendarFilters(filters);
  if (invalid) throw new Error(invalid);
  const response = await apiGetWithExactDecimals<Partial<SalesCalendarResult>>(`${PATH}/events?${toQuery(filters)}`, DECIMAL_FIELDS, signal);
  if (!Array.isArray(response.events) || !response.summary) throw new Error('영업 종합캘린더 응답을 확인해 주세요.');
  return { events: response.events, summary: response.summary };
}

export async function fetchPlanDetail(planDetailId: number, signal?: AbortSignal): Promise<SalesCalendarPlanDetail> {
  const response = await apiGetWithExactDecimals<{ item?: SalesCalendarPlanDetail }>(`${PATH}/plans/${planDetailId}`, DECIMAL_FIELDS, signal);
  if (!response.item?.event) throw new Error('출하계획 상세 응답을 확인해 주세요.');
  return response.item;
}

export async function fetchOrderLineDetail(orderDetailId: number, signal?: AbortSignal): Promise<SalesCalendarOrderLineDetail> {
  const response = await apiGetWithExactDecimals<{ item?: SalesCalendarOrderLineDetail }>(`${PATH}/order-lines/${orderDetailId}`, DECIMAL_FIELDS, signal);
  if (!response.item?.event) throw new Error('수주 납기 상세 응답을 확인해 주세요.');
  return response.item;
}

export async function fetchItemStock(materialId: number, signal?: AbortSignal): Promise<SalesCalendarItemStock> {
  const response = await apiGetWithExactDecimals<{ item?: SalesCalendarItemStock }>(`${PATH}/items/${materialId}/stock`, DECIMAL_FIELDS, signal);
  if (!response.item) throw new Error('품목 재고 응답을 확인해 주세요.');
  return response.item;
}

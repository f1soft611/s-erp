import type { PageSearchField, PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import type { SalesCalendarFilters } from '../types/salesCalendar.types';

type SearchValues = Record<string, PageSearchFieldValue>;

const TRI_OPTIONS = [
  { value: 'NONE', label: '없음' },
  { value: 'PARTIAL', label: '일부' },
  { value: 'ALL', label: '전체' },
];

/** 달력·타임라인이 함께 쓰는 검색 조건. 기간만 필수다. */
export const SALES_CALENDAR_SEARCH_FIELDS: PageSearchField[] = [
  { field: 'period', label: '출하 예정 기간', type: 'date', required: true, searchSpan: 2 },
  { field: 'customerKeyword', label: '출하처', type: 'text', searchSpan: 1 },
  { field: 'itemKeyword', label: '품목', type: 'text', searchSpan: 1 },
  { field: 'orderNo', label: '수주번호', type: 'text', searchSpan: 1 },
  {
    field: 'shipmentStatus', label: '출하 상태', type: 'select', searchSpan: 1,
    options: [
      { value: 'PLANNED', label: '계획' }, { value: 'PARTIAL', label: '부분출하' },
      { value: 'DONE', label: '출하완료' }, { value: 'LATE', label: '지연' },
    ],
  },
  { field: 'statementStatus', label: '거래명세서', type: 'select', searchSpan: 1, options: TRI_OPTIONS },
  { field: 'closingStatus', label: '매출마감', type: 'select', searchSpan: 1, options: TRI_OPTIONS },
];

export function filtersToSearchValues(filters: SalesCalendarFilters): SearchValues {
  return {
    period: { from: filters.startDate, to: filters.endDate },
    customerKeyword: filters.customerKeyword,
    itemKeyword: filters.itemKeyword,
    orderNo: filters.orderNo,
    shipmentStatus: filters.shipmentStatus,
    statementStatus: filters.statementStatus,
    closingStatus: filters.closingStatus,
  };
}

const text = (value: PageSearchFieldValue | undefined) => (typeof value === 'string' ? value.trim() : '');

export function searchValuesToFilters(values: SearchValues): SalesCalendarFilters {
  const period = values.period;
  const range = typeof period === 'object' && period ? period : {};
  return {
    startDate: range.from ?? '',
    endDate: range.to ?? '',
    // 출하계획과 수주 라인은 한 화면에 함께 보여 주므로 항상 둘 다 조회한다.
    includePlan: true,
    includeOrderDue: true,
    // 통합검색(keyword)은 상세 검색 영역이 아니라 상단 빠른 검색 입력창이 관리한다.
    keyword: '',
    customerKeyword: text(values.customerKeyword),
    itemKeyword: text(values.itemKeyword),
    orderNo: text(values.orderNo),
    shipmentStatus: text(values.shipmentStatus) as SalesCalendarFilters['shipmentStatus'],
    statementStatus: text(values.statementStatus) as SalesCalendarFilters['statementStatus'],
    closingStatus: text(values.closingStatus) as SalesCalendarFilters['closingStatus'],
  };
}

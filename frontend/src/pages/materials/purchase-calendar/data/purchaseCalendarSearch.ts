import type { PageSearchField, PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import type { PurchaseCalendarFilters } from '../types/purchaseCalendar.types';

type SearchValues = Record<string, PageSearchFieldValue>;

export const PURCHASE_CALENDAR_SEARCH_FIELDS: PageSearchField[] = [
  { field: 'period', label: '납기 기준 기간', type: 'date', required: true, searchSpan: 2 },
  { field: 'supplierKeyword', label: '구매처', type: 'text', searchSpan: 1 },
  { field: 'itemKeyword', label: '품목', type: 'text', searchSpan: 1 },
  { field: 'orderNo', label: '발주번호', type: 'text', searchSpan: 1 },
  {
    field: 'progressFilter', label: '진행 상태', type: 'select', searchSpan: 1,
    options: [
      { value: '', label: '전체' }, { value: 'RECEIVED', label: '입고완료' },
      { value: 'INSPECT_WAITING', label: '검사대기' }, { value: 'LATE', label: '지연' },
      { value: 'CLOSING_PENDING', label: '마감대기' },
    ],
  },
];

export function filtersToSearchValues(filters: PurchaseCalendarFilters): SearchValues {
  return {
    period: { from: filters.startDate, to: filters.endDate },
    supplierKeyword: filters.supplierKeyword,
    itemKeyword: filters.itemKeyword,
    orderNo: filters.orderNo,
    progressFilter: filters.progressFilter,
  };
}

const text = (value: PageSearchFieldValue | undefined) => (typeof value === 'string' ? value.trim() : '');

export function searchValuesToFilters(values: SearchValues): PurchaseCalendarFilters {
  const period = values.period;
  const range = typeof period === 'object' && period ? period : {};
  return {
    startDate: range.from ?? '',
    endDate: range.to ?? '',
    // 통합검색(keyword)은 상세 검색 영역이 아니라 상단 빠른 검색 입력창이 관리한다(영업 캘린더와 동일).
    keyword: '',
    supplierKeyword: text(values.supplierKeyword),
    itemKeyword: text(values.itemKeyword),
    orderNo: text(values.orderNo),
    progressFilter: text(values.progressFilter) as PurchaseCalendarFilters['progressFilter'],
  };
}

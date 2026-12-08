import type {
  PageSearchField,
  PageSearchFieldValue,
} from '../../../../../shared/components/page-search/searchFields';
import type { LocationFilters } from '../types/location.types';

/**
 * 상세검색 "사용여부". 삭제 요청이 사용 이력 때문에 미사용으로 바뀐 Location도 바로 확인할 수 있도록 기본은 전체다.
 */
export const LOCATION_USE_FILTER_FIELD: PageSearchField = {
  field: 'useFilter',
  label: '사용여부',
  type: 'select',
  searchSpan: 1,
  allowEmpty: false,
  options: [
    { value: 'ALL', label: '전체' },
    { value: 'Y', label: '사용' },
    { value: 'N', label: '미사용' },
  ],
};

export const DEFAULT_LOCATION_DETAIL_VALUES: Record<string, PageSearchFieldValue> = {
  useFilter: 'ALL',
};

/** 검색 조건 세션(창고·검색어·상세검색). 창고가 없으면(처음 열기) 첫 창고를 고른다. */
export type LocationSearchSession = {
  warehouseId: number | null;
  keyword: string;
  detailValues: Record<string, PageSearchFieldValue>;
};

export const DEFAULT_LOCATION_SEARCH: LocationSearchSession = {
  warehouseId: null,
  keyword: '',
  detailValues: DEFAULT_LOCATION_DETAIL_VALUES,
};

function selected(value: PageSearchFieldValue | undefined): string {
  return value == null || typeof value === 'object' ? '' : String(value).trim();
}

/** 검색 입력값을 API 조건으로 바꾼다. 창고는 필수이므로 없으면 null이다. */
export function toLocationFilters(session: LocationSearchSession): LocationFilters | null {
  if (session.warehouseId == null || !Number.isSafeInteger(session.warehouseId) || session.warehouseId <= 0) return null;
  const useFilter = selected(session.detailValues.useFilter);
  return {
    warehouseId: session.warehouseId,
    keyword: session.keyword.trim() || undefined,
    useAt: useFilter === 'Y' || useFilter === 'N' ? useFilter : undefined,
  };
}

import type { F1GridOption } from '../../../../../shared/components/f1-grid';
import type {
  PageSearchField,
  PageSearchFieldValue,
} from '../../../../../shared/components/page-search/searchFields';
import { CHANGE_TYPE_OPTIONS } from '../../data/workStandard.data';
import type {
  WorkStandardSearchFilters,
  WorkStandardSearchValues,
} from '../../types/workStandard.types';

const ITEM_KIND_OPTIONS: F1GridOption[] = [
  { value: 'group', label: '품군' },
  { value: 'child', label: '품규' },
  { value: 'single', label: '단독' },
];

/** 기준일(적용시작일 기간)은 필수 조건이다. 기본값은 최근 1년이다. */
export const WORK_STANDARD_STATUS_SEARCH_FIELDS: PageSearchField[] = [
  {
    field: 'applyPeriod',
    label: '적용시작일',
    type: 'date',
    searchSpan: 2,
    required: true,
    defaultValue: {
      from: { type: 'systemDate', offset: { years: -1 } },
      to: { type: 'systemDate' },
    },
  },
  { field: 'itemKind', label: '구분', type: 'select', searchSpan: 1, options: ITEM_KIND_OPTIONS },
  { field: 'changeType', label: '변경구분', type: 'select', searchSpan: 1, options: CHANGE_TYPE_OPTIONS },
];

function readText(value: PageSearchFieldValue | undefined): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).trim() || undefined;
}

export function toWorkStandardFilters(
  keyword: string,
  values: WorkStandardSearchValues,
): WorkStandardSearchFilters {
  const period = values.applyPeriod;
  const range = period && typeof period === 'object' ? period : {};
  return {
    keyword: keyword.trim(),
    changeType: readText(values.changeType),
    itemKind: readText(values.itemKind),
    periodFrom: range.from?.trim() || undefined,
    periodTo: range.to?.trim() || undefined,
    // 현황은 품목별 최근 Revision만 보여준다. 이전 Revision은 상세의 변경 이력에서 본다.
    latestOnly: true,
  };
}

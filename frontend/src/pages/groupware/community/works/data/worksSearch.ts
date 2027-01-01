import dayjs from 'dayjs';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import type { WorksColumn, WorksFilter } from '../types/works.types';

type Values = Record<string, PageSearchFieldValue>;

/** 조회는 항상 등록일 범위 안에서 한다. 처음 값은 최근 한 달. */
export function createdDefaults(now: Date = new Date()) {
  const to = dayjs(now);
  return { created: { from: to.subtract(1, 'month').format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD') } };
}

const GROUPS = ['날짜', '선택', '숫자', '텍스트', '담당자·부서'] as const;

function fieldsOf(column: WorksColumn): PageSearchField[] {
  const field = `c${column.columnId}`;
  const base = { field, label: column.name, searchSpan: 1 as const };
  if (column.type === 'NUMBER' || column.type === 'PROGRESS') {
    return [
      { ...base, field: `${field}_from`, label: `${column.name} 최소`, type: 'decimal', group: '숫자' },
      { ...base, field: `${field}_to`, label: `${column.name} 최대`, type: 'decimal', group: '숫자' },
    ];
  }
  if (column.type === 'DATE') return [{ ...base, type: 'date', searchSpan: 2, group: '날짜' }];
  if (column.type === 'SELECT') {
    const options = column.options.map((option) => ({ value: option.id, label: option.name }));
    return [{ ...base, type: 'select', multiple: true, options, group: '선택' }];
  }
  return [{ ...base, type: 'text', group: column.type === 'TEXT' ? '텍스트' : '담당자·부서' }];
}

/** 작성일이 먼저고, 업무 표 컬럼은 종류끼리 묶는다. 숫자는 최소·최대 두 칸이다. */
export function toSearchFields(columns: WorksColumn[]): PageSearchField[] {
  const fields = columns.flatMap(fieldsOf);
  return [
    { field: 'created', label: '등록일', type: 'date', required: true, searchSpan: 2, group: '등록일' },
    ...GROUPS.flatMap((group) => fields.filter((field) => field.group === group)),
  ];
}

const text = (value: PageSearchFieldValue | undefined) =>
  value === undefined || value === null || typeof value === 'object' ? '' : String(value).trim();

/** 채워진 칸만 서버 조건으로 바꾼다. 지금 표에 없는 컬럼의 값은 버린다. */
export function toFilters(columns: WorksColumn[], values: Values): WorksFilter[] {
  return columns.flatMap((column): WorksFilter[] => {
    const field = `c${column.columnId}`;
    const columnId = column.columnId;
    if (column.type === 'NUMBER' || column.type === 'PROGRESS' || column.type === 'DATE') {
      const period = values[field];
      const range = period && typeof period === 'object' ? period : {};
      const from = column.type === 'DATE' ? (range.from ?? '') : text(values[`${field}_from`]);
      const to = column.type === 'DATE' ? (range.to ?? '') : text(values[`${field}_to`]);
      return from || to ? [{ columnId, ...(from ? { from } : {}), ...(to ? { to } : {}) }] : [];
    }
    const value = text(values[field]);
    if (!value) return [];
    return [column.type === 'SELECT' ? { columnId, values: value.split(',') } : { columnId, value }];
  });
}

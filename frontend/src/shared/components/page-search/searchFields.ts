import type {
  F1GridColumn,
  F1GridDateRangeDefault,
  F1GridEditorType,
  F1GridInputFormat,
  F1GridOption,
} from '@f1soft/f1-grid';

export type PageSearchFieldType =
  | 'text'
  | 'number'
  | 'decimal'
  | 'currency'
  | 'date'
  | 'select'
  | 'checkbox'
  | 'month';

export type PageSearchFieldValue =
  | string
  | number
  | boolean
  | null
  | { from?: string; to?: string };

export type PageSearchFieldOption = F1GridOption & {
  /** dependsOn이 있는 자식 콤보에서 이 선택지가 속한 부모 선택지의 value. */
  parentValue?: string | number;
};

export type PageSearchField = {
  field: string;
  label: string;
  type: PageSearchFieldType;
  searchSpan: 1 | 2 | 3 | 4 | 5;
  group?: string;
  options?: PageSearchFieldOption[];
  /**
   * 부모 select 필드의 field 이름. 지정하면 이 필드는 부모·자식 관계의 자식 콤보가 된다:
   * 부모가 비어 있으면 선택할 수 없고, 부모를 고르면 parentValue가 부모 값과 같은 선택지만 보이며,
   * 부모 값이 바뀌거나 비워지면 이 필드의 값은 초기화된다.
   */
  dependsOn?: string;
  required?: boolean;
  /** false이면 select 필드의 빈 값 "전체" 선택지를 숨긴다. */
  allowEmpty?: boolean;
  /**
   * true이면 select 필드를 여러 개 고를 수 있다. 값은 선택한 option.value를 쉼표(,)로 이은 문자열이고
   * 아무것도 고르지 않으면 빈 문자열(전체)이다. option.value에는 쉼표를 쓰지 않는다.
   */
  multiple?: boolean;
  defaultValue?: F1GridDateRangeDefault;
  inputFormat?: F1GridInputFormat;
  sanitizeInput?: (value: string) => string;
};

/** 자식 콤보에 보여 줄 선택지. dependsOn이 없으면 전체, 있으면 부모 값이 같은 선택지만(부모가 비면 없음). */
export function getDependentOptions(
  field: PageSearchField,
  parentValue: PageSearchFieldValue | undefined,
): PageSearchFieldOption[] {
  const options = field.options ?? [];
  if (!field.dependsOn) return options;
  if (parentValue === null || parentValue === undefined || typeof parentValue === 'object') return [];
  const parent = String(parentValue).trim();
  if (!parent) return [];
  return options.filter((option) => option.parentValue !== undefined && String(option.parentValue) === parent);
}

export function isPageSearchValues(
  value: unknown,
): value is Record<string, PageSearchFieldValue> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

  return Object.values(value).every((item) => {
    if (
      item === null ||
      typeof item === 'string' ||
      typeof item === 'number' ||
      typeof item === 'boolean'
    ) {
      return true;
    }
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    return Object.entries(item).every(
      ([key, endpoint]) =>
        (key === 'from' || key === 'to') && typeof endpoint === 'string',
    );
  });
}

const SEARCH_FIELD_TYPES = new Set<PageSearchFieldType>([
  'text',
  'number',
  'decimal',
  'currency',
  'date',
  'select',
  'checkbox',
]);

function resolveSearchType(type?: F1GridEditorType): PageSearchFieldType {
  if (type === 'progress') return 'number';
  if (type && SEARCH_FIELD_TYPES.has(type as PageSearchFieldType)) {
    return type as PageSearchFieldType;
  }
  return 'text';
}

export function toPageSearchFields<T extends object>(
  columns: F1GridColumn<T>[],
): PageSearchField[] {
  return columns
    .filter(
      (column) =>
        column.search?.hidden !== true &&
        (column.hidden !== true || column.search !== undefined),
    )
    .sort((left, right) => {
      const leftOrder = left.search?.order;
      const rightOrder = right.search?.order;
      if (leftOrder === undefined && rightOrder === undefined) return 0;
      if (leftOrder === undefined) return 1;
      if (rightOrder === undefined) return -1;
      return leftOrder - rightOrder;
    })
    .map((column) => ({
      field: String(column.field),
      label: column.search?.label ?? column.headerName,
      type: column.search?.inputType === 'month' ? 'month' : resolveSearchType(column.type),
      searchSpan: column.search?.span ?? 1,
      ...(column.search?.group ? { group: column.search.group } : {}),
      ...(column.options ? { options: column.options } : {}),
      ...(column.search?.required ? { required: true } : {}),
      ...(column.search?.allowEmpty === false ? { allowEmpty: false } : {}),
      ...(column.inputFormat ? { inputFormat: column.inputFormat } : {}),
      ...(column.sanitizeInput ? { sanitizeInput: column.sanitizeInput } : {}),
      ...(column.search?.defaultValue
        ? { defaultValue: column.search.defaultValue }
        : {}),
    }));
}

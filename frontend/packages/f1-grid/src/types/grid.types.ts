import type { CSSProperties, ReactNode } from 'react';

export type F1GridRowId = string | number;

export type F1GridSavedRow<T extends object> = {
  previousRowId: F1GridRowId;
  row: T;
};

export type F1GridRowState = 'normal' | 'inserted' | 'updated' | 'deleted';

export type F1GridTrailingZeros = 'FIXED' | 'AUTO';
export type F1GridRoundingMode = 'HALF_UP' | 'UP' | 'DOWN';

export interface F1GridDecimalOptions {
  /** 소수점 자릿수 */
  places?: number;
  trailingZeros?: F1GridTrailingZeros;
  rounding?: F1GridRoundingMode;
}

export type F1GridEditorType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'decimal'
  | 'currency'
  /** 0~100 진행률. 편집·정렬·필터는 number와 같고 셀은 막대로 보여 준다. */
  | 'progress'
  | 'checkbox'
  | 'date'
  | 'datetime'
  | 'time'
  | 'select'
  | 'autocomplete'
  | 'user'
  | 'code'
  | 'image'
  | 'rownumber';

export type F1GridOption = {
  value: string | number | boolean;
  label: string;
};

export type F1GridUserOption = {
  value: string | number;
  label: string;
  avatarUrl?: string | null;
  positionName?: string | null;
  departmentName?: string | null;
};

export type F1GridDraftValue = string | number | null | Array<string | number>;

export type F1GridNumberFormat = 'number' | 'decimal' | 'currency';

export type F1GridInputFormat =
  | {
      type: 'digits';
      groupSizes?: number[];
      separator?: string;
      maxDigits?: number;
      validDigitCounts?: number[];
    }
  | { type: 'korean-phone'; maxDigits?: number };

export type F1GridFormMode = 'create' | 'edit';

export type F1GridDateDefault =
  | { type: 'fixed'; year: number; month: number; day: number }
  | {
      type: 'systemDate';
      offset?: { years?: number; months?: number; days?: number };
    };

export type F1GridDateRangeDefault = {
  from?: F1GridDateDefault;
  to?: F1GridDateDefault;
};

export type F1GridColumnFormOptions<T extends object> = {
  hidden?: boolean;
  readOnly?: boolean | ((row: T, mode: F1GridFormMode) => boolean);
  label?: string | ((row: T) => string);
  disabled?: boolean | ((row: T, mode: F1GridFormMode) => boolean);
  group?: string;
  order?: number;
  /**
   * 섹션(그룹) 순서. 지정하지 않으면 섹션은 그 그룹의 칸이 컬럼 목록에서 처음 나온 순서로 놓인다.
   * 목록에서는 앞쪽에 두고 싶은 컬럼(예: 사원 사진)의 폼 섹션을 맨 아래로 보내야 할 때처럼, 컬럼 위치와 섹션 위치가 다를 때 큰 값을 준다.
   * 한 섹션 안에 여러 값이 있으면 최솟값을 쓰고, 지정하지 않은 섹션은 나타나는 순서(0부터)를 순번으로 본다.
   */
  groupOrder?: number;
  span?: 1 | 2 | 3;
  /**
   * 3칸 배치(1280px 이상)에서 이 칸을 항상 새 줄 첫 칸에서 시작한다. 이전 줄에 남은 칸은 비워 둔다.
   * 줄을 다 채우지 않고 다음 줄로 넘기고 싶을 때(예: 2칸만 둔 줄 다음 줄) 쓴다. 좁은 화면 배치에는 영향이 없다.
   */
  newRow?: boolean;
  multiple?: boolean;
  /** 행 폼의 텍스트 칸을 비밀번호 입력(`type="password"`)으로 가린다. 목록 셀 표시와 값 저장에는 영향이 없다. */
  inputType?: 'password';
  /** 칸 아래에 보여 주는 안내 문구(검증 오류가 있으면 오류가 우선한다). 행마다 달라지면 함수로 지정한다. */
  helperText?: string | ((row: T) => string);
  /**
   * 행 폼에 칸을 보일지 직접 정한다. 지정하면 "수정 가능한 칸만 보인다"는 기본 규칙 대신 이 값을 쓴다.
   * 수정할 수 없는 칸(예: 수정 시 변경 불가인 사번)을 읽기 전용으로 보여 줄 때 쓴다. 입력 가능 여부는 `editable`/`form.readOnly`가 따로 정한다.
   */
  visible?: boolean | ((row: T) => boolean);
  targetField?: keyof T;
  targetLabel?: string;
};

export type F1GridColumnSearchOptions = {
  hidden?: boolean;
  label?: string;
  group?: string;
  order?: number;
  span?: 1 | 2 | 3 | 4 | 5;
  required?: boolean;
  /**
   * select 검색 필드에서 빈 값 선택지("전체")를 숨긴다. 기본값이 항상 채워지는 필드(예: 상태 정상/취소/전체)에 쓴다.
   * false가 아니면 기존처럼 빈 값 "전체" 선택지를 보여 준다.
   */
  allowEmpty?: boolean;
  /** 검색 입력 방식. 'month'이면 달력(연·월)으로 월(YYYYMM)을 고른다. 값은 열 type과 무관하게 문자열이다. */
  inputType?: 'month';
  defaultValue?: F1GridDateRangeDefault;
};

export type F1GridRowFormContext<T extends object> = {
  mode: F1GridFormMode;
  row: T;
};

export type F1GridRowFormApplyContext<T extends object> = {
  mode: F1GridFormMode;
  originalRow?: T;
  draftRow: T;
};

export type F1GridRowFormPlugin<T extends object> = {
  id?: string;
  enabled?: boolean;
  getTitle?: (context: F1GridRowFormContext<T>) => string;
  getDescription?: (context: F1GridRowFormContext<T>) => string;
  onBeforeApply?: (context: F1GridRowFormApplyContext<T>) => boolean | void;
};

export type F1GridEditContext<T extends object> = {
  row: T;
  rowId: F1GridRowId;
  column: F1GridColumn<T>;
  field: keyof T;
  value: unknown;
  defaultValue: string;
};

export type F1GridCellRenderContext<T extends object> = {
  row: T;
  rowId: F1GridRowId;
  column: F1GridColumn<T>;
  field: keyof T;
  value: unknown;
  rowIndex: number;
  /** `highlightSearch` 컬럼에만 전달되는 통합검색어. */
  highlightKeyword?: string;
};

export type F1GridCellProps = {
  className?: string;
  style?: CSSProperties;
  title?: string;
  'aria-label'?: string;
};

export type F1GridEditLifecycle<T extends object> = (
  context: F1GridEditContext<T>,
) => boolean | void;

export type F1GridEditorPlugin<T extends object> = {
  id?: string;
  name?: string;
  enabled?: boolean;
  canEdit?: (context: F1GridEditContext<T>) => boolean;
  createEditor?: (context: F1GridEditContext<T>) => ReactNode;
  startEdit?: (context: F1GridEditContext<T>) => boolean | void;
  endEdit?: (context: F1GridEditContext<T>) => boolean | void;
};

export type F1GridColumn<T extends object> = {
  field: keyof T;
  headerName: string;
  summaryType?: 'sum' | 'average' | 'min' | 'max';
  headerGroup?: string;
  form?: F1GridColumnFormOptions<T>;
  search?: F1GridColumnSearchOptions;
  /** true이면 Grid의 `highlightKeyword`와 일치하는 글자를 빨간색으로 표시한다. 기본 텍스트 셀은 자동 적용되고, `renderCell` 컬럼은 context.highlightKeyword를 `F1GridHighlightText`에 넘겨 직접 적용한다. */
  highlightSearch?: boolean;
  getValue?: (row: T) => unknown;
  onValueChange?: (row: T, value: unknown) => Partial<T>;
  /** `false`면 붙여넣기에서 이 칸을 건너뛴다. 값과 표시 글자가 따로인 선택창 칸처럼 글자를 그대로 넣으면 안 되는 칸에 쓴다. 기본값 `true`. */
  pasteable?: boolean;
  /** Delete 키로 이 칸을 비울 때 대신 적용할 변경분. 표시 글자나 연동 칸까지 함께 비울 때 쓴다. 없으면 이 칸만 빈 값이 된다. */
  onClear?: (row: T) => Partial<T>;
  width?: number;
  flex?: number;
  maxWidth?: number;
  editable?: boolean | ((row: T) => boolean);
  /** 일괄 입력 opt-in. 함수는 기준 행과 대상 행의 업무 호환성을 판정한다. */
  bulkEdit?: boolean | ((row: T, sourceRow: T) => boolean);
  type?: F1GridEditorType;
  /** `progress` 컬럼의 행별 막대 색(예: 상태 색). 생략하면 기본 파랑·완료 초록이다. */
  progressColor?: (row: T) => string | undefined;
  format?: string;
  decimalPlaces?: number;
  /** 숫자 원문을 십진 문자열로 보존한다. 기본값은 기존 숫자 변환이다. */
  exactDecimal?: boolean;
  /** 소수점 설정을 한 번에 지정한다(예: `decimal: { places: 2, trailingZeros: 'AUTO', rounding: 'DOWN' }`). 지정한 항목만 정책보다 우선하며, 개별 옵션(decimalPlaces 등)보다 우선한다. */
  decimal?: F1GridDecimalOptions;
  /** 소수점 0 표시: FIXED(항상 자리수만큼, 기본) / AUTO(값이 있을 때만). 미지정 시 정책 관리 값. */
  trailingZeros?: F1GridTrailingZeros;
  /** 반올림 방식: HALF_UP(반올림) / UP(올림) / DOWN(내림). 미지정 시 정책 관리 값. */
  rounding?: F1GridRoundingMode;
  options?: F1GridOption[];
  userOptions?: F1GridUserOption[];
  selectOptionIcon?: (option: F1GridOption) => ReactNode;
  required?: boolean;
  /**
   * 헤더와 행 폼 라벨에 필수 표시(*)만 보여 주고 검증은 하지 않는다.
   * 행마다 조건부로 필수인 칸(예: 단가를 입력할 때만 적용일이 필수)처럼 `required`를 쓰면 빈 행이 모두 검증 오류가 되는 경우에 쓴다.
   */
  requiredMark?: boolean;
  validation?: { unique?: boolean | 'digits' };
  inputFormat?: F1GridInputFormat;
  sanitizeInput?: (value: string) => string;
  min?: number;
  max?: number;
  validate?: (value: T[keyof T], row: T) => string | boolean;
  onOpenCodePicker?: (
    row: T,
    applyPatch: (changes: Partial<T>) => void,
  ) => Partial<T> | undefined;
  /** `type: 'image'` 칸의 표시·저장 옵션. `shape: 'circle'`이면 셀·행 폼 미리보기를 원형(48px)으로, `fallbackText`가 있으면 이미지가 없을 때 아이콘 대신 그 글자(예: 이름 첫 글자)를 원 안에 표시한다. */
  imageOptions?: {
    shape?: 'circle';
    fallbackText?: (row: T) => string;
    /** 행 폼에서 큰 미리보기(한 변 px)와 "선택/삭제" 버튼, 안내문(`form.helperText`)을 나란히 보여 준다. 없으면 기존의 작은 표시. */
    formSize?: number;
    /** 지정하면 PNG·JPEG·WEBP(10MB 이하)를 받아 브라우저에서 긴 변 `maxSide`px JPEG로 줄여 저장한다(결과 길이 `maxLength` 이하). 없으면 PNG·JPEG 512KB 이하 그대로. */
    compress?: { maxSide: number; maxLength: number };
  };
  renderCell?: (context: F1GridCellRenderContext<T>) => ReactNode;
  getCellStyle?: (
    context: F1GridCellRenderContext<T>,
  ) => CSSProperties | undefined;
  getCellProps?: (
    context: F1GridCellRenderContext<T>,
  ) => F1GridCellProps | undefined;
  align?: 'left' | 'center' | 'right';
  headerAlign?: 'left' | 'center' | 'right';
  wrapText?: boolean;
  /** Multiline cell values increase this row's height unless the user resized the row manually. */
  multiLineRows?: boolean;
  mergeRows?: boolean;
  headerCheckbox?: boolean;
  hidden?: boolean;
  pinned?: F1GridPinSide;
  selectOnFocus?: boolean;
  syncWithTreeCheckbox?: boolean;
};

export type F1GridValidateOptions = {
  /** true이면 추가·수정한 행만 검증하고 변경하지 않은 행은 검증과 오류 표시에서 제외한다. */
  changedOnly?: boolean;
};

export type F1GridChanges<T> = {
  insertedRows: T[];
  updatedRows: T[];
  deletedRows: T[];
};

export type F1GridSortDirection = 'asc' | 'desc';

export type F1GridSort<T extends object> = {
  field: keyof T;
  direction: F1GridSortDirection;
};

export type F1GridFilterOperator =
  | 'equals'
  | 'notEquals'
  | 'contains'
  | 'startsWith'
  | 'endsWith'
  | 'greaterThan'
  | 'lessThan'
  | 'greaterThanOrEqual'
  | 'lessThanOrEqual'
  | 'between'
  | 'isEmpty'
  | 'isNotEmpty';

export type F1GridFilter<T extends object> = {
  field: keyof T;
  operator: F1GridFilterOperator;
  value?: unknown;
  value2?: unknown;
};

export type F1GridPinSide = 'left' | 'right';

export type F1GridRowProjection<T extends object> = {
  rows: T[];
};

export type F1GridDataSourceQuery<T extends object> = {
  offset: number;
  limit: number;
  sorts: F1GridSort<T>[];
  filters: F1GridFilter<T>[];
  signal: AbortSignal;
};

export type F1GridDataSourceResult<T extends object> = {
  rows: T[];
  totalRowCount: number;
};

export type F1GridDataSource<T extends object> = {
  pageSize?: number;
  load(query: F1GridDataSourceQuery<T>): Promise<F1GridDataSourceResult<T>>;
};

/** F1Tree가 내부적으로 주입하는 트리 전용 컨텍스트 메뉴 확장 포인트. 일반 F1Grid 사용 화면에서는 지정하지 않는다. */
export type F1GridContextMenuTreeConfig = {
  onAddRoot: () => void;
  onAddChild: (targetRowId?: F1GridRowId) => void;
  addRootLabel?: string;
  addChildLabel?: string;
  addRootDisabled?: boolean;
  isAddChildDisabled?: (targetRowId?: F1GridRowId) => boolean;
  /** 추가·편집 외에 우클릭한 행 대상으로 실행할 사용자 정의 항목(예: 편집, 사용안함). 지정하지 않으면 그리지 않는다. */
  items?: F1GridContextMenuTreeItem[];
};

export type F1GridContextMenuTreeItem = {
  key: string;
  label: string;
  disabled?: (targetRowId?: F1GridRowId) => boolean;
  onClick: (targetRowId?: F1GridRowId) => void;
};

export type F1GridValidationError = {
  rowId: F1GridRowId;
  field: string;
  message: string;
};

export type F1GridProps<T extends object> = {
  rows?: T[];
  features?: Array<{ ftype: 'summary'; dock: 'top' | 'bottom' }>;
  dataSource?: F1GridDataSource<T>;
  onDataSourceError?: (error: Error) => void;
  columns: F1GridColumn<T>[];
  rowKey: keyof T;
  /** 768px 미만에서는 미지정 시 편집 가능 Grid의 행 폼이 기본 활성화된다. enabled: false로 끌 수 있다. */
  rowFormPlugin?: F1GridRowFormPlugin<T>;
  ariaLabel?: string;
  columnLine?: boolean;
  stripeRows?: boolean;
  /** 조회에 적용된 통합검색어. `highlightSearch` 컬럼에서 일치 글자를 빨간색으로 표시한다. */
  highlightKeyword?: string;
  storageKey?: string;
  height?: number | string;
  minHeight?: number | string;
  maxHeight?: number | string;
  rowHeight?: number;
  minRowHeight?: number;
  maxRowHeight?: number;
  resizableRows?: boolean;
  resizableColumns?: boolean;
  minColumnWidth?: number;
  virtualizeRows?: boolean;
  virtualizeColumns?: boolean;
  rowOverscan?: number;
  columnOverscan?: number;
  fixedRowHeightThreshold?: number;
  queryWorkerThreshold?: number;
  disableQueryWorker?: boolean;
  showCheckbox?: boolean;
  selectionMode?: 'cell' | 'row';
  multiSelect?: boolean;
  isRowSelectable?: (row: T) => boolean;
  createRow?: () => T;
  createDuplicate?: (row: T) => T;
  editorPlugins?: F1GridEditorPlugin<T>[];
  editors?: F1GridEditorPlugin<T>[];
  onBeforeEdit?: F1GridEditLifecycle<T>;
  beforeEdit?: F1GridEditLifecycle<T>;
  onAfterEdit?: F1GridEditLifecycle<T>;
  afterEdit?: F1GridEditLifecycle<T>;
  onChangesChange?: (changes: F1GridChanges<T>) => void;
  onSelectionChange?: (rowIds: F1GridRowId[]) => void;
  onValidationErrors?: (errors: F1GridValidationError[]) => void;
  initialSelectedRowIds?: F1GridRowId[];
  rowProjection?: (rows: T[]) => F1GridRowProjection<T>;
  cellAdornment?: (row: T, column: F1GridColumn<T>) => ReactNode;
  disableSorting?: boolean;
  disableFiltering?: boolean;
  disableContextMenu?: boolean;
  selectRowOnContextMenu?: boolean;
  canExportExcel?: boolean;
  excelFileName?: string;
  /** 지정하면 `엑셀 내보내기`가 화면의 행 대신 이 함수를 부른다(서버 전체 결과 내보내기). 화면에 보이는 컬럼(소수점 정책 반영)을 받는다. */
  onExportExcel?: (columns: F1GridColumn<T>[]) => void;
  allowAddRootInContextMenu?: boolean;
  allowAddRowInContextMenu?: boolean;
  /** `위에/아래에 행 삽입` 메뉴. 저장 순서가 따로 정해지는 화면은 끈다. 기본값 `true`. */
  allowInsertRowInContextMenu?: boolean;
  allowDuplicateRowInContextMenu?: boolean;
  allowDeleteRowInContextMenu?: boolean;
  deleteMenuDisabled?: boolean;
  loading?: boolean;
  treeContextMenu?: F1GridContextMenuTreeConfig;
};

export type F1GridRef<T extends object> = {
  getSelectedRows(): T[];
  getSelectedRowIds(): F1GridRowId[];
  clearSelection(): void;
  setSelectedRowIds(rowIds: F1GridRowId[]): void;
  addRow(row?: Partial<T>): void;
  deleteSelectedRows(): void;
  restoreDeletedRows(): void;
  duplicateSelectedRows(): void;
  getRows(): T[];
  getActiveRows(): T[];
  getChanges(): F1GridChanges<T>;
  acceptSavedRows(savedRows: F1GridSavedRow<T>[]): T[];
  /**
   * 행을 검증한다. 기본은 보이는 모든 행이고, `changedOnly: true`이면 추가·수정한 행만 검증한다.
   * 저장 데이터가 불완전한 기존 행이 있어도 변경하지 않은 행 때문에 저장이 막히지 않게 할 때 쓴다.
   */
  validate(options?: F1GridValidateOptions): boolean;
  startEdit(rowId: F1GridRowId, field: keyof T): void;
  stopEdit(): void;
  setCellValue(rowId: F1GridRowId, field: keyof T, value: unknown): void;
};

export type F1TreeNodeIconContext<T extends object> = {
  row: T;
  rowId: F1GridRowId;
  depth: number;
  expanded: boolean;
  hasChildren: boolean;
};

export type F1TreeProps<T extends object> = Omit<
  F1GridProps<T>,
  'rowProjection' | 'cellAdornment'
> & {
  rows: T[];
  parentKey: keyof T;
  treeColumn: keyof T;
  treeCheckbox?: boolean;
  /** 트리 컬럼의 펼침 화살표 뒤, 텍스트 앞에 그릴 노드 아이콘(예: 폴더). 지정하지 않으면 아이콘을 그리지 않는다. */
  treeNodeIcon?: (node: F1TreeNodeIconContext<T>) => ReactNode;
  defaultExpandAll?: boolean;
  defaultExpanded?: 'all' | 'root' | F1GridRowId[];
  getRowOrder?: (row: T) => number;
  onDeleteBlocked?: (rowIds: F1GridRowId[]) => void;
  onTreeCheckboxChange?: (rowIds: F1GridRowId[]) => void;
  isDeleteDisabled?: (row: T) => boolean;
};

export type F1TreeRef<T extends object> = F1GridRef<T> & {
  addChildRow(parentId: F1GridRowId, row?: Partial<T>): void;
  expandRow(rowId: F1GridRowId): void;
  collapseRow(rowId: F1GridRowId): void;
  expandAll(): void;
  collapseAll(): void;
  isExpanded(rowId: F1GridRowId): boolean;
};

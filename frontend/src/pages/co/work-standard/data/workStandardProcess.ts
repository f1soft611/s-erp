import type { F1GridColumn, F1GridOption } from '../../../../shared/components/f1-grid';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import { isProcessRowEditable } from '../services/workStandardRules';
import type {
  WorkStandardProcessRow,
  WorkStandardProcessSource,
} from '../types/workStandard.types';

const toOptions = (values: string[]): F1GridOption[] =>
  values.map((value) => ({ value, label: value }));

/** 공정 마스터 연결 전까지 사용하는 화면 확인용 옵션 */
export const PROCESS_GROUP_OPTIONS = toOptions(['해동', '배합', '가열', '검수', '성형', '포장']);
export const PROCESS_NAME_OPTIONS = toOptions([
  '해동',
  '투입',
  '가열',
  '냉각',
  '교반',
  '검수(배합)',
  '성형',
  '포장',
]);

const SOURCE_LABELS: Record<WorkStandardProcessSource, string> = { group: '품군', self: '자체' };

export function createEmptyProcessRow(source: WorkStandardProcessSource = 'self'): WorkStandardProcessRow {
  return {
    rowId: `process-new-${crypto.randomUUID()}`,
    source,
    processGroup: '',
    processName: '',
    inputMaterials: '',
    description: '',
    important: false,
    place: '',
    equipment: '',
    container: '',
    method: '',
    tempFrom: 0,
    tempTo: 0,
    tempTol: 0,
    durationFrom: 0,
    durationTo: 0,
    durationTol: 0,
    rpmFrom: 0,
    rpmTo: 0,
    rpmTol: 0,
    filterTool: '',
    filterValue: 0,
    filterUnit: '',
    itemName: '',
    box: '',
    qty: 0,
    area: 0,
    workMinutes: 0,
    remark: '',
  };
}

export function duplicateProcessRow(row: WorkStandardProcessRow): WorkStandardProcessRow {
  return { ...row, source: 'self', rowId: createEmptyProcessRow().rowId };
}

type ProcessColumnOptions = {
  disabled: boolean;
  /** 공정관리에서 선택해 추가한 값처럼 기본 옵션에 없는 공정그룹·공정명 */
  extraGroups?: string[];
  extraNames?: string[];
};

const mergeOptions = (base: F1GridOption[], extra: string[] = []): F1GridOption[] => {
  const known = new Set(base.map((option) => String(option.value)));
  const added = [...new Set(extra)].filter((value) => value && !known.has(value));
  return added.length === 0 ? base : [...base, ...toOptions(added)];
};

export function createProcessColumns({
  disabled,
  extraGroups,
  extraNames,
}: ProcessColumnOptions): F1GridColumn<WorkStandardProcessRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const editable = (row: WorkStandardProcessRow) => !disabled && isProcessRowEditable(row);
  const lockedStyle = ({ row }: { row: WorkStandardProcessRow }) =>
    isProcessRowEditable(row) ? undefined : { backgroundColor: 'rgba(128, 128, 128, 0.12)' };
  const numberColumn = (
    field: keyof WorkStandardProcessRow & keyof typeof contract,
    headerName: string,
    headerGroup?: string,
  ): F1GridColumn<WorkStandardProcessRow> => ({
    field,
    headerName,
    ...decimalColumnOptions(contract, String(field)),
    headerGroup,
    width: 72,
    align: 'right',
    editable,
    min: 0,
    getCellStyle: lockedStyle,
  });
  const textColumn = (
    field: keyof WorkStandardProcessRow,
    headerName: string,
    width: number,
    headerGroup?: string,
  ): F1GridColumn<WorkStandardProcessRow> => ({
    field,
    headerName,
    type: 'text',
    headerGroup,
    width,
    editable,
    getCellStyle: lockedStyle,
  });

  return [
    {
      field: 'rowId',
      headerName: '순서',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      form: { hidden: true },
      search: { hidden: true },
    },
    {
      field: 'source',
      headerName: '출처',
      type: 'text',
      width: 64,
      align: 'center',
      pinned: 'left',
      editable: false,
      getValue: (row) => SOURCE_LABELS[row.source],
      getCellStyle: lockedStyle,
    },
    {
      field: 'processGroup',
      headerName: '공정그룹',
      type: 'select',
      options: mergeOptions(PROCESS_GROUP_OPTIONS, extraGroups),
      width: 96,
      align: 'center',
      pinned: 'left',
      editable,
      getCellStyle: lockedStyle,
    },
    {
      field: 'processName',
      headerName: '공정명',
      type: 'select',
      options: mergeOptions(PROCESS_NAME_OPTIONS, extraNames),
      width: 110,
      align: 'center',
      pinned: 'left',
      editable,
      required: true,
      getCellStyle: lockedStyle,
    },
    {
      field: 'description',
      headerName: '작업설명',
      type: 'text',
      width: 320,
      pinned: 'left',
      editable,
      wrapText: true,
      required: true,
      getCellStyle: lockedStyle,
    },
    textColumn('inputMaterials', '투입원료', 140),
    { field: 'important', headerName: '중요', type: 'checkbox', width: 56, align: 'center', editable, getCellStyle: lockedStyle },
    textColumn('place', '장소', 96),
    textColumn('equipment', '설비', 110),
    textColumn('container', '용기', 96),
    textColumn('method', '방법', 96),
    numberColumn('tempFrom', 'FR', '온도(℃)'),
    numberColumn('tempTo', 'TO', '온도(℃)'),
    numberColumn('tempTol', '오차', '온도(℃)'),
    numberColumn('durationFrom', 'FR', '지속시간(분)'),
    numberColumn('durationTo', 'TO', '지속시간(분)'),
    numberColumn('durationTol', '오차', '지속시간(분)'),
    numberColumn('rpmFrom', 'FR', '속도(RPM)'),
    numberColumn('rpmTo', 'TO', '속도(RPM)'),
    numberColumn('rpmTol', '오차', '속도(RPM)'),
    textColumn('filterTool', '도구', 80, '여과'),
    numberColumn('filterValue', '수치', '여과'),
    textColumn('filterUnit', '단위', 64, '여과'),
    textColumn('itemName', '항목', 96),
    textColumn('box', '박스', 80),
    numberColumn('qty', '수량'),
    numberColumn('area', '면적'),
    numberColumn('workMinutes', '작업시간(분)'),
    textColumn('remark', '보완사항', 200),
  ];
}

import { createElement } from 'react';
import { Button } from '@mui/material';
import type { F1GridColumn } from '../../../../shared/components/f1-grid';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import { isProcessRowEditable } from '../services/workStandardRules';
import type {
  WorkStandardProcessOption,
  WorkStandardProcessRow,
  WorkStandardProcessSource,
} from '../types/workStandard.types';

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
  onChooseProcess: (row: WorkStandardProcessRow) => void;
  onOpenProcessPicker: (
    row: WorkStandardProcessRow,
    applyPatch: (changes: Partial<WorkStandardProcessRow>) => void,
  ) => void;
  onChooseInputMaterials: (row: WorkStandardProcessRow) => void;
  onOpenInputPicker: (
    row: WorkStandardProcessRow,
    applyPatch: (changes: Partial<WorkStandardProcessRow>) => void,
  ) => void;
};

function isProcessOption(value: unknown): value is WorkStandardProcessOption {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'processMapId' in value &&
    typeof value.processMapId === 'number' &&
    'groupId' in value &&
    typeof value.groupId === 'number' &&
    'groupName' in value &&
    typeof value.groupName === 'string' &&
    'processId' in value &&
    typeof value.processId === 'number' &&
    'processName' in value &&
    typeof value.processName === 'string'
  );
}

export function createProcessColumns({
  disabled,
  onChooseProcess,
  onOpenProcessPicker,
  onChooseInputMaterials,
  onOpenInputPicker,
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
      field: 'processGroup',
      headerName: '작업장',
      type: 'text',
      width: 96,
      align: 'center',
      pinned: 'left',
      editable: false,
      getCellStyle: lockedStyle,
    },
    {
      field: 'processName',
      headerName: '공정명',
      type: 'code',
      width: 110,
      align: 'center',
      pinned: 'left',
      editable,
      required: true,
      getCellStyle: lockedStyle,
      onValueChange: (_row, value) => {
        if (!isProcessOption(value)) return {};
        return {
          processMapId: value.processMapId,
          processId: value.processId,
          groupId: value.groupId,
          groupName: value.groupName,
          processGroup: value.groupName,
          processName: value.processName,
        };
      },
      onOpenCodePicker: (row, applyPatch) => {
        onOpenProcessPicker(row, applyPatch);
        return undefined;
      },
      renderCell: ({ row }) =>
        editable(row)
          ? createElement(
              Button,
              {
                size: 'small',
                onClick: (event) => {
                  event.stopPropagation();
                  onChooseProcess(row);
                },
                'aria-label': `공정 선택: ${row.processName}`,
              },
              row.processName || '선택',
            )
          : row.processName,
    },
    {
      field: 'description',
      headerName: '작업설명',
      type: 'textarea',
      width: 320,
      pinned: 'left',
      editable,
      wrapText: true,
      multiLineRows: true,
      required: true,
      getCellStyle: (context) => ({
        ...lockedStyle(context),
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
      }),
    },
    {
      field: 'inputMaterials',
      headerName: '투입원료',
      type: 'code',
      width: 140,
      editable,
      getCellStyle: lockedStyle,
      onValueChange: (_row, value) => ({ inputMaterials: String(value ?? '') }),
      onOpenCodePicker: (row, applyPatch) => {
        onOpenInputPicker(row, applyPatch);
        return undefined;
      },
      renderCell: ({ row }) =>
        editable(row)
          ? createElement(
              Button,
              {
                size: 'small',
                onClick: (event) => {
                  event.stopPropagation();
                  onChooseInputMaterials(row);
                },
                'aria-label': `투입원료 선택: ${row.inputMaterials}`,
              },
              row.inputMaterials || '선택',
            )
          : row.inputMaterials,
    },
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

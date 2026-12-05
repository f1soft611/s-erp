import type {
  F1GridChanges,
  F1GridColumn,
} from '../../../../shared/components/f1-grid';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import type { WorkStandardFormulaRow } from '../types/workStandard.types';
import { validateInputOrder } from '../services/workStandardRules';
import { BOM_TYPE_OPTIONS } from './workStandard.data';

export type OpenFormulaMaterialPicker = (
  applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void,
) => void;

export function createFormulaRow(): WorkStandardFormulaRow {
  return {
    rowId: `formula-new-${crypto.randomUUID()}`,
    inputOrder: '',
    materialId: null,
    materialCode: '',
    materialName: '',
    spec: '',
    unit: '',
    contentPercent: 0,
    consumeProcess: '',
    bomType: '',
    materialDissolving: false,
    validFrom: '',
    validTo: '',
  };
}

export function duplicateFormulaRow(row: WorkStandardFormulaRow): WorkStandardFormulaRow {
  return { ...row, rowId: createFormulaRow().rowId };
}

export function resolveActiveFormulaRows(
  baseRows: WorkStandardFormulaRow[],
  changes: F1GridChanges<WorkStandardFormulaRow>,
): WorkStandardFormulaRow[] {
  const deletedIds = new Set(changes.deletedRows.map((row) => row.rowId));
  const updatedById = new Map(changes.updatedRows.map((row) => [row.rowId, row]));
  return [
    ...baseRows
      .filter((row) => !deletedIds.has(row.rowId))
      .map((row) => updatedById.get(row.rowId) ?? row),
    ...changes.insertedRows.filter((row) => !deletedIds.has(row.rowId)),
  ];
}

type FormulaColumnOptions = {
  disabled: boolean;
  onOpenMaterialPicker: OpenFormulaMaterialPicker;
};

export function createFormulaColumns({
  disabled,
  onOpenMaterialPicker,
}: FormulaColumnOptions): F1GridColumn<WorkStandardFormulaRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  return [
    {
      field: 'inputOrder',
      headerName: '투입순서',
      type: 'text',
      width: 100,
      editable: !disabled,
      required: true,
      validate: (value) => {
        if (!String(value ?? '').trim()) return '투입순서를 입력해 주세요.';
        return validateInputOrder(String(value)) ?? true;
      },
    },
    {
      field: 'materialCode',
      headerName: '원료코드',
      type: 'code',
      width: 120,
      editable: !disabled,
      required: true,
      validate: (value) => (String(value ?? '').trim() ? true : '원료를 선택해 주세요.'),
      onValueChange: (_row, value) => {
        if (!isMasterPickerOption(value)) {
          throw new Error('원료 선택 항목을 확인해 주세요.');
        }
        return toFormulaMaterialPatch(value);
      },
      onOpenCodePicker: (_row, applyPatch) => {
        if (!disabled) onOpenMaterialPicker(applyPatch);
        return undefined;
      },
    },
    { field: 'materialName', headerName: '원료명', type: 'text', width: 200, editable: false },
    { field: 'spec', headerName: '규격', type: 'text', width: 100, editable: false },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', editable: false },
    {
      field: 'contentPercent',
      headerName: '함량(%)',
      ...decimalColumnOptions(contract, 'contentPercent'),
      width: 100,
      align: 'right',
      editable: !disabled,
      required: true,
      min: 0,
      max: 100,
      validate: (value) => {
        const content = Number(value);
        return Number.isFinite(content) && content >= 0 && content <= 100
          ? true
          : '함량은 0 이상 100 이하여야 합니다.';
      },
    },
    { field: 'consumeProcess', headerName: '소모공정', type: 'text', width: 140, editable: !disabled },
    {
      field: 'bomType',
      headerName: 'BOM구분',
      type: 'select',
      options: BOM_TYPE_OPTIONS,
      width: 110,
      editable: !disabled,
    },
    {
      field: 'materialDissolving',
      headerName: '원료풀기',
      type: 'checkbox',
      width: 90,
      align: 'center',
      editable: !disabled,
    },
    { field: 'validFrom', headerName: '유효기간 FROM', type: 'date', width: 130, editable: !disabled },
    { field: 'validTo', headerName: '유효기간 TO', type: 'date', width: 130, editable: !disabled },
  ];
}

export function toFormulaMaterialPatch(
  option: MasterPickerOption,
): Partial<WorkStandardFormulaRow> {
  const detail = (label: string) =>
    option.details?.find((item) => item.label === label)?.value ?? '';
  return {
    materialId: option.id,
    materialCode: option.code,
    materialName: option.name,
    spec: detail('품목규격'),
    unit: detail('단위'),
  };
}

function isMasterPickerOption(value: unknown): value is MasterPickerOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    'code' in value &&
    typeof value.code === 'string' &&
    'name' in value &&
    typeof value.name === 'string'
  );
}

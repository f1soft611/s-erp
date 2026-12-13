import type {
  F1GridChanges,
  F1GridColumn,
  F1GridOption,
} from '../../../../shared/components/f1-grid';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import type { WorkStandardFormulaRow } from '../types/workStandard.types';
import { validateInputOrder } from '../services/workStandardRules';
import { BOM_TYPE_PURCHASE, BOM_TYPE_SEMI, SEMI_ACCOUNT_LABEL } from './workStandard.data';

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
    contentWeight: null,
    bomType: BOM_TYPE_PURCHASE,
    materialDissolving: false,
  };
}

export function duplicateFormulaRow(row: WorkStandardFormulaRow): WorkStandardFormulaRow {
  return { ...row, rowId: createFormulaRow().rowId, readOnly: undefined, parentRowId: undefined };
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
  ].filter((row) => !row.readOnly);
}

type FormulaColumnOptions = {
  disabled: boolean;
  /** 공통코드 WORK_STANDARD_BOM_TYPE 항목(구매품·반제품). */
  bomTypeOptions: F1GridOption[];
  /** 원료풀기를 켤 수 있는 행인지(반제품이고 하위 배합이 있을 때). 기본은 BOM 구분이 반제품인 행. */
  canDissolve?: (row: WorkStandardFormulaRow) => boolean;
  onOpenMaterialPicker: OpenFormulaMaterialPicker;
};

export function createFormulaColumns({
  disabled,
  bomTypeOptions,
  canDissolve = (row) => row.bomType === BOM_TYPE_SEMI,
  onOpenMaterialPicker,
}: FormulaColumnOptions): F1GridColumn<WorkStandardFormulaRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const ownRow = (row: WorkStandardFormulaRow) => !disabled && !row.readOnly;
  const readOnlyStyle = ({ row }: { row: WorkStandardFormulaRow }) =>
    row.readOnly ? { color: 'rgba(0, 0, 0, 0.55)', fontStyle: 'italic' } : undefined;
  const readOnlyProps = ({ row }: { row: WorkStandardFormulaRow }) =>
    row.readOnly ? { title: '반제품 배합비(읽기 전용)' } : undefined;
  return [
    {
      field: 'inputOrder',
      headerName: '투입순서',
      type: 'text',
      width: 100,
      align: 'center',
      headerAlign: 'center',
      editable: ownRow,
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
      align: 'center',
      headerAlign: 'center',
      editable: ownRow,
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
    {
      field: 'materialName',
      headerName: '원료명',
      type: 'text',
      width: 220,
      editable: false,
      getCellStyle: readOnlyStyle,
      getCellProps: readOnlyProps,
    },
    { field: 'spec', headerName: '규격', type: 'text', width: 100, editable: false },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', editable: false },
    {
      field: 'contentPercent',
      headerName: '함량(%)',
      ...decimalColumnOptions(contract, 'contentPercent'),
      width: 100,
      align: 'right',
      summaryType: 'sum',
      // 합계는 최상위 행만 센다. 읽기 전용 하위 행은 null을 돌려 집계에서 빠지고, 표시는 원래 값으로 돌아간다.
      getValue: (row) => (row.readOnly ? null : row.contentPercent),
      editable: ownRow,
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
    {
      field: 'contentWeight',
      headerName: '중량(1판기준)',
      ...decimalColumnOptions(contract, 'contentWeight'),
      width: 110,
      align: 'right',
      editable: ownRow,
      getValue: (row) => (row.readOnly ? null : row.contentWeight),
      validate: (value) => {
        if (value === null || value === undefined || value === '') return true;
        const weight = Number(value);
        return Number.isFinite(weight) && weight > 0 ? true : '중량은 0보다 커야 합니다.';
      },
    },
    {
      field: 'bomType',
      headerName: 'BOM구분',
      type: 'select',
      options: bomTypeOptions,
      width: 110,
      align: 'center',
      headerAlign: 'center',
      editable: ownRow,
    },
    {
      field: 'materialDissolving',
      headerName: '원료풀기',
      type: 'checkbox',
      width: 90,
      align: 'center',
      editable: (row) => ownRow(row) && canDissolve(row),
    },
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
    // 반제품을 고르면 BOM 구분도 반제품으로 맞춘다. 그 밖의 품목은 구매품이다.
    bomType: detail('품목계정') === SEMI_ACCOUNT_LABEL ? BOM_TYPE_SEMI : BOM_TYPE_PURCHASE,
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

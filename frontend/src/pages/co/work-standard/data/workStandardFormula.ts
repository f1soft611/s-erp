import type {
  F1GridChanges,
  F1GridColumn,
  F1GridOption,
} from '../../../../shared/components/f1-grid';
import { getCellDisplayValue } from '../../../../shared/components/f1-grid/utils/grid.utils';
import type { MaterialPickerOption } from '../../../../shared/components/material-picker';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import type { GridDecimalRule } from '../../../../shared/services/gridDecimalPolicy.service';
import type { WorkStandardFormulaRow } from '../types/workStandard.types';
import { validateInputOrder } from '../services/workStandardRules';
import { BOM_TYPE_PURCHASE, BOM_TYPE_SEMI } from './workStandard.data';

export type OpenFormulaMaterialPicker = (
  applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void,
) => void;

function scaledWeight(value: number): bigint | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const [mantissa, exponentText] = value.toString().toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const exponent = Number(exponentText ?? 0) - fraction.length + 6;
  if (exponent < 0) return null;
  return BigInt(whole + fraction) * 10n ** BigInt(exponent);
}

export function calculateFormulaPercentages(
  weights: (number | null)[],
  rule: GridDecimalRule,
): number[] | null {
  if (weights.length === 0 || weights.some((weight) => weight === null)) return null;
  const scaled = weights.map((weight) => scaledWeight(weight!));
  if (scaled.some((weight) => weight === null)) return null;
  const values = scaled as bigint[];
  const total = values.reduce((sum, weight) => sum + weight, 0n);
  if (total === 0n) return null;
  const factor = 10n ** BigInt(rule.places);
  const target = 100n * factor;
  const numerators = values.map((value) => value * target);
  const rounded = numerators.map((numerator) => {
    const quotient = numerator / total;
    const remainder = numerator % total;
    const increment = rule.rounding === 'UP'
      ? remainder > 0n
      : rule.rounding === 'HALF_UP' && remainder * 2n >= total;
    return quotient + (increment ? 1n : 0n);
  });
  let delta = target - rounded.reduce((sum, value) => sum + value, 0n);
  while (delta !== 0n) {
    const step = delta > 0n ? 1n : -1n;
    let best = -1;
    for (let index = 0; index < rounded.length; index += 1) {
      if (rounded[index] + step < 0n || rounded[index] + step > target) continue;
      const error = numerators[index] - rounded[index] * total;
      const bestError = best < 0 ? 0n : numerators[best] - rounded[best] * total;
      if (best < 0 || (step > 0n ? error > bestError : error < bestError)) best = index;
    }
    if (best < 0) return null;
    rounded[best] += step;
    delta -= step;
  }
  return rounded.map((value) => Number(value) / Number(factor));
}

export function createFormulaRow(): WorkStandardFormulaRow {
  return {
    rowId: `formula-new-${crypto.randomUUID()}`,
    inputOrder: '',
    materialId: null,
    materialCode: '',
    materialName: '',
    spec: '',
    unit: '',
    contentWeight: null,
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
  weightEnabled?: boolean;
  /** 공통코드 WORK_STANDARD_BOM_TYPE 항목(구매품·반제품). */
  bomTypeOptions: F1GridOption[];
  /** 원료풀기를 켤 수 있는 행인지(반제품이고 하위 배합이 있을 때). 기본은 BOM 구분이 반제품인 행. */
  canDissolve?: (row: WorkStandardFormulaRow) => boolean;
  getContentPercent?: (row: WorkStandardFormulaRow) => number;
  onOpenMaterialPicker: OpenFormulaMaterialPicker;
};

export function createFormulaColumns({
  disabled,
  weightEnabled = true,
  bomTypeOptions,
  canDissolve = (row) => row.bomType === BOM_TYPE_SEMI,
  getContentPercent,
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
        if (!isMaterialPickerOption(value)) {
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
      field: 'contentWeight',
      headerName: '중량',
      ...decimalColumnOptions(contract, 'contentWeight'),
      width: 100,
      align: 'right',
      summaryType: 'sum',
      getValue: (row) => (row.readOnly ? null : row.contentWeight),
      renderCell: ({ row, column }) =>
        row.contentWeight == null ? '' : getCellDisplayValue(column, row.contentWeight),
      editable: (row) => weightEnabled && ownRow(row),
      required: true,
      min: 0,
      validate: (value) => value !== null && value !== undefined && value !== ''
        && Number.isFinite(Number(value)) && Number(value) >= 0
        ? true : '중량은 0 이상으로 입력해 주세요.',
    },
    {
      field: 'contentPercent',
      headerName: '함량(%)',
      ...decimalColumnOptions(contract, 'contentPercent'),
      width: 100,
      align: 'right',
      summaryType: 'sum',
      // 합계는 최상위 행만 센다. 읽기 전용 하위 행은 null을 돌려 집계에서 빠지고, 표시는 원래 값으로 돌아간다.
      getValue: (row) => (row.readOnly ? null : getContentPercent?.(row) ?? row.contentPercent),
      editable: false,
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
  option: MaterialPickerOption,
): Partial<WorkStandardFormulaRow> {
  return {
    materialId: option.materialId,
    materialCode: option.materialCode,
    materialName: option.materialName,
    spec: option.materialSpec,
    unit: option.unit,
    // 반제품을 고르면 BOM 구분도 반제품으로 맞춘다. 그 밖의 품목은 구매품이다.
    bomType: option.materialTypeCode === 'SEMI' ? BOM_TYPE_SEMI : BOM_TYPE_PURCHASE,
  };
}

function isMaterialPickerOption(value: unknown): value is MaterialPickerOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    'materialId' in value &&
    typeof value.materialId === 'number' &&
    'materialCode' in value &&
    typeof value.materialCode === 'string' &&
    'materialName' in value &&
    typeof value.materialName === 'string'
  );
}

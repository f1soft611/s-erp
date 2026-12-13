import type { F1GridColumn, F1GridOption } from '../../../../shared/components/f1-grid';
import type { MaterialPickerOption } from '../../../../shared/components/material-picker';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import type {
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';
import { BOM_TYPE_SET, BOM_TYPE_SUB } from './workStandard.data';

type PickerPatchTarget = { materialId: number | null; materialCode: string; materialName: string; unit: string };

export function toMaterialPatch(option: MaterialPickerOption): PickerPatchTarget {
  return {
    materialId: option.materialId,
    materialCode: option.materialCode,
    materialName: option.materialName,
    unit: option.unit,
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

export type OpenRowMaterialPicker<T> = (applyPatch: (changes: Partial<T>) => void) => void;

export function createSubMaterialRow(): WorkStandardSubMaterialRow {
  return {
    rowId: `sub-new-${crypto.randomUUID()}`,
    materialId: null,
    materialCode: '',
    materialName: '',
    unit: '',
    requiredQty: 0,
    consumeProcess: '',
    bomType: BOM_TYPE_SUB,
  };
}

export function createSetProductRow(): WorkStandardSetProductRow {
  return {
    rowId: `set-new-${crypto.randomUUID()}`,
    materialId: null,
    materialCode: '',
    materialName: '',
    qty: 1,
    unit: '',
    consumeProcess: '',
    bomType: BOM_TYPE_SET,
    remark: '',
  };
}

const rowNumberColumn = <T extends { rowId: string }>(): F1GridColumn<T> =>
  ({
    field: 'rowId',
    headerName: '순서',
    type: 'rownumber',
    width: 56,
    align: 'center',
    pinned: 'left',
    form: { hidden: true },
    search: { hidden: true },
  }) as F1GridColumn<T>;

type ColumnOptions<T> = { disabled: boolean; onOpenMaterialPicker: OpenRowMaterialPicker<T> };

function materialCodeColumn<T extends PickerPatchTarget & { rowId: string }>({
  disabled,
  onOpenMaterialPicker,
}: ColumnOptions<T>): F1GridColumn<T> {
  return {
    field: 'materialCode' as keyof T,
    headerName: '품목코드',
    type: 'code',
    width: 120,
    editable: !disabled,
    required: true,
    validate: (value) => (String(value ?? '').trim() ? true : '품목을 선택해 주세요.'),
    onValueChange: (_row, value) => {
      if (!isMaterialPickerOption(value)) throw new Error('품목 선택 항목을 확인해 주세요.');
      return toMaterialPatch(value) as unknown as Partial<T>;
    },
    onOpenCodePicker: (_row, applyPatch) => {
      if (!disabled) onOpenMaterialPicker(applyPatch);
      return undefined;
    },
  };
}

type SubMaterialColumnOptions = ColumnOptions<WorkStandardSubMaterialRow> & {
  /** 공정절차 탭에 등록된 공정 이름 선택지. */
  processOptions: F1GridOption[];
  /** 공통코드 WORK_STANDARD_BOM_TYPE 중 부재료·셋트제품 항목. */
  bomTypeOptions: F1GridOption[];
};

export function createSubMaterialColumns(
  options: SubMaterialColumnOptions,
): F1GridColumn<WorkStandardSubMaterialRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const { disabled, processOptions, bomTypeOptions } = options;
  return [
    rowNumberColumn<WorkStandardSubMaterialRow>(),
    materialCodeColumn(options),
    { field: 'materialName', headerName: '원료명', type: 'text', width: 200, editable: false },
    { field: 'unit', headerName: '기본단위', type: 'text', width: 80, align: 'center', editable: false },
    {
      field: 'requiredQty',
      headerName: '소요량',
      ...decimalColumnOptions(contract, 'requiredQty'),
      width: 100,
      align: 'right',
      editable: !disabled,
      min: 0,
    },
    { field: 'consumeProcess', headerName: '소모공정', type: 'select', options: processOptions, width: 110, align: 'center', editable: !disabled },
    { field: 'bomType', headerName: 'BOM구분', type: 'select', options: bomTypeOptions, width: 100, align: 'center', editable: !disabled },
  ];
}

export function createSetProductColumns(
  options: ColumnOptions<WorkStandardSetProductRow> & {
    processOptions: F1GridOption[];
    bomTypeOptions: F1GridOption[];
  },
): F1GridColumn<WorkStandardSetProductRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const { disabled, processOptions, bomTypeOptions } = options;
  return [
    rowNumberColumn<WorkStandardSetProductRow>(),
    materialCodeColumn(options),
    { field: 'materialName', headerName: '원료명', type: 'text', width: 200, editable: false },
    { field: 'unit', headerName: '기본단위', type: 'text', width: 80, align: 'center', editable: false },
    {
      field: 'qty',
      headerName: '소요량',
      ...decimalColumnOptions(contract, 'setQty'),
      width: 100,
      align: 'right',
      editable: !disabled,
      min: 0,
    },
    { field: 'consumeProcess', headerName: '소모공정', type: 'select', options: processOptions, width: 110, align: 'center', editable: !disabled },
    { field: 'bomType', headerName: 'BOM구분', type: 'select', options: bomTypeOptions, width: 100, align: 'center', editable: !disabled },
    { field: 'remark', headerName: '비고', type: 'text', width: 200, editable: !disabled },
  ];
}

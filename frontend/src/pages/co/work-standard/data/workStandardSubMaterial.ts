import type { F1GridColumn } from '../../../../shared/components/f1-grid';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import {
  decimalColumnOptions,
  getDecimalColumnContract,
} from '../../../../shared/services/decimalColumnContract';
import type {
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';
import { BOM_TYPE_OPTIONS, OPEN_END_DATE, PROCESS_OPTIONS } from './workStandard.data';

type PickerPatchTarget = { materialId: number | null; materialCode: string; materialName: string; unit: string };

export function toMaterialPatch(option: MasterPickerOption): PickerPatchTarget {
  const unit = option.details?.find((item) => item.label === '단위')?.value ?? '';
  return { materialId: option.id, materialCode: option.code, materialName: option.name, unit };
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
    bomType: '부재료',
    validFrom: '1900-01-01',
    validTo: OPEN_END_DATE,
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
      if (!isMasterPickerOption(value)) throw new Error('품목 선택 항목을 확인해 주세요.');
      return toMaterialPatch(value) as unknown as Partial<T>;
    },
    onOpenCodePicker: (_row, applyPatch) => {
      if (!disabled) onOpenMaterialPicker(applyPatch);
      return undefined;
    },
  };
}

export function createSubMaterialColumns(
  options: ColumnOptions<WorkStandardSubMaterialRow>,
): F1GridColumn<WorkStandardSubMaterialRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const { disabled } = options;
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
    { field: 'consumeProcess', headerName: '소모공정', type: 'select', options: PROCESS_OPTIONS.concat([{ value: '포장', label: '포장' }]), width: 110, align: 'center', editable: !disabled },
    { field: 'bomType', headerName: 'BOM구분', type: 'select', options: BOM_TYPE_OPTIONS, width: 100, align: 'center', editable: !disabled },
    { field: 'validFrom', headerName: '유효기간 FROM', type: 'date', width: 130, editable: !disabled },
    { field: 'validTo', headerName: '유효기간 TO', type: 'date', width: 130, editable: !disabled },
  ];
}

export function createSetProductColumns(
  options: ColumnOptions<WorkStandardSetProductRow>,
): F1GridColumn<WorkStandardSetProductRow>[] {
  const contract = getDecimalColumnContract('co.workStandard');
  const { disabled } = options;
  return [
    rowNumberColumn<WorkStandardSetProductRow>(),
    materialCodeColumn(options),
    { field: 'materialName', headerName: '품목명', type: 'text', width: 220, editable: false },
    {
      field: 'qty',
      headerName: '수량',
      ...decimalColumnOptions(contract, 'setQty'),
      width: 90,
      align: 'right',
      editable: !disabled,
      min: 0,
    },
    { field: 'unit', headerName: '단위', type: 'text', width: 80, align: 'center', editable: false },
    { field: 'remark', headerName: '비고', type: 'text', width: 200, editable: !disabled },
  ];
}

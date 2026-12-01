import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import type { MasterPickerOption } from '../../../../../shared/components/master-picker/masterPicker.types';
import type { PurchaseOutboundSelectOption } from '../types/purchaseOutboundRequest.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.outbound');

export type PurchaseOutboundRequestDetailRow = {
  rowId: string;
  purchaseOutboundRequestDetailId: number | null;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  requestQty: number;
  outRequestDt: string;
  /** 출고 대상 창고 ID(선택 값은 문자열). 비어 있으면 미지정 */
  warehouseId: string;
  useType: string;
  requestRemark: string;
  /** 정상 출고 합계(읽기 전용) */
  outboundQty: number;
  closeAt: string;
};

/** 품목 선택기에서 규격·단위까지 함께 넘겨받기 위한 옵션 */
export type PurchaseOutboundMaterialOption = MasterPickerOption & {
  spec?: string;
  unit?: string;
};

export type OpenMaterialPicker = (
  applyPatch: (changes: Partial<PurchaseOutboundRequestDetailRow>) => void,
) => void;

/** 출고되었거나 의뢰마감된 행은 수정·삭제할 수 없다(서버도 같은 기준으로 거부한다). */
export function isOutboundRequestRowLocked(row: Pick<PurchaseOutboundRequestDetailRow, 'outboundQty' | 'closeAt'>): boolean {
  return Number(row.outboundQty) > 0 || row.closeAt === 'Y';
}

export function createPurchaseOutboundRequestDetailRow(): PurchaseOutboundRequestDetailRow {
  return {
    rowId: `purchase-outbound-request-line-${crypto.randomUUID()}`,
    purchaseOutboundRequestDetailId: null,
    materialId: null,
    materialCode: '',
    materialName: '',
    materialSpec: '',
    unit: '',
    requestQty: 0,
    outRequestDt: '',
    warehouseId: '',
    useType: '',
    requestRemark: '',
    outboundQty: 0,
    closeAt: 'N',
  };
}

export function duplicatePurchaseOutboundRequestDetailRow(
  row: PurchaseOutboundRequestDetailRow,
): PurchaseOutboundRequestDetailRow {
  return {
    ...row,
    rowId: createPurchaseOutboundRequestDetailRow().rowId,
    purchaseOutboundRequestDetailId: null,
    outboundQty: 0,
    closeAt: 'N',
  };
}

export function materialPatch(option: PurchaseOutboundMaterialOption): Partial<PurchaseOutboundRequestDetailRow> {
  return {
    materialId: option.id,
    materialCode: option.code,
    materialName: option.name,
    materialSpec: option.spec ?? '',
    unit: option.unit ?? '',
  };
}

export function createPurchaseOutboundRequestDetailColumns(
  onOpenMaterialPicker: OpenMaterialPicker,
  useTypeOptions: PurchaseOutboundSelectOption[],
  warehouseOptions: PurchaseOutboundSelectOption[],
  disabled = false,
): F1GridColumn<PurchaseOutboundRequestDetailRow>[] {
  const editableRow = (row: PurchaseOutboundRequestDetailRow) => !disabled && !isOutboundRequestRowLocked(row);
  return [
    {
      field: 'rowId',
      headerName: '순번',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      form: { hidden: true },
      search: { hidden: true },
    },
    {
      field: 'materialCode',
      headerName: '품목코드',
      type: 'code',
      width: 140,
      pinned: 'left',
      editable: editableRow,
      required: true,
      validate: (_value, row) =>
        Number.isSafeInteger(row.materialId) && Number(row.materialId) > 0
          ? true
          : '품목을 선택해 주세요.',
      onValueChange: (_row, value) => {
        if (!isMasterPickerOption(value)) {
          throw new Error('품목 선택 항목을 확인해 주세요.');
        }
        return materialPatch(value);
      },
      onOpenCodePicker: (row, applyPatch) => {
        if (editableRow(row)) {
          onOpenMaterialPicker(applyPatch);
        }
      },
    },
    { field: 'materialName', headerName: '품목명', type: 'text', width: 200, editable: false },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 120, editable: false },
    { field: 'unit', headerName: '단위', type: 'text', width: 70, align: 'center', editable: false },
    {
      field: 'requestQty',
      headerName: '요청수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'requestQty'),
      width: 110,
      align: 'right',
      editable: editableRow,
      required: true,
      min: 0,
      validate: (value) => (Number(value) > 0 ? true : '요청수량은 0보다 커야 합니다.'),
    },
    {
      field: 'outRequestDt',
      headerName: '불출요청일',
      type: 'date',
      width: 130,
      editable: editableRow,
      required: true,
      validate: (value) => (value ? true : '불출요청일을 입력해 주세요.'),
    },
    {
      field: 'warehouseId',
      headerName: '출고창고',
      type: 'select',
      options: warehouseOptions,
      width: 130,
      align: 'center',
      editable: editableRow,
    },
    {
      field: 'useType',
      headerName: '사용용도',
      type: 'select',
      options: useTypeOptions,
      width: 130,
      align: 'center',
      editable: editableRow,
      required: true,
      validate: (value) => (value ? true : '사용용도를 선택해 주세요.'),
    },
    {
      field: 'outboundQty',
      headerName: '출고량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'),
      width: 100,
      align: 'right',
      editable: false,
    },
    {
      field: 'requestRemark',
      headerName: '비고',
      type: 'text',
      width: 220,
      editable: editableRow,
      validate: (value) =>
        String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.',
    },
  ];
}

function isMasterPickerOption(value: unknown): value is PurchaseOutboundMaterialOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    Number.isSafeInteger(value.id) &&
    value.id > 0 &&
    'code' in value &&
    typeof value.code === 'string' &&
    'name' in value &&
    typeof value.name === 'string'
  );
}

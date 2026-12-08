import type { F1GridColumn } from '../../../../../../shared/components/f1-grid';
import type { MaterialPickerOption } from '../../../../../../shared/components/material-picker';
import { UNASSIGNED_LOCATION_NAME, type LocationDefault } from '../../../../../../shared/components/location-picker';
import {
  createLocationGridColumn,
  insertLocationColumn,
  warehouseChangePatch,
} from '../../../../../../shared/components/location-picker/locationGridColumn';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../../shared/services/decimalColumnContract';
import type { PurchaseOrderSelectOption } from '../../../../order/create/types/purchaseOrder.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.stockOpening');

/**
 * 기초재고 그리드 행. stockOpeningDetailId가 null이면 아직 저장하지 않은 신규 행이다.
 * 저장된 행의 품목·제조일은 바꿀 수 없다(사양서 5절).
 */
export type StockOpeningRow = {
  rowId: string;
  stockOpeningDetailId: number | null;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  warehouseId: string;
  /** 보관위치(Location) 코드. 미지정이면 빈 문자열. */
  locationCode: string;
  locationName: string;
  openingQty: number | null;
  manufactureDt: string;
  expireDt: string;
  lotNo: string;
  remark: string;
};

export function createStockOpeningRow(): StockOpeningRow {
  return {
    rowId: `stock-opening-line-${crypto.randomUUID()}`,
    stockOpeningDetailId: null,
    materialId: null,
    materialCode: '',
    materialName: '',
    materialSpec: '',
    unit: '',
    warehouseId: '',
    locationCode: '',
    locationName: UNASSIGNED_LOCATION_NAME,
    openingQty: null,
    manufactureDt: '',
    expireDt: '',
    lotNo: '',
    remark: '',
  };
}

export function materialPatch(option: MaterialPickerOption): Partial<StockOpeningRow> {
  return {
    materialId: option.materialId,
    materialCode: option.materialCode,
    materialName: option.materialName,
    materialSpec: option.materialSpec ?? '',
    unit: option.unit ?? '',
  };
}

export type OpenStockOpeningPicker = (
  row: StockOpeningRow,
  applyPatch: (patch: Partial<StockOpeningRow>) => void,
) => void;

type ColumnOptions = {
  editable: boolean;
  warehouseOptions: PurchaseOrderSelectOption[];
  wmsEnabled?: boolean;
  locationDefaults?: LocationDefault[];
  /** 저장된 문서를 조회만 할 때는 위치 이름만 보여 준다. */
  locationNameOnly?: boolean;
  onOpenMaterialPicker?: OpenStockOpeningPicker;
  onOpenLocationPicker?: OpenStockOpeningPicker;
};

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function isPickerOption(value: unknown): value is MaterialPickerOption {
  return typeof value === 'object' && value !== null
    && typeof (value as MaterialPickerOption).materialId === 'number'
    && typeof (value as MaterialPickerOption).materialCode === 'string';
}

export function createStockOpeningColumns({
  editable,
  warehouseOptions,
  wmsEnabled = false,
  locationDefaults = [],
  locationNameOnly = false,
  onOpenMaterialPicker,
  onOpenLocationPicker,
}: ColumnOptions): F1GridColumn<StockOpeningRow>[] {
  const readOnly = { editable: false } as const;
  // 저장된 행의 품목·제조일은 읽기 전용이다.
  const newRowOnly = (row: StockOpeningRow) => editable && row.stockOpeningDetailId === null;
  const columns: F1GridColumn<StockOpeningRow>[] = [
    { field: 'rowId', headerName: '순번', type: 'rownumber', width: 56, align: 'center', pinned: 'left', form: { hidden: true } },
    {
      field: 'materialCode',
      headerName: '품목코드',
      type: 'code',
      width: 140,
      pinned: 'left',
      editable: newRowOnly,
      required: true,
      validate: (_value, row) => (Number.isSafeInteger(row.materialId) && Number(row.materialId) > 0 ? true : '품목을 선택해 주세요.'),
      onValueChange: (_row, value) => {
        if (!isPickerOption(value)) throw new Error('품목 선택 항목을 확인해 주세요.');
        return materialPatch(value);
      },
      onOpenCodePicker: (row, applyPatch) => {
        if (newRowOnly(row)) onOpenMaterialPicker?.(row, applyPatch);
      },
    },
    { field: 'materialName', headerName: '품목명', type: 'text', width: 180, ...readOnly },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, ...readOnly },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', ...readOnly },
    {
      field: 'warehouseId',
      headerName: '창고',
      type: 'select',
      options: warehouseOptions,
      width: 130,
      align: 'center',
      editable,
      required: true,
      validate: (value) => (value ? true : '창고를 선택해 주세요.'),
      onValueChange: (row, value) => warehouseChangePatch(row, value, wmsEnabled, locationDefaults),
    },
    {
      field: 'openingQty',
      headerName: '수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'openingQty'),
      width: 110,
      align: 'right',
      editable,
      required: true,
      min: 0,
      validate: (value) => (Number(value) > 0 ? true : '수량은 0보다 커야 합니다.'),
      onValueChange: (_row, value) => ({ openingQty: toNullableNumber(value) }),
    },
    { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 120, editable: newRowOnly },
    { field: 'lotNo', headerName: 'LOT번호', type: 'text', width: 130, ...readOnly },
    { field: 'expireDt', headerName: '소비기한', type: 'date', width: 120, ...readOnly },
    {
      field: 'remark',
      headerName: '비고',
      type: 'text',
      width: 220,
      editable,
      validate: (value) => (String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.'),
    },
  ];
  return insertLocationColumn(columns, wmsEnabled, () => createLocationGridColumn<StockOpeningRow>({
    editable,
    defaults: locationDefaults,
    nameOnly: () => locationNameOnly,
    onOpenLocationPicker,
  }));
}

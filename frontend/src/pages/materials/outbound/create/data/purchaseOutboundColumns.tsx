import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import { renderBlankWhenEmpty } from './blankWhenEmptyCell';
import type { PurchaseOutboundSelectOption } from '../../request/types/purchaseOutboundRequest.types';
import { UNASSIGNED_LOCATION_NAME, type LocationDefault } from '../../../../../shared/components/location-picker';
import {
  createLocationGridColumn,
  insertLocationColumn,
} from '../../../../../shared/components/location-picker/locationGridColumn';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.outbound');

/** 출고 그리드 행. remainQty는 이 행이 출고할 수 있는 최대 수량(의뢰수량 - 다른 출고 합계)이다. */
export type PurchaseOutboundRow = {
  rowId: string;
  /** 저장된 출고 상세 ID. 새로 담은 행은 null이다. */
  purchaseOutboundDetailId: number | null;
  purchaseOutboundRequestDetailId: number;
  requestNo: string;
  requestLineNo: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  requestQty: number;
  otherOutboundQty: number;
  remainQty: number;
  outboundQty: number | null;
  outRequestDt: string;
  /** 출고 창고 ID(선택 값은 문자열) */
  warehouseId: string;
  useTypeName: string;
  closeAt: string;
  remark: string;
  /** 출고 Location 코드. 미지정은 빈 문자열(재고 연결 이전 행도 빈 문자열이며 lotId로 구분한다). */
  locationCode: string;
  locationName: string;
  /** 출고 LOT. null이면 아직 고르지 않았거나 재고 연결 이전 행이다. */
  lotId: number | null;
  lotNo: string;
  /** 선택 LOT의 현재고(표시용). 저장하지 않는다. */
  stockQty: number | null;
  /** 사용자가 직접 LOT를 고른(또는 저장된) 행. 자동 재제안이 덮어쓰지 않는다. */
  manualLot: boolean;
  /** 같은 의뢰 품목 안의 순서(0이 첫 행, 1부터 분할 행). */
  splitIndex: number;
  /** 재고 연결 이전에 저장된 행의 원래 수량·창고. 이 값을 바꾸면 LOT 지정이 필요하다. */
  legacy: { outboundQty: number; warehouseId: string } | null;
};

/** 재고 연결 이전 행을 수정하지 않고 그대로 둔 경우(LOT 없이 저장할 수 있다). */
export function isUntouchedLegacyRow(row: PurchaseOutboundRow): boolean {
  return row.lotId === null && row.legacy !== null
    && Number(row.outboundQty) === row.legacy.outboundQty && row.warehouseId === row.legacy.warehouseId;
}

export type OpenOutboundPicker = (
  row: PurchaseOutboundRow,
  applyPatch: (patch: Partial<PurchaseOutboundRow>) => void,
) => void;

/** 창고나 Location이 바뀌면 이전 LOT는 더 이상 유효하지 않다. */
export const CLEARED_LOT_PATCH = {
  lotId: null,
  lotNo: '',
  stockQty: null,
  manualLot: false,
} as const;

type ColumnOptions = {
  editable: boolean;
  warehouseOptions: PurchaseOutboundSelectOption[];
  wmsEnabled?: boolean;
  locationDefaults?: LocationDefault[];
  onOpenLotPicker?: OpenOutboundPicker;
  onOpenLocationPicker?: OpenOutboundPicker;
};

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function createPurchaseOutboundColumns({
  editable,
  warehouseOptions,
  wmsEnabled = false,
  locationDefaults = [],
  onOpenLotPicker,
  onOpenLocationPicker,
}: ColumnOptions): F1GridColumn<PurchaseOutboundRow>[] {
  const readOnly = { editable: false } as const;
  // 의뢰마감된 행은 서버도 수정을 막는다.
  const rowEditable = (row: PurchaseOutboundRow) => editable && row.closeAt !== 'Y';
  // 분할 행(같은 의뢰 품목의 둘째 행부터)은 의뢰 정보를 흐리게 보여 같은 의뢰임을 알 수 있게 한다.
  const continuation = {
    getCellStyle: ({ row }: { row: PurchaseOutboundRow }) => (row.splitIndex > 0 ? { opacity: 0.45 } : undefined),
  };
  const columns: F1GridColumn<PurchaseOutboundRow>[] = [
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
    { field: 'requestNo', ...continuation, headerName: '의뢰번호', type: 'text', width: 150, align: 'center', pinned: 'left', ...readOnly },
    { field: 'requestLineNo', ...continuation, headerName: '의뢰순번', type: 'number', width: 80, align: 'center', ...readOnly },
    { field: 'materialCode', ...continuation, headerName: '품목코드', type: 'text', width: 110, ...readOnly },
    { field: 'materialName', ...continuation, headerName: '품목명', type: 'text', width: 170, ...readOnly },
    { field: 'materialSpec', ...continuation, headerName: '규격', type: 'text', width: 110, ...readOnly },
    { field: 'unit', ...continuation, headerName: '단위', type: 'text', width: 64, align: 'center', ...readOnly },
    { field: 'requestQty', headerName: '의뢰수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'requestQty'), width: 96, align: 'right', ...readOnly },
    { field: 'otherOutboundQty', headerName: '기출고', ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'), width: 90, align: 'right', ...readOnly },
    { field: 'remainQty', headerName: '잔량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'), width: 90, align: 'right', ...readOnly },
    {
      field: 'outboundQty',
      headerName: '출고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'),
      width: 104,
      align: 'right',
      editable: rowEditable,
      required: true,
      min: 0,
      validate: (value, row) => {
        const qty = Number(value);
        if (!(qty > 0)) return '출고수량은 0보다 커야 합니다.';
        if (qty > Number(row.remainQty)) return '출고수량은 잔량을 넘을 수 없습니다.';
        return true;
      },
      onValueChange: (_row, value) => ({ outboundQty: toNullableNumber(value) }),
    },
    { field: 'outRequestDt', headerName: '불출요청일', type: 'date', width: 120, align: 'center', ...readOnly },
    {
      field: 'warehouseId',
      headerName: '출고창고',
      type: 'select',
      options: warehouseOptions,
      width: 130,
      align: 'center',
      editable: rowEditable,
      required: true,
      validate: (value) => (value ? true : '출고창고를 선택해 주세요.'),
      onValueChange: (row, value) => {
        const warehouseId = String(value ?? '');
        if (warehouseId === row.warehouseId) return { warehouseId };
        // 창고가 바뀌면 이전 창고의 LOT·Location은 쓸 수 없다. 페이지가 FEFO로 다시 제안한다.
        return { warehouseId, ...CLEARED_LOT_PATCH, locationCode: '', locationName: UNASSIGNED_LOCATION_NAME };
      },
    },
    {
      field: 'lotNo',
      headerName: 'LOT번호',
      type: 'code',
      width: 150,
      editable: rowEditable,
      requiredMark: true,
      getValue: (row) => row.lotNo,
      validate: (_value, row) => (row.lotId !== null || isUntouchedLegacyRow(row) ? true : 'LOT번호를 선택해 주세요.'),
      // 직접 입력·붙여넣기는 받지 않는다. LOT는 LOT 선택 도움창으로만 바꾼다.
      onValueChange: () => {
        throw new Error('LOT번호는 LOT 선택 도움창에서 선택해 주세요.');
      },
      onOpenCodePicker: (row, applyPatch) => {
        if (rowEditable(row)) onOpenLotPicker?.(row, applyPatch);
        return undefined;
      },
    },
    {
      field: 'stockQty',
      headerName: '재고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'),
      renderCell: renderBlankWhenEmpty,
      width: 96,
      align: 'right',
      ...readOnly,
    },
    { field: 'useTypeName', headerName: '사용용도', type: 'text', width: 110, align: 'center', ...readOnly },
    {
      field: 'remark',
      headerName: '비고',
      type: 'text',
      width: 200,
      editable: rowEditable,
      validate: (value) => (String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.'),
    },
  ];
  return insertLocationColumn(columns, wmsEnabled, () => {
    const column = createLocationGridColumn<PurchaseOutboundRow>({
      editable: rowEditable,
      defaults: locationDefaults,
      onOpenLocationPicker,
    });
    // 재고 연결 이전 행은 Location이 없으므로 빈 칸으로 둔다.
    const label = column.getValue;
    return {
      ...column,
      getValue: (row) => (row.lotId === null && !row.locationCode ? '' : label?.(row) ?? row.locationCode),
      // 기본 위치 개념이 없으므로(재고가 있는 Location만 고른다) 굵게 표시하지 않는다.
      getCellStyle: undefined,
    };
  });
}

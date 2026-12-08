import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import { calculateOrderAmounts, isTaxable, type PurchaseAmountRules } from '../../../order/create/data/purchaseOrderAmounts';
import type { PurchaseOrderSelectOption, PurchaseOrderTaxType } from '../../../order/create/types/purchaseOrder.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import type { LocationDefault } from '../../../../../shared/components/location-picker';
import {
  createLocationGridColumn,
  insertLocationColumn,
  warehouseChangePatch,
} from '../../../../../shared/components/location-picker/locationGridColumn';

export { differsFromDefaultLocation } from '../../../../../shared/components/location-picker/locationGridColumn';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.receipt');

/**
 * 입고 그리드 행. remainQty는 발주 잔량(참고값, 무검사 행만), linkedNoInspection은 수정·삭제가 가입고에도 반영되는 무검사 행이다.
 * 검사 연결 행(qualityInspectionDetailId 있음)은 receivableQty(입고 가능량)를 입고수량 상한으로 쓴다.
 * purchaseReceiptDetailId가 null이면 아직 저장하지 않은 신규 행이다.
 */
export type PurchaseReceiptRow = {
  rowId: string;
  purchaseReceiptDetailId: number | null;
  qualityInspectionDetailId: number | null;
  inspectionNo: string;
  /** 매입마감월 YYYYMM(미마감이면 빈 문자열). 마감된 행이 있는 입고는 수정·취소할 수 없다. */
  closingMonth: string;
  receivableQty: number | null;
  arrivalNo: string;
  orderNo: string;
  /** 품목 ID. 기본 위치 조회·위치 선택 도움창에 쓴다(없으면 null). */
  materialId: number | null;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  arrivalQty: number | null;
  remainQty: number | null;
  receiptQty: number | null;
  unitPrice: number | null;
  warehouseId: string;
  /** 보관위치(Location) 코드. 미지정이면 빈 문자열. WMS를 쓰지 않으면 항상 빈 문자열로 저장된다. */
  locationCode: string;
  /** 보관위치 이름(표시용). 미지정이면 "미지정". */
  locationName: string;
  manufactureDt: string;
  expireDt: string;
  lotNo: string;
  linkedNoInspection: boolean;
  supplyAmt: number;
  vatAmt: number;
  totalAmt: number;
  remark: string;
};

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** 행 금액을 현재 부가세 설정으로 다시 계산한다. 세액을 직접 고쳤던 값은 버린다. */
export function recalculateRow(
  row: PurchaseReceiptRow,
  taxType: PurchaseOrderTaxType,
  vatIncluded: boolean,
  amountRules?: PurchaseAmountRules,
): PurchaseReceiptRow {
  return { ...row, ...calculateOrderAmounts(row.receiptQty, row.unitPrice, taxType, vatIncluded, null, amountRules) };
}

type ColumnOptions = {
  editable: boolean;
  taxType: PurchaseOrderTaxType;
  vatIncluded: boolean;
  warehouseOptions: PurchaseOrderSelectOption[];
  /** 정책 금액 규칙. 정책을 읽기 전에는 없다. */
  amountRules?: PurchaseAmountRules;
  /** WMS(Location) 사용 여부. true일 때만 Location 칸을 창고 칸 뒤에 보여 준다. */
  wmsEnabled?: boolean;
  /** 품목+창고별 기본 위치. 창고를 바꾸면 새 창고의 기본 위치로 다시 채우고, 기본과 다른 값은 굵게 표시한다. */
  locationDefaults?: LocationDefault[];
  /** 저장된 입고 조회(읽기 전용)면 위치 이름만 보여 준다. */
  locationNameOnly?: boolean;
  /** 편집할 수 있는 행의 Location 칸에서 위치 선택 도움창을 연다(셀 더블클릭·Enter 후 코드 선택 버튼). */
  onOpenLocationPicker?: (row: PurchaseReceiptRow, applyPatch: (patch: Partial<PurchaseReceiptRow>) => void) => void;
};

export function createPurchaseReceiptColumns({
  editable,
  taxType,
  vatIncluded,
  warehouseOptions,
  amountRules,
  wmsEnabled = false,
  locationDefaults = [],
  locationNameOnly = false,
  onOpenLocationPicker,
}: ColumnOptions): F1GridColumn<PurchaseReceiptRow>[] {
  const readOnly = { editable: false } as const;
  const patch = (row: PurchaseReceiptRow, changes: Partial<PurchaseReceiptRow>): Partial<PurchaseReceiptRow> => {
    const merged = { ...row, ...changes };
    return { ...changes, ...calculateOrderAmounts(merged.receiptQty, merged.unitPrice, taxType, vatIncluded, null, amountRules) };
  };
  const columns: F1GridColumn<PurchaseReceiptRow>[] = [
    { field: 'inspectionNo', headerName: '검사번호', type: 'text', width: 150, align: 'center', pinned: 'left', ...readOnly },
    { field: 'arrivalNo', headerName: '가입고번호', type: 'text', width: 150, align: 'center', ...readOnly },
    { field: 'orderNo', headerName: '발주번호', type: 'text', width: 150, align: 'center', ...readOnly },
    { field: 'materialCode', headerName: '품목코드', type: 'text', width: 110, ...readOnly },
    { field: 'materialName', headerName: '품목명', type: 'text', width: 170, ...readOnly },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, ...readOnly },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', ...readOnly },
    { field: 'arrivalQty', headerName: '가입고수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'receiptQty'), width: 100, align: 'right', ...readOnly },
    { field: 'remainQty', headerName: '잔량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'receiptQty'), width: 90, align: 'right', ...readOnly },
    { field: 'receivableQty', headerName: '입고 가능량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'receiptQty'), width: 104, align: 'right', ...readOnly },
    {
      field: 'receiptQty',
      headerName: '입고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'receiptQty'),
      width: 100,
      align: 'right',
      editable,
      required: true,
      min: 0,
      // 무검사 행의 발주 잔량 초과는 막지 않고 저장 전 확인창에서 묻는다. 검사 연결 행은 입고 가능량을 넘을 수 없다.
      validate: (value, row) => {
        if (!(Number(value) > 0)) return '입고수량은 0보다 커야 합니다.';
        if (row.qualityInspectionDetailId !== null && row.receivableQty !== null && Number(value) > row.receivableQty) {
          return `입고수량이 입고 가능량 ${row.receivableQty}을(를) 초과했습니다.`;
        }
        return true;
      },
      onValueChange: (row, value) => patch(row, { receiptQty: toNullableNumber(value) }),
    },
    {
      field: 'unitPrice',
      headerName: '입고단가',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'unitPrice'),
      width: 110,
      align: 'right',
      editable,
      required: true,
      min: 0,
      validate: (value) => {
        if (value === null || value === undefined || String(value) === '') return '입고단가를 입력해 주세요.';
        return Number(value) >= 0 ? true : '입고단가는 0 이상이어야 합니다.';
      },
      onValueChange: (row, value) => patch(row, { unitPrice: toNullableNumber(value) }),
    },
    { field: 'supplyAmt', headerName: '공급가', ...decimalColumnOptions(DECIMAL_COLUMNS, 'supplyAmt'), width: 120, align: 'right', ...readOnly },
    {
      field: 'vatAmt',
      headerName: '세액',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'vatAmt'),
      width: 110,
      align: 'right',
      editable: editable && isTaxable(taxType),
      min: 0,
      onValueChange: (row, value) => {
        const vatAmt = Math.max(0, toNullableNumber(value) ?? 0);
        const amounts = calculateOrderAmounts(row.receiptQty, row.unitPrice, taxType, vatIncluded, vatAmt, amountRules);
        return { vatAmt: amounts.vatAmt, totalAmt: amounts.totalAmt };
      },
    },
    { field: 'totalAmt', headerName: '합계', ...decimalColumnOptions(DECIMAL_COLUMNS, 'totalAmt'), width: 120, align: 'right', ...readOnly },
    {
      field: 'warehouseId',
      headerName: '입고창고',
      type: 'select',
      options: warehouseOptions,
      width: 130,
      align: 'center',
      editable,
      required: true,
      validate: (value) => (value ? true : '입고창고를 선택해 주세요.'),
      // 창고를 바꾸면 새 창고 기준 기본 위치로 다시 채운다(없으면 미지정).
      onValueChange: (row, value) => warehouseChangePatch(row, value, wmsEnabled, locationDefaults),
    },
    { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 120, editable },
    {
      field: 'expireDt',
      headerName: '소비기한',
      type: 'date',
      width: 120,
      editable,
      validate: (value, row) =>
        !value || !row.manufactureDt || String(value) >= row.manufactureDt ? true : '소비기한은 제조일 이후여야 합니다.',
    },
    { field: 'lotNo', headerName: 'LOT번호', type: 'text', width: 120, ...readOnly },
    {
      field: 'closingMonth', headerName: '마감월', type: 'text', width: 90, align: 'center', ...readOnly,
      getValue: (row) => (/^\d{6}$/.test(row.closingMonth) ? `${row.closingMonth.slice(0, 4)}-${row.closingMonth.slice(4)}` : ''),
    },
    {
      field: 'remark',
      headerName: '비고',
      type: 'text',
      width: 200,
      editable,
      validate: (value) => (String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.'),
    },
  ];
  // Location 칸은 입고창고 칸 바로 뒤에 둔다. WMS를 쓰지 않으면 보여 주지 않는다.
  return insertLocationColumn(columns, wmsEnabled, () => createLocationGridColumn<PurchaseReceiptRow>({
    editable,
    defaults: locationDefaults,
    nameOnly: () => locationNameOnly,
    onOpenLocationPicker,
  }));
}

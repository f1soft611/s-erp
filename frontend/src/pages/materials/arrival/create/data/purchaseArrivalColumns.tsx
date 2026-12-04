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

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.arrival');

/** 가입고 그리드 행. remainQty는 이 행이 담을 수 있는 최대 수량(발주 잔량)이다. */
export type PurchaseArrivalRow = {
  rowId: string;
  /** 저장된 가입고 행 ID. 등록 중인 행은 null이다. */
  purchaseArrivalDetailId: number | null;
  purchaseOrderDetailId: number;
  orderNo: string;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  orderQty: number | null;
  remainQty: number;
  arrivalQty: number | null;
  unitPrice: number | null;
  warehouseId: string;
  /** 보관위치(Location) 코드. 미지정이면 빈 문자열. WMS를 쓰지 않으면 항상 빈 문자열로 저장된다. */
  locationCode: string;
  /** 보관위치 이름(표시용). 미지정이면 "미지정". */
  locationName: string;
  manufactureDt: string;
  expireDt: string;
  lotNo: string;
  inspectAt: boolean;
  /** 이 행과 연결된 입고번호. 비어 있지 않으면 가입고에서 수정·삭제할 수 없다. */
  receiptNo: string;
  /** 이 행에 등록된 유효한 수입검사 번호. 비어 있지 않으면 가입고에서 수정·삭제할 수 없다. */
  inspectionNo: string;
  inspectionId?: number | null;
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
  row: PurchaseArrivalRow,
  taxType: PurchaseOrderTaxType,
  vatIncluded: boolean,
  amountRules?: PurchaseAmountRules,
): PurchaseArrivalRow {
  return { ...row, ...calculateOrderAmounts(row.arrivalQty, row.unitPrice, taxType, vatIncluded, null, amountRules) };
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
  /** 저장된 가입고 조회(읽기 전용)면 위치 이름만 보여 준다. 입고·검사가 생긴 행도 이름만 보여 준다. */
  locationNameOnly?: boolean;
  /** 편집할 수 있는 행의 Location 칸에서 위치 선택 도움창을 연다(셀 더블클릭·Enter 후 코드 선택 버튼). */
  onOpenLocationPicker?: (row: PurchaseArrivalRow, applyPatch: (patch: Partial<PurchaseArrivalRow>) => void) => void;
};

/** 입고·수입검사가 생겨 가입고에서 바꿀 수 없는 행. */
export function isLockedArrivalRow(row: Pick<PurchaseArrivalRow, 'receiptNo' | 'inspectionNo'>): boolean {
  return Boolean(row.receiptNo || row.inspectionNo);
}

export function createPurchaseArrivalColumns({
  editable,
  taxType,
  vatIncluded,
  warehouseOptions,
  amountRules,
  wmsEnabled = false,
  locationDefaults = [],
  locationNameOnly = false,
  onOpenLocationPicker,
}: ColumnOptions): F1GridColumn<PurchaseArrivalRow>[] {
  const readOnly = { editable: false } as const;
  // 입고가 생긴 행은 가입고에서 수정할 수 없다(행 단위 잠금).
  const rowEditable = (row: PurchaseArrivalRow) => editable && !isLockedArrivalRow(row);
  const patch = (row: PurchaseArrivalRow, changes: Partial<PurchaseArrivalRow>): Partial<PurchaseArrivalRow> => {
    const merged = { ...row, ...changes };
    return { ...changes, ...calculateOrderAmounts(merged.arrivalQty, merged.unitPrice, taxType, vatIncluded, null, amountRules) };
  };
  const columns: F1GridColumn<PurchaseArrivalRow>[] = [
    { field: 'orderNo', headerName: '발주번호', type: 'text', width: 150, align: 'center', pinned: 'left', ...readOnly },
    { field: 'materialCode', headerName: '품목코드', type: 'text', width: 110, ...readOnly },
    { field: 'materialName', headerName: '품목명', type: 'text', width: 170, ...readOnly },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, ...readOnly },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', ...readOnly },
    { field: 'orderQty', headerName: '발주수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'arrivalQty'), width: 96, align: 'right', ...readOnly },
    { field: 'remainQty', headerName: '잔량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'arrivalQty'), width: 90, align: 'right', ...readOnly },
    {
      field: 'arrivalQty',
      headerName: '가입고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'arrivalQty'),
      width: 104,
      align: 'right',
      editable: rowEditable,
      required: true,
      min: 0,
      // 발주 잔량 초과는 막지 않고 저장 전 확인창에서 묻는다.
      validate: (value) => (Number(value) > 0 ? true : '가입고수량은 0보다 커야 합니다.'),
      onValueChange: (row, value) => patch(row, { arrivalQty: toNullableNumber(value) }),
    },
    {
      field: 'unitPrice',
      headerName: '가입고단가',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'unitPrice'),
      width: 110,
      align: 'right',
      editable: rowEditable,
      required: true,
      min: 0,
      validate: (value) => {
        if (value === null || value === undefined || String(value) === '') return '가입고단가를 입력해 주세요.';
        return Number(value) >= 0 ? true : '가입고단가는 0 이상이어야 합니다.';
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
      editable: (row) => rowEditable(row) && isTaxable(taxType),
      min: 0,
      onValueChange: (row, value) => {
        const vatAmt = Math.max(0, toNullableNumber(value) ?? 0);
        const amounts = calculateOrderAmounts(row.arrivalQty, row.unitPrice, taxType, vatIncluded, vatAmt, amountRules);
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
      editable: rowEditable,
      required: true,
      validate: (value) => (value ? true : '입고창고를 선택해 주세요.'),
      // 창고를 바꾸면 새 창고 기준 기본 위치로 다시 채운다(없으면 미지정).
      onValueChange: (row, value) => warehouseChangePatch(row, value, wmsEnabled, locationDefaults),
    },
    { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 120, editable: rowEditable },
    {
      field: 'expireDt',
      headerName: '소비기한',
      type: 'date',
      width: 120,
      editable: rowEditable,
      validate: (value, row) =>
        !value || !row.manufactureDt || String(value) >= row.manufactureDt ? true : '소비기한은 제조일 이후여야 합니다.',
    },
    { field: 'lotNo', headerName: 'LOT번호', type: 'text', width: 120, ...readOnly },
    { field: 'inspectAt', headerName: '검사대상', type: 'checkbox', width: 90, align: 'center', ...readOnly },
    { field: 'receiptNo', headerName: '입고번호', type: 'text', width: 150, align: 'center', ...readOnly },
    { field: 'inspectionNo', headerName: '검사번호', type: 'text', width: 150, align: 'center', ...readOnly },
    {
      field: 'remark',
      headerName: '비고',
      type: 'text',
      width: 200,
      editable: rowEditable,
      validate: (value) => (String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.'),
    },
  ];
  // Location 칸은 입고창고 칸 바로 뒤에 둔다. WMS를 쓰지 않으면 보여 주지 않는다.
  return insertLocationColumn(columns, wmsEnabled, () => createLocationGridColumn<PurchaseArrivalRow>({
    editable: rowEditable,
    defaults: locationDefaults,
    // 조회 화면과 입고·검사가 생긴 행은 저장된 위치 이름만 보여 주고 도움창을 열지 않는다.
    nameOnly: (row) => locationNameOnly || isLockedArrivalRow(row),
    onOpenLocationPicker,
  }));
}

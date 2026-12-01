import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import type { PurchaseOutboundSelectOption } from '../../request/types/purchaseOutboundRequest.types';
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
};

type ColumnOptions = {
  editable: boolean;
  warehouseOptions: PurchaseOutboundSelectOption[];
};

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function createPurchaseOutboundColumns({
  editable,
  warehouseOptions,
}: ColumnOptions): F1GridColumn<PurchaseOutboundRow>[] {
  const readOnly = { editable: false } as const;
  // 의뢰마감된 행은 서버도 수정을 막는다.
  const rowEditable = (row: PurchaseOutboundRow) => editable && row.closeAt !== 'Y';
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
    { field: 'requestNo', headerName: '의뢰번호', type: 'text', width: 150, align: 'center', pinned: 'left', ...readOnly },
    { field: 'requestLineNo', headerName: '의뢰순번', type: 'number', width: 80, align: 'center', ...readOnly },
    { field: 'materialCode', headerName: '품목코드', type: 'text', width: 110, ...readOnly },
    { field: 'materialName', headerName: '품목명', type: 'text', width: 170, ...readOnly },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, ...readOnly },
    { field: 'unit', headerName: '단위', type: 'text', width: 64, align: 'center', ...readOnly },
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
      onValueChange: (_row, value) => ({ warehouseId: String(value ?? '') }),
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
}

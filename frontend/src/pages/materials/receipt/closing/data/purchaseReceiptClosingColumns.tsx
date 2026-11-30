import { Link } from '@mui/material';
import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import { calculateOrderAmounts, type PurchaseAmountRules } from '../../../order/create/data/purchaseOrderAmounts';
import {
  CLOSE_TYPE_OPTIONS,
  formatClosingMonth,
  TAX_TYPE_OPTIONS,
  VAT_INCLUDED_OPTIONS,
} from '../services/purchaseReceiptClosing.service';
import type {
  ClosingTaxType,
  PurchaseReceiptClosingRow,
  PurchaseReceiptClosingSearchModel,
} from '../types/purchaseReceiptClosing.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.receipt');

const amount = <T extends object>(
  field: keyof T,
  headerName: string,
  width: number,
  contractField: string,
  extra: Partial<F1GridColumn<T>> = {},
): F1GridColumn<T> => ({
  field,
  headerName,
  ...decimalColumnOptions(DECIMAL_COLUMNS, contractField),
  width,
  align: 'right',
  editable: false,
  ...extra,
});

export type ClosingRowColumnOptions = {
  /** 마감·해제 권한이 있을 때만 단가·세금 구분을 고칠 수 있다. */
  canEdit: boolean;
  /** 정책 금액 규칙. 정책을 읽기 전에는 없다. */
  amountRules?: PurchaseAmountRules;
  /** 입고번호 클릭 시 입고 상세를 연다. */
  onOpenReceipt?: (row: PurchaseReceiptClosingRow) => void;
  /** 발주번호 클릭 시 발주 상세를 연다. */
  onOpenOrder?: (row: PurchaseReceiptClosingRow) => void;
  /** 검사번호 클릭 시 검사 상세를 연다. */
  onOpenInspection?: (row: PurchaseReceiptClosingRow) => void;
};

/** 입고 행(오른쪽 그리드). 마감 행은 읽기 전용이다. */
export function createClosingRowColumns({
  canEdit,
  amountRules,
  onOpenReceipt,
  onOpenOrder,
  onOpenInspection,
}: ClosingRowColumnOptions): F1GridColumn<PurchaseReceiptClosingRow>[] {
  const editableOpen = (row: PurchaseReceiptClosingRow) => canEdit && !row.closed;
  const link = (label: string, ariaLabel: string, onClick: () => void) => (
    <Link component="button" type="button" underline="hover" aria-label={ariaLabel}
      onClick={(event) => { event.stopPropagation(); onClick(); }}
      sx={{ position: 'relative', zIndex: 1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, fontSize: 'inherit', verticalAlign: 'baseline' }}>
      {label}
    </Link>
  );
  const recalc = (
    row: PurchaseReceiptClosingRow,
    changes: Partial<Pick<PurchaseReceiptClosingRow, 'unitPrice' | 'taxType' | 'vatIncludedAt'>>,
  ): Partial<PurchaseReceiptClosingRow> => {
    const merged = { ...row, ...changes };
    // 영세·면세는 부가세 포함을 쓸 수 없으므로 별도로 되돌린다.
    const vatIncludedAt = merged.taxType === 'TAXABLE' ? merged.vatIncludedAt : 'N';
    return {
      ...changes,
      vatIncludedAt,
      ...calculateOrderAmounts(merged.receiptQty, merged.unitPrice, merged.taxType, vatIncludedAt === 'Y', null, amountRules),
    };
  };
  return [
    { field: 'purchaseReceiptDetailId', headerName: 'No', type: 'rownumber', width: 56, align: 'center', pinned: 'left' },
    {
      field: 'receiptNo', headerName: '입고번호', type: 'text', width: 150, align: 'center', editable: false, pinned: 'left',
      renderCell: ({ row }) => onOpenReceipt && row.purchaseReceiptId
        ? link(row.receiptNo, `${row.receiptNo} 입고 상세 보기`, () => onOpenReceipt(row)) : row.receiptNo,
    },
    {
      field: 'closed', headerName: '마감', type: 'text', width: 64, align: 'center', editable: false,
      getValue: (row) => (row.closed ? '마감' : ''),
    },
    {
      field: 'closingMonth', headerName: '마감월', type: 'text', width: 84, align: 'center', editable: false,
      getValue: (row) => formatClosingMonth(row.closingMonth),
    },
    { field: 'receiptDt', headerName: '입고일', type: 'date', width: 100, align: 'center', editable: false },
    {
      field: 'orderNo', headerName: '발주번호', type: 'text', width: 150, align: 'center', editable: false,
      renderCell: ({ row }) => onOpenOrder && row.purchaseOrderId && row.orderNo
        ? link(row.orderNo, `${row.orderNo} 발주 상세 보기`, () => onOpenOrder(row)) : row.orderNo,
    },
    { field: 'materialCode', highlightSearch: true, headerName: '품목코드', type: 'text', width: 110, align: 'center', editable: false },
    { field: 'materialName', highlightSearch: true, headerName: '품목명', type: 'text', width: 170, editable: false },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, editable: false },
    { field: 'unit', headerName: '단위', type: 'text', width: 60, align: 'center', editable: false },
    // 수량은 자릿수를 고정하지 않고 정책 관리의 모듈 소수점 정책을 따른다. 품목마다 단위가 달라 합계는 내지 않는다.
    amount('receiptQty', '입고수량', 100, 'receiptQty'),
    {
      field: 'unitPrice',
      headerName: '단가',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'unitPrice'),
      width: 110,
      align: 'right',
      editable: editableOpen,
      min: 0,
      validate: (value) => {
        if (value === null || value === undefined || String(value) === '') return '단가를 입력해 주세요.';
        return Number(value) >= 0 ? true : '단가는 0 이상이어야 합니다.';
      },
      onValueChange: (row, value) => {
        const price = value === null || value === undefined || value === '' ? 0 : Number(value);
        return recalc(row, { unitPrice: Number.isFinite(price) ? price : 0 });
      },
    },
    {
      field: 'taxType',
      headerName: '부가세구분',
      type: 'select',
      options: TAX_TYPE_OPTIONS,
      width: 100,
      align: 'center',
      editable: editableOpen,
      onValueChange: (row, value) => recalc(row, { taxType: String(value ?? 'TAXABLE') as ClosingTaxType }),
    },
    {
      field: 'vatIncludedAt',
      headerName: '부가세포함',
      type: 'select',
      options: VAT_INCLUDED_OPTIONS,
      width: 100,
      align: 'center',
      editable: (row) => editableOpen(row) && row.taxType === 'TAXABLE',
      onValueChange: (row, value) => recalc(row, { vatIncludedAt: value === 'Y' ? 'Y' : 'N' }),
    },
    amount('supplyAmt', '공급가', 120, 'supplyAmt', { summaryType: 'sum' }),
    amount('vatAmt', '부가세', 110, 'vatAmt', { summaryType: 'sum' }),
    amount('totalAmt', '합계', 120, 'totalAmt', { summaryType: 'sum' }),
    { field: 'warehouseName', headerName: '입고창고', type: 'text', width: 110, align: 'center', editable: false },
    {
      field: 'inspectionNo', headerName: '검사번호', type: 'text', width: 150, align: 'center', editable: false,
      renderCell: ({ row }) => onOpenInspection && row.inspectionId && row.inspectionNo
        ? link(row.inspectionNo, `${row.inspectionNo} 검사 상세 보기`, () => onOpenInspection(row)) : row.inspectionNo,
    },
    { field: 'remark', headerName: '비고', type: 'text', width: 180, editable: false },
  ];
}

/** 상세검색 영역 정의용 열. 화면에는 표시되지 않고 검색 필드 정의로만 쓴다. */
export function createClosingSearchColumns(): F1GridColumn<PurchaseReceiptClosingSearchModel>[] {
  return [
    {
      field: 'receiptDt',
      headerName: '입고일',
      type: 'date',
      hidden: true,
      search: {
        required: true,
        label: '입고일',
        order: 1,
        span: 2,
        group: '입고일',
        defaultValue: {
          from: { type: 'systemDate', offset: { months: -1 } },
          to: { type: 'systemDate' },
        },
      },
    },
    {
      field: 'closingMonth',
      headerName: '마감월',
      type: 'text',
      hidden: true,
      search: { required: true, inputType: 'month', label: '마감월', order: 3, span: 1, group: '선택' },
    },
    {
      field: 'closeType',
      headerName: '조회구분',
      type: 'select',
      options: CLOSE_TYPE_OPTIONS,
      hidden: true,
      search: { required: true, allowEmpty: false, label: '조회구분', order: 4, span: 1, group: '선택' },
    },
    {
      field: 'orderNo',
      headerName: '발주번호',
      type: 'text',
      hidden: true,
      search: { label: '발주번호', order: 2, span: 1, group: '텍스트' },
    },
  ];
}

import { Link } from '@mui/material';
import { F1GridHighlightText } from '../../../../../shared/components/f1-grid';
import type { F1GridColumn } from '../../../../../shared/components/f1-grid/types/grid.types';
import type { SalesOrderStatusRow } from '../types/salesOrderStatus.types';
import { getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import { SalesStatusBadge } from '../../../shared/SalesStatusBadge';
import {
  getSalesOrderCodeLabel,
  type SalesOrderCodeOption,
} from '../../services/salesOrderCommonCode.service';

export type SalesOrderStatusColumnOptions = {
  onOpenOrder?: (row: SalesOrderStatusRow) => void;
  orderStatusOptions?: SalesOrderCodeOption[];
  progressStatusOptions?: SalesOrderCodeOption[];
  deliveryMethodOptions?: SalesOrderCodeOption[];
};

const amountColumn = (
  field: keyof SalesOrderStatusRow,
  headerName: string,
  type: 'number' | 'decimal' | 'currency',
  width = 120,
): F1GridColumn<SalesOrderStatusRow> => {
  const fieldMap: Partial<Record<keyof SalesOrderStatusRow, string>> = {
    orderQty: 'orderQty', unitPrice: 'unitPrice', supplyAmt: 'supplyAmount',
    vatAmt: 'vatAmount', totalAmt: 'totalAmount',
  };
  const contractField = fieldMap[field];
  const column = contractField ? getDecimalColumnContract('sales.order')[contractField] : undefined;
  const { type: contractType, ...decimal } = column ?? { type };
  return ({
  field,
  headerName,
  type: contractType,
  decimal,
  exactDecimal: true,
  width,
  align: 'right',
  editable: false,
  search: { hidden: true },
  });
};

export function createSalesOrderStatusColumns({
  onOpenOrder,
  orderStatusOptions = [],
  progressStatusOptions = [],
  deliveryMethodOptions = [],
}: SalesOrderStatusColumnOptions = {}): F1GridColumn<SalesOrderStatusRow>[] {
  return [
    {
      field: 'salesOrderDetailId',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      search: { hidden: true },
      form: { hidden: true },
    },
    {
      type: 'text',
      field: 'orderNo',
      headerName: '수주번호',
      width: 140,
      pinned: 'left',
      editable: false,
      mergeRows: true,
      align: 'center',
      search: { label: '수주번호', order: 2, span: 1, group: '텍스트' },
      highlightSearch: true,
      renderCell: onOpenOrder
        ? ({ row, highlightKeyword }) => (
            <Link
              component="button"
              type="button"
              underline="hover"
              aria-label={`${row.orderNo} 상세 보기`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenOrder(row);
              }}
              // 병합 영역에서는 투명한 후속 행 셀이 위에 겹치므로 링크만 위로 올려 클릭을 받는다.
              sx={{
                position: 'relative',
                zIndex: 1,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: 600,
                fontSize: 'inherit',
                verticalAlign: 'baseline',
              }}
            >
              {highlightKeyword ? <F1GridHighlightText text={row.orderNo} keyword={highlightKeyword} /> : row.orderNo}
            </Link>
          )
        : undefined,
    },
    {
      field: 'orderDt',
      headerName: '수주일자',
      type: 'date',
      width: 80,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: {
        required: true,
        label: '수주일자',
        order: 1,
        span: 2,
        group: '수주일자',
        defaultValue: {
          from: { type: 'systemDate', offset: { months: -1 } },
          to: { type: 'systemDate' },
        },
      },
    },
    {
      field: 'customerCode',
      headerName: '거래처코드',
      width: 80,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: { hidden: true },
      highlightSearch: true,
    },
    {
      field: 'customerName',
      headerName: '거래처명',
      width: 160,
      editable: false,
      mergeRows: true,
      highlightSearch: true,
      search: { label: '거래처', order: 3, span: 1, group: '텍스트' },
    },
    {
      field: 'quotNo',
      headerName: '견적번호',
      width: 140,
      editable: false,
      mergeRows: true,
      highlightSearch: true,
      search: { label: '견적번호', order: 4, span: 1, group: '텍스트' },
    },
    {
      field: 'status',
      headerName: '수주상태',
      type: 'select',
      options: orderStatusOptions,
      width: 80,
      align: 'center',
      editable: false,
      hidden: true,
      mergeRows: true,
      search: { label: '수주상태', order: 6, span: 1, group: '선택' },
    },
    {
      field: 'deliveryPlace',
      headerName: '납품장소',
      width: 150,
      editable: false,
      mergeRows: true,
      search: { hidden: true },
    },
    {
      field: 'deliveryMethod',
      headerName: '배송방법',
      renderCell: ({ row }) =>
        getSalesOrderCodeLabel(deliveryMethodOptions, row.deliveryMethod),
      width: 110,
      editable: false,
      mergeRows: true,
      search: { hidden: true },
    },
    {
      field: 'lineNo',
      headerName: '행',
      type: 'number',
      width: 60,
      align: 'center',
      editable: false,
      search: { hidden: true },
    },
    {
      field: 'lineStatus',
      headerName: '진행상태',
      type: 'select',
      options: progressStatusOptions,
      width: 100,
      align: 'center',
      editable: false,
      renderCell: ({ row }) => (
        <SalesStatusBadge
          status={row.lineStatus}
          label={getSalesOrderCodeLabel(progressStatusOptions, row.lineStatus)}
        />
      ),
      search: { label: '진행상태', order: 7, span: 1, group: '선택' },
    },
    {
      field: 'materialCode',
      headerName: '품목코드',
      type: 'text',
      width: 80,
      align: 'center',
      editable: false,
      highlightSearch: true,
      search: { hidden: true },
    },
    {
      field: 'materialName',
      headerName: '품목명',
      width: 180,
      editable: false,
      highlightSearch: true,
      search: { label: '품목', order: 5, span: 1, group: '텍스트' },
    },
    {
      field: 'unit',
      headerName: '단위',
      width: 70,
      align: 'center',
      editable: false,
      search: { hidden: true },
    },
    { ...amountColumn('orderQty', '주문수량', 'number'), summaryType: 'sum' },
    amountColumn('unitPrice', '단가', 'decimal', 130),
    { ...amountColumn('supplyAmt', '공급가', 'currency', 130), summaryType: 'sum' },
    { ...amountColumn('vatAmt', '부가세', 'currency', 120), summaryType: 'sum' },
    { ...amountColumn('totalAmt', '합계', 'currency', 140), summaryType: 'sum' },
    {
      field: 'deliveryDt',
      headerName: '납기일자',
      type: 'date',
      width: 80,
      align: 'center',
      editable: false,
      search: { label: '납기일자', order: 8, span: 2, group: '부가날짜' },
    },
    amountColumn('shippedQty', '출하수량', 'number'),
    {
      field: 'remark',
      headerName: '비고',
      width: 200,
      editable: false,
      search: { hidden: true },
    },
  ];
}

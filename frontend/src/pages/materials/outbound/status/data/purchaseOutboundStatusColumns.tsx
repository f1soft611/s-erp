import { Link } from '@mui/material';
import { F1GridHighlightText } from '../../../../../shared/components/f1-grid';
import type { F1GridColumn, F1GridOption } from '../../../../../shared/components/f1-grid/types/grid.types';
import {
  PURCHASE_OUTBOUND_PROGRESS_OPTIONS,
  PURCHASE_OUTBOUND_STATUS_OPTIONS,
} from '../services/purchaseOutboundStatus.service';
import type { PurchaseOutboundStatusRow } from '../types/purchaseOutboundStatus.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.outbound');

export type PurchaseOutboundStatusColumnOptions = {
  onOpenRequest?: (row: PurchaseOutboundStatusRow) => void;
  useTypeOptions?: F1GridOption[];
};

const quantityColumn = (
  field: keyof PurchaseOutboundStatusRow,
  headerName: string,
): F1GridColumn<PurchaseOutboundStatusRow> => ({
  field,
  headerName,
  ...decimalColumnOptions(DECIMAL_COLUMNS, String(field) === 'requestQty' ? 'requestQty' : 'outboundQty'),
  width: 100,
  align: 'right',
  editable: false,
  search: { hidden: true },
});

export function createPurchaseOutboundStatusColumns({
  onOpenRequest,
  useTypeOptions = [],
}: PurchaseOutboundStatusColumnOptions = {}): F1GridColumn<PurchaseOutboundStatusRow>[] {
  return [
    {
      field: 'purchaseOutboundRequestDetailId',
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
      field: 'requestNo',
      highlightSearch: true,
      headerName: '의뢰번호',
      width: 150,
      editable: false,
      mergeRows: true,
      align: 'center',
      search: { label: '의뢰번호', order: 2, span: 1, group: '텍스트' },
      renderCell: onOpenRequest
        ? ({ row, highlightKeyword }) => (
            <Link
              component="button"
              type="button"
              underline="hover"
              aria-label={`${row.requestNo} 상세 보기`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenRequest(row);
              }}
              // 병합 영역에서는 후속 행 셀이 위에 겹치므로 링크만 위로 올려 클릭을 받는다.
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
              {highlightKeyword ? <F1GridHighlightText text={row.requestNo} keyword={highlightKeyword} /> : row.requestNo}
            </Link>
          )
        : undefined,
    },
    {
      field: 'requestDt',
      headerName: '의뢰일',
      type: 'date',
      width: 90,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: {
        required: true,
        label: '의뢰일',
        order: 1,
        span: 2,
        group: '의뢰일',
        defaultValue: {
          from: { type: 'systemDate', offset: { months: -1 } },
          to: { type: 'systemDate' },
        },
      },
    },
    {
      field: 'requesterName',
      highlightSearch: true,
      headerName: '요청자',
      type: 'text',
      width: 90,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: { label: '요청자', order: 3, span: 1, group: '텍스트' },
    },
    {
      field: 'status',
      headerName: '상태',
      type: 'select',
      options: PURCHASE_OUTBOUND_STATUS_OPTIONS,
      width: 70,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: { label: '상태', order: 5, span: 1, group: '선택', required: true, allowEmpty: false },
    },
    { field: 'lineNo', headerName: '순번', type: 'number', width: 50, align: 'center', editable: false, search: { hidden: true } },
    {
      field: 'materialCode',
      highlightSearch: true,
      headerName: '품목코드',
      type: 'text',
      width: 110,
      align: 'center',
      editable: false,
      search: { label: '품목', order: 4, span: 1, group: '텍스트' },
    },
    { field: 'materialName', highlightSearch: true, headerName: '품목명', type: 'text', width: 180, editable: false, search: { hidden: true } },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, editable: false, search: { hidden: true } },
    { field: 'unit', headerName: '단위', type: 'text', width: 60, align: 'center', editable: false, search: { hidden: true } },
    quantityColumn('requestQty', '요청량'),
    quantityColumn('outboundQty', '출고량'),
    quantityColumn('remainQty', '미출고량'),
    {
      field: 'progress',
      headerName: '출고진행',
      type: 'select',
      options: PURCHASE_OUTBOUND_PROGRESS_OPTIONS,
      width: 90,
      align: 'center',
      editable: false,
      search: { label: '출고진행', order: 6, span: 1, group: '선택' },
    },
    {
      field: 'outRequestDt',
      headerName: '불출요청일',
      type: 'date',
      width: 100,
      align: 'center',
      editable: false,
      search: { hidden: true },
    },
    {
      field: 'useTypeName',
      headerName: '사용용도',
      type: 'select',
      options: useTypeOptions,
      width: 100,
      align: 'center',
      editable: false,
      getValue: (row) => row.useTypeName ?? row.useType ?? '',
      renderCell: ({ row }) => row.useTypeName ?? row.useType ?? '',
      search: { hidden: true },
    },
    { field: 'requestRemark', headerName: '비고', type: 'text', width: 180, editable: false, search: { hidden: true } },
  ];
}

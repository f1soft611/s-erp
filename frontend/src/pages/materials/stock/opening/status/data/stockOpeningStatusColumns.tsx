import { Link } from '@mui/material';
import { F1GridHighlightText } from '../../../../../../shared/components/f1-grid';
import type { F1GridColumn } from '../../../../../../shared/components/f1-grid/types/grid.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../../shared/services/decimalColumnContract';
import { STOCK_OPENING_STATUS_OPTIONS } from '../services/stockOpeningStatus.service';
import type { StockOpeningStatusRow } from '../types/stockOpeningStatus.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.stockOpening');

export type StockOpeningStatusColumnOptions = {
  onOpenOpening?: (row: StockOpeningStatusRow) => void;
};

const linkSx = {
  position: 'relative',
  zIndex: 1,
  maxWidth: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontWeight: 600,
  fontSize: 'inherit',
  verticalAlign: 'baseline',
} as const;

export function createStockOpeningStatusColumns({
  onOpenOpening,
}: StockOpeningStatusColumnOptions = {}): F1GridColumn<StockOpeningStatusRow>[] {
  return [
    {
      field: 'stockOpeningDetailId',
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
      field: 'openingNo',
      highlightSearch: true,
      headerName: '문서번호',
      width: 170,
      editable: false,
      mergeRows: true,
      align: 'center',
      search: { hidden: true },
      renderCell: onOpenOpening
        ? ({ row, highlightKeyword }) => (
            <Link
              component="button"
              type="button"
              underline="hover"
              aria-label={`${row.openingNo} 상세 보기`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenOpening(row);
              }}
              // 병합 영역에서는 후속 행 셀이 위에 겹치므로 링크만 위로 올려 클릭을 받는다.
              sx={linkSx}
            >
              {highlightKeyword ? <F1GridHighlightText text={row.openingNo} keyword={highlightKeyword} /> : row.openingNo}
            </Link>
          )
        : undefined,
    },
    {
      field: 'openingDt',
      headerName: '기준일',
      type: 'date',
      width: 100,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: {
        required: true,
        label: '기준일',
        order: 1,
        span: 2,
        group: '기준일',
        defaultValue: {
          from: { type: 'systemDate', offset: { months: -1 } },
          to: { type: 'systemDate' },
        },
      },
    },
    {
      field: 'status',
      headerName: '상태',
      type: 'select',
      options: STOCK_OPENING_STATUS_OPTIONS,
      width: 70,
      align: 'center',
      editable: false,
      mergeRows: true,
      search: { label: '상태', order: 2, span: 1, group: '선택', required: true, allowEmpty: false },
    },
    { field: 'lineNo', headerName: '순번', type: 'number', width: 50, align: 'center', editable: false, search: { hidden: true } },
    { field: 'warehouseName', headerName: '창고', type: 'text', width: 120, align: 'center', editable: false, search: { hidden: true } },
    { field: 'locationLabel', headerName: 'Location', type: 'text', width: 140, align: 'center', editable: false, search: { hidden: true } },
    { field: 'materialCode', highlightSearch: true, headerName: '품목코드', type: 'text', width: 110, align: 'center', editable: false, search: { hidden: true } },
    { field: 'materialName', highlightSearch: true, headerName: '품목명', type: 'text', width: 180, editable: false, search: { hidden: true } },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, editable: false, search: { hidden: true } },
    { field: 'unit', headerName: '단위', type: 'text', width: 60, align: 'center', editable: false, search: { hidden: true } },
    { field: 'lotNo', headerName: 'LOT번호', type: 'text', width: 130, align: 'center', editable: false, search: { hidden: true } },
    { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 100, align: 'center', editable: false, search: { hidden: true } },
    { field: 'expireDt', headerName: '소비기한', type: 'date', width: 100, align: 'center', editable: false, search: { hidden: true } },
    {
      field: 'openingQty',
      headerName: '수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'openingQty'),
      width: 110,
      align: 'right',
      editable: false,
      search: { hidden: true },
    },
    { field: 'remark', headerName: '비고', type: 'text', width: 180, editable: false, search: { hidden: true } },
    { field: 'createdByName', headerName: '등록자', type: 'text', width: 90, align: 'center', editable: false, search: { hidden: true } },
    { field: 'createdAt', headerName: '등록일시', type: 'text', width: 150, align: 'center', editable: false, search: { hidden: true } },
  ];
}

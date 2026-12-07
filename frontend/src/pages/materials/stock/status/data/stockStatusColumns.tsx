import { Box, Link } from '@mui/material';
import { F1GridHighlightText } from '../../../../../shared/components/f1-grid';
import type { F1GridColumn } from '../../../../../shared/components/f1-grid/types/grid.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import { STOCK_STATUS_VIEW_OPTIONS, STOCK_STATUS_ZERO_OPTIONS } from '../services/stockStatus.service';
import type { StockStatusRow, StockStatusView } from '../types/stockStatus.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.stockStatus');

export type StockStatusColumnOptions = {
  /** 그리드에 보이는 컬럼을 정하는 보기 단위. 조회 조건은 항상 LOT 기준 컬럼 전체에서 만든다. */
  view?: StockStatusView;
  warehouseOptions?: { value: string; label: string }[];
  onOpenLedger?: (row: StockStatusRow) => void;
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

/** 소비기한 칸: 경과는 빨강, 임박은 주황. 색만으로 구분하지 않도록 문구를 함께 붙인다. */
export function StockExpireCell({ row }: { row: Pick<StockStatusRow, 'expireDt' | 'expireStatus' | 'expireLabel'> }) {
  if (!row.expireDt) return <span>-</span>;
  const color = row.expireStatus === 'EXPIRED' ? 'error.main' : row.expireStatus === 'NEAR' ? 'warning.dark' : 'inherit';
  return (
    <Box component="span" data-expire-status={row.expireStatus} sx={{ color, fontWeight: color === 'inherit' ? 400 : 600 }}>
      {row.expireDt}
      {row.expireLabel ? ` (${row.expireLabel})` : ''}
    </Box>
  );
}

export function createStockStatusColumns({
  view = 'LOT',
  warehouseOptions = [],
  onOpenLedger,
}: StockStatusColumnOptions = {}): F1GridColumn<StockStatusRow>[] {
  const lotView = view === 'LOT';
  const hasWarehouse = view !== 'ITEM';
  const hide = { hidden: true } as const;
  return [
    // 조회 조건 전용(그리드에는 보이지 않는다)
    {
      field: 'groupBy',
      headerName: '보기',
      type: 'select',
      options: STOCK_STATUS_VIEW_OPTIONS,
      ...hide,
      search: { label: '보기', order: 1, span: 1, group: '선택', required: true, allowEmpty: false },
    },
    {
      field: 'periodDt',
      headerName: '조회기간',
      type: 'date',
      ...hide,
      search: { label: '조회기간', order: 2, span: 2, group: '조회기간' },
    },
    {
      field: 'warehouseId',
      headerName: '창고',
      type: 'select',
      options: warehouseOptions,
      ...hide,
      search: { label: '창고', order: 3, span: 1, group: '선택' },
    },
    {
      field: 'locationCode',
      headerName: 'Location',
      type: 'text',
      ...hide,
      search: { label: 'Location(LOT별)', order: 4, span: 1, group: '선택' },
    },
    {
      field: 'nearDays',
      headerName: '임박 기준일수',
      type: 'number',
      ...hide,
      search: { label: '임박 기준일수', order: 7, span: 1, group: '선택' },
    },
    {
      field: 'includeZero',
      headerName: '재고 0',
      type: 'select',
      options: STOCK_STATUS_ZERO_OPTIONS,
      ...hide,
      search: { label: '재고 0', order: 8, span: 1, group: '선택', required: true, allowEmpty: false },
    },
    {
      field: 'rowKey',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      search: { hidden: true },
      form: { hidden: true },
    },
    ...(hasWarehouse
      ? [{ field: 'warehouseName', headerName: '창고', type: 'text', width: 120, align: 'center', editable: false, search: { hidden: true } } as F1GridColumn<StockStatusRow>]
      : []),
    ...(lotView
      ? [{ field: 'locationLabel', headerName: 'Location', type: 'text', width: 140, align: 'center', editable: false, search: { hidden: true } } as F1GridColumn<StockStatusRow>]
      : []),
    {
      field: 'materialCode',
      highlightSearch: true,
      headerName: '품목코드',
      type: 'text',
      width: 110,
      align: 'center',
      editable: false,
      search: { hidden: true },
      renderCell: onOpenLedger
        ? ({ row, highlightKeyword }) => (
            <Link
              component="button"
              type="button"
              underline="hover"
              aria-label={`${row.materialCode ?? ''} 수불 이력 보기`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenLedger(row);
              }}
              sx={linkSx}
            >
              {highlightKeyword ? <F1GridHighlightText text={row.materialCode ?? ''} keyword={highlightKeyword} /> : row.materialCode}
            </Link>
          )
        : undefined,
    },
    { field: 'materialName', highlightSearch: true, headerName: '품목명', type: 'text', width: 180, editable: false, search: { hidden: true } },
    { field: 'materialSpec', headerName: '규격', type: 'text', width: 110, editable: false, search: { hidden: true } },
    { field: 'unit', headerName: '단위', type: 'text', width: 60, align: 'center', editable: false, search: { hidden: true } },
    ...(lotView
      ? [
          {
            field: 'lotNo',
            headerName: 'LOT번호',
            type: 'text',
            width: 130,
            align: 'center',
            editable: false,
            search: { label: 'LOT번호', order: 5, span: 1, group: '선택' },
          } as F1GridColumn<StockStatusRow>,
          { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 100, align: 'center', editable: false, search: { hidden: true } } as F1GridColumn<StockStatusRow>,
        ]
      : [
          // 합산 보기에서도 LOT번호 조건은 쓸 수 있도록 숨김 조건 컬럼을 둔다.
          { field: 'lotNo', headerName: 'LOT번호', type: 'text', hidden: true, search: { label: 'LOT번호', order: 5, span: 1, group: '선택' } } as F1GridColumn<StockStatusRow>,
        ]),
    {
      field: 'expireDt',
      headerName: lotView ? '소비기한' : '가장 빠른 소비기한',
      type: 'date',
      width: lotView ? 140 : 170,
      align: 'center',
      editable: false,
      renderCell: ({ row }) => <StockExpireCell row={row} />,
      search: { label: '소비기한', order: 6, span: 2, group: '소비기한' },
    },
    ...(!lotView
      ? [{ field: 'lotCount', headerName: 'LOT 수', type: 'number', width: 70, align: 'right', editable: false, search: { hidden: true } } as F1GridColumn<StockStatusRow>]
      : []),
    {
      field: 'carryQty',
      headerName: '이월수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'carryQty'),
      width: 110,
      align: 'right',
      editable: false,
      search: { hidden: true },
    },
    {
      field: 'inQty',
      headerName: '입고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'inQty'),
      width: 110,
      align: 'right',
      editable: false,
      search: { hidden: true },
    },
    {
      field: 'outQty',
      headerName: '출고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'outQty'),
      width: 110,
      align: 'right',
      editable: false,
      search: { hidden: true },
    },
    {
      field: 'stockQty',
      headerName: '재고수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'stockQty'),
      width: 110,
      align: 'right',
      editable: false,
      search: { hidden: true },
    },
  ];
}

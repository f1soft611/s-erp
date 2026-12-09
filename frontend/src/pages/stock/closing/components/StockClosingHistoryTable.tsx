import { Box, Typography } from '@mui/material';
import { F1Grid, type F1GridColumn } from '../../../../shared/components/f1-grid';
import { STOCK_CLOSING_TYPE_LABELS, stockClosingActionLabel } from '../services/stockClosing.service';
import type { StockClosingRow } from '../types/stockClosing.types';

type Props = {
  rows: StockClosingRow[];
};

/** 마감 이력(최신순). 마감 지정과 해제가 모두 한 줄씩 남는다. */
export function StockClosingHistoryTable({ rows }: Props) {
  const columns: F1GridColumn<StockClosingRow>[] = [
    { field: 'createdAt', headerName: '처리일시', editable: false, flex: 1.4, align: 'center', headerAlign: 'center' },
    {
      field: 'actionType',
      headerName: '구분',
      editable: false,
      flex: 0.9,
      align: 'center',
      headerAlign: 'center',
      getValue: (row) => stockClosingActionLabel(row),
    },
    {
      field: 'closingType',
      headerName: '마감 기준',
      editable: false,
      flex: 1,
      align: 'center',
      headerAlign: 'center',
      getValue: (row) => row.closingType ? STOCK_CLOSING_TYPE_LABELS[row.closingType] : '-',
    },
    { field: 'closingValue', headerName: '입력 값', editable: false, flex: 0.9, align: 'center', headerAlign: 'center' },
    { field: 'closingDt', headerName: '제한 기준일', editable: false, flex: 1.1, align: 'center', headerAlign: 'center' },
    {
      field: 'createdByName',
      headerName: '처리자',
      editable: false,
      flex: 1,
      align: 'center',
      headerAlign: 'center',
      getValue: (row) => row.createdByName || row.createdBy || '-',
    },
    { field: 'remark', headerName: '비고', editable: false, flex: 1.7, align: 'left', headerAlign: 'left' },
  ];

  return (
    <Box sx={{ flex: '1 1 0%', minHeight: 0, minWidth: 0, overflow: 'hidden', px: 2, pb: 2 }}>
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
          마감 이력이 없습니다.
        </Typography>
      ) : (
        <F1Grid
          rows={rows}
          columns={columns}
          storageKey="stock-closing-history-grid-v1"
          rowKey="closingId"
          ariaLabel="재고마감 이력"
          height="100%"
          minHeight={240}
          showCheckbox={false}
          rowFormPlugin={{ enabled: false }}
          disableContextMenu
          disableSorting
          disableFiltering
          allowAddRootInContextMenu={false}
          allowAddRowInContextMenu={false}
          allowDuplicateRowInContextMenu={false}
          allowDeleteRowInContextMenu={false}
        />
      )}
    </Box>
  );
}

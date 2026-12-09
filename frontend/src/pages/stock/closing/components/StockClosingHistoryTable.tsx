import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { STOCK_CLOSING_TYPE_LABELS, stockClosingActionLabel } from '../services/stockClosing.service';
import type { StockClosingRow } from '../types/stockClosing.types';

type Props = {
  rows: StockClosingRow[];
};

/** 마감 이력(최신순). 마감 지정과 해제가 모두 한 줄씩 남는다. */
export function StockClosingHistoryTable({ rows }: Props) {
  return (
    <TableContainer>
      <Table size="small" aria-label="재고마감 이력">
        <TableHead>
          <TableRow>
            <TableCell>처리일시</TableCell>
            <TableCell>구분</TableCell>
            <TableCell>마감 기준</TableCell>
            <TableCell>입력 값</TableCell>
            <TableCell>제한 기준일</TableCell>
            <TableCell>처리자</TableCell>
            <TableCell>비고</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7}>
                <Typography variant="body2" color="text.secondary" align="center">
                  마감 이력이 없습니다.
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.closingId}>
                <TableCell>{row.createdAt}</TableCell>
                <TableCell>{stockClosingActionLabel(row)}</TableCell>
                <TableCell>{row.closingType ? STOCK_CLOSING_TYPE_LABELS[row.closingType] : '-'}</TableCell>
                <TableCell>{row.closingValue ?? '-'}</TableCell>
                <TableCell>{row.closingDt ?? '-'}</TableCell>
                <TableCell>{row.createdBy}</TableCell>
                <TableCell>{row.remark ?? ''}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

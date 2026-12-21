import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import type { WorkStandardProcessRow } from '../../types/workStandard.types';

type Props = {
  rows: WorkStandardProcessRow[];
};

/** 상세 패널용 공정절차 요약 표. 순서, 작업장, 공정명, 작업설명, 투입원료를 보여 준다. */
export function WorkStandardProcessOverview({ rows }: Props) {
  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        등록된 공정절차가 없습니다.
      </Typography>
    );
  }
  return (
    <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
      <Table size="small" aria-label="공정절차 목록">
        <TableHead>
          <TableRow sx={{ bgcolor: 'action.hover' }}>
            <TableCell align="center">순서</TableCell>
            <TableCell>작업장</TableCell>
            <TableCell>공정명</TableCell>
            <TableCell>작업설명</TableCell>
            <TableCell>투입원료</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={row.rowId}>
              <TableCell align="center">{index + 1}</TableCell>
              <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.processGroup || '-'}</TableCell>
              <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.processName || '-'}</TableCell>
              <TableCell
                data-important={row.important ? 'true' : undefined}
                sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', fontWeight: row.important ? 700 : 400 }}
              >{row.description || '-'}</TableCell>
              <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.inputMaterials || '-'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

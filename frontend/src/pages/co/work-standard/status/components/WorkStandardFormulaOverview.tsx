import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import { Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import type { WorkStandardFormulaRow } from '../../types/workStandard.types';

type Props = {
  rows: WorkStandardFormulaRow[];
};

const BOM_LABELS: Record<string, string> = { PURCHASE: '구매품', SEMI: '반제품' };

/** 100% 합계를 부동소수점 오차 없이 계산한다(소수 6자리 정수 환산). */
function sumPercent(rows: WorkStandardFormulaRow[]): string {
  const scaled = rows.reduce((total, row) => total + Math.round((Number(row.contentPercent) || 0) * 1_000_000), 0);
  return String(scaled / 1_000_000);
}

/** 상세 패널용 배합비 요약 표. */
export function WorkStandardFormulaOverview({ rows }: Props) {
  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        등록된 배합비가 없습니다.
      </Typography>
    );
  }
  return (
    <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
      <Table size="small" aria-label="배합비">
        <TableHead>
          <TableRow sx={{ bgcolor: 'action.hover' }}>
            <TableCell align="center">투입순서</TableCell>
            <TableCell>원료</TableCell>
            <TableCell align="right">중량</TableCell>
            <TableCell align="right">함량(%)</TableCell>
            <TableCell align="center">BOM구분</TableCell>
            <TableCell align="center">원료풀기</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.rowId}>
              <TableCell align="center">{row.inputOrder}</TableCell>
              <TableCell sx={{ overflowWrap: 'anywhere' }}>
                {row.materialName}
                {row.spec ? (
                  <Typography component="span" variant="caption" color="text.secondary">{` ${row.spec}`}</Typography>
                ) : null}
              </TableCell>
              <TableCell align="right">{row.contentWeight ?? ''}</TableCell>
              <TableCell align="right">{row.contentPercent}</TableCell>
              <TableCell align="center">
                <Chip
                  size="small"
                  variant="outlined"
                  color={row.bomType === 'SEMI' ? 'primary' : 'default'}
                  label={BOM_LABELS[row.bomType] ?? (row.bomType || BOM_LABELS.PURCHASE)}
                />
              </TableCell>
              <TableCell align="center">
                {row.materialDissolving ? <CheckCircleOutlineIcon color="primary" fontSize="small" aria-label="원료풀기 사용" /> : null}
              </TableCell>
            </TableRow>
          ))}
          <TableRow aria-label="합계" sx={{ '& td': { fontWeight: 700 } }}>
            <TableCell colSpan={3}>합계</TableCell>
            <TableCell align="right">{sumPercent(rows)}</TableCell>
            <TableCell colSpan={2} />
          </TableRow>
        </TableBody>
      </Table>
    </TableContainer>
  );
}


import type { ReactNode } from 'react';
import { Box, Chip, Stack, Table, TableContainer, Typography } from '@mui/material';

/**
 * 상세 패널의 표. 수주현황 상세의 "수주 품목" 표와 같은 모양
 * (제목+건수 칩, 테두리 둥근 컨테이너, 회색 머리글, 짝수 행 음영, 마지막 행 하단선 없음).
 */
export function SalesCalendarDetailTable({ title, count, label, minWidth = 360, children }: {
  title?: string;
  count?: number;
  label: string;
  minWidth?: number;
  children: ReactNode;
}) {
  return <Box sx={{ minWidth: 0 }}>
    {title ? <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>{title}</Typography>
      {count !== undefined ? <Chip size="small" variant="outlined" label={`${count}건`} /> : null}
    </Stack> : null}
    <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
      <Table size="small" aria-label={label} sx={{
        minWidth,
        '& .MuiTableCell-head': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 700, whiteSpace: 'nowrap' },
        '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
        '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': { borderBottom: 0 },
      }}>
        {children}
      </Table>
    </TableContainer>
  </Box>;
}

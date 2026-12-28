import type { ReactNode } from 'react';
import { Box } from '@mui/material';

/** 왼쪽 아이콘 + 내용 한 줄. 테두리 없이 상세 정보를 나열한다. */
export function ScheduleInfoRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 2, alignItems: 'start' }}>
      <Box aria-hidden sx={{ display: 'flex', justifyContent: 'center', color: 'text.secondary', pt: 0.25, '& svg': { fontSize: 20 } }}>{icon}</Box>
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
  );
}

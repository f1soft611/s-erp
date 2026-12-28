import { Box, Paper, Stack, Typography } from '@mui/material';
import type { WorkdayItem, WorkdayType } from '../types/workday.types';
import { specialDays, summarizeMonth } from '../utils/workdayRules';

type Props = {
  month: string;
  items: WorkdayItem[];
  typeNames: Record<WorkdayType, string>;
};

export function WorkdaySidePanel({ month, items, typeNames }: Props) {
  const summary = summarizeMonth(items, month);
  const rows = specialDays(items, month);
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>월 요약</Typography>
      <Typography variant="body2" sx={{ mt: 0.5, mb: 2 }}>
        영업일 {summary.workDays}일 / 휴무일 {summary.offDays}일
      </Typography>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>휴무·특근</Typography>
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">지정된 휴무·특근이 없습니다.</Typography>
      ) : (
        <Stack spacing={0.75}>
          {rows.map((row) => (
            <Box key={row.workdayDate} sx={{ display: 'flex', gap: 1, justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ flexShrink: 0 }}>{row.workdayDate.slice(5)}</Typography>
              <Typography variant="body2" sx={{ textAlign: 'right', overflowWrap: 'anywhere' }}>
                {row.dayName || typeNames[row.dayType]}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

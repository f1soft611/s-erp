import { Box, Divider, Paper, Stack, Typography } from '@mui/material';
import type { WorkdayItem, WorkdayType } from '../types/workday.types';
import { specialDays, summarizeMonth } from '../utils/workdayRules';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 목록에 보이는 종류 이름과 색. 범례의 색과 같아야 한다. */
const KINDS: Partial<Record<WorkdayType, { label: string; color: string }>> = {
  PUBLIC_HOLIDAY: { label: '공휴일', color: 'error.main' },
  SUBSTITUTE_HOLIDAY: { label: '대체휴일', color: 'error.main' },
  COMPANY_HOLIDAY: { label: '휴무', color: 'error.main' },
  SPECIAL_WORK: { label: '특근', color: 'primary.main' },
};

const LEGEND = [
  { label: '공휴일/대체휴일/지정 휴무', color: 'error.main' },
  { label: '정기 휴무', color: 'action.selected' },
  { label: '특근', color: 'primary.main' },
];

function dayTitle(row: WorkdayItem, kindLabel: string) {
  const date = new Date(`${row.workdayDate}T00:00:00`);
  return `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAYS[date.getDay()]}) ${row.dayName || kindLabel}`;
}

export function WorkdaySidePanel({ month, items }: { month: string; items: WorkdayItem[] }) {
  const summary = summarizeMonth(items, month);
  const rows = specialDays(items, month);
  const title = `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
  return (
    <Paper component="aside" aria-label={`${title} 요약`} variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 2 }}>
      <Typography sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: '1.05rem' }}>
        영업일 {summary.workDays}일 / 휴무일 {summary.offDays}일
      </Typography>
      <Divider sx={{ my: 2 }} />
      <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, mb: 1.5 }}>휴무/특근 목록</Typography>
      {rows.length === 0 ? (
        <Typography color="text.secondary">지정된 휴무·특근이 없습니다.</Typography>
      ) : (
        <Stack spacing={2} sx={{ pl: 2 }}>
          {rows.map((row) => {
            const kind = KINDS[row.dayType] ?? { label: '', color: 'text.primary' };
            return (
              <Box key={row.workdayDate}>
                <Typography sx={{ fontSize: '1.05rem', color: kind.color, fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {dayTitle(row, kind.label)}
                </Typography>
                <Typography color="text.secondary" sx={{ fontSize: '0.95rem', overflowWrap: 'anywhere' }}>
                  {row.memo ? `${kind.label} · ${row.memo}` : kind.label}
                </Typography>
              </Box>
            );
          })}
        </Stack>
      )}
      <Divider sx={{ my: 2 }} />
      <Stack component="ul" aria-label="범례" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {LEGEND.map((item) => (
          <Box component="li" key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="span" aria-hidden sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: item.color }} />
            <Typography sx={{ fontSize: '0.95rem' }}>{item.label}</Typography>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

import { Box, useTheme } from '@mui/material';

/** 배경 일정표의 막대 위치와 길이(화면 너비 대비 %). 실제 데이터가 아닌 장식이다. */
const PLAN_ROWS = [
  { left: 0, width: 38 },
  { left: 14, width: 30 },
  { left: 26, width: 44 },
  { left: 44, width: 26 },
  { left: 56, width: 40 },
  { left: 8, width: 24 },
  { left: 34, width: 34 },
  { left: 62, width: 30 },
];
/** 현재 시점선 위치(%). 이보다 뒤에 시작하는 막대는 예정 작업처럼 옅게 그린다. */
const NOW_LEFT = 40;

/** 로그인 화면 뒤에 까는 생산 계획표 무늬. */
export function PlanBackdrop() {
  const isDark = useTheme().palette.mode === 'dark';
  const colors = isDark
    ? { line: '#1e293b', active: '#2a3a5c', planned: '#1c2942' }
    : { line: '#dbe2ee', active: '#c3d0e6', planned: '#dde5f2' };

  return (
    <Box
      aria-hidden="true"
      data-testid="plan-backdrop"
      sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', pointerEvents: 'none' }}
    >
      {PLAN_ROWS.map(({ left, width }) => (
        <Box key={left} sx={{ position: 'relative', flex: '1 1 0', borderTop: `1px solid ${colors.line}` }}>
          <Box
            sx={{
              position: 'absolute',
              left: `${left}%`,
              top: '50%',
              width: `${width}%`,
              height: 34,
              mt: '-17px',
              borderRadius: '6px',
              bgcolor: left >= NOW_LEFT ? colors.planned : colors.active,
            }}
          />
        </Box>
      ))}
      <Box
        sx={{ position: 'absolute', top: 0, bottom: 0, left: { xs: '16%', md: `${NOW_LEFT}%` }, width: 6, bgcolor: '#db0060' }}
      />
    </Box>
  );
}

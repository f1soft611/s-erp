import { Box } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';

const layer = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;

/** `progress` 컬럼의 캡슐 막대. 막대는 0~100 안에서 그리고 100은 완료로 보여 준다. */
export function GridProgressBar({ value, label, color }: { value: number; label: string; color?: string }) {
  const filled = Math.min(100, Math.max(0, value));
  const done = value >= 100;
  const text = value === 100 ? '✓ 완료' : `${value}%`;
  return (
    <Box
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={filled}
      aria-valuetext={text}
      sx={(theme: Theme) => ({
        position: 'relative', flex: '1 1 auto', width: '100%', minWidth: 0, height: 20, borderRadius: '10px', overflow: 'hidden',
        bgcolor: color ? alpha(color, 0.28) : alpha(theme.palette.text.primary, 0.1), fontSize: 12, fontWeight: 700, lineHeight: '20px', fontVariantNumeric: 'tabular-nums',
      })}
    >
      <Box
        aria-hidden
        sx={{
          height: '100%', width: `${filled}%`,
          background: color ?? (done ? 'linear-gradient(90deg, #16a34a, #4ade80)' : 'linear-gradient(90deg, #1d4ed8, #38bdf8)'),
        }}
      />
      <Box aria-hidden sx={{ ...layer, color: 'text.primary' }}>{text}</Box>
      {/* 채워진 부분 위의 글자만 흰색으로 다시 그려, 경계에 걸쳐도 읽힌다. */}
      <Box aria-hidden sx={{ ...layer, color: 'common.white', clipPath: `inset(0 ${100 - filled}% 0 0)` }}>{text}</Box>
    </Box>
  );
}

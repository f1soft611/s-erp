import { Box } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** 글 상세·피드의 진행률. 간트 막대와 같은 모양이고 색은 글의 상태 색이다. */
export function ProgressBar({ value, label, color }: { value: number; label: string; color?: string }) {
  const filled = clamp(value);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0 }}>
      <Box
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={filled}
        sx={(theme: Theme) => ({ flex: 1, minWidth: 60, height: 20, borderRadius: '10px', overflow: 'hidden', bgcolor: alpha(color ?? theme.palette.primary.main, 0.28) })}
      >
        <Box aria-hidden sx={(theme: Theme) => ({ width: `${filled}%`, height: '100%', bgcolor: color ?? theme.palette.primary.main })} />
      </Box>
      <Box component="span" sx={{ flexShrink: 0, minWidth: 40, textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
        {value}%
      </Box>
    </Box>
  );
}

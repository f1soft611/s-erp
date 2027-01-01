import { InputAdornment, Slider, TextField } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { progressTone } from '../data/progressTone';

type Props = { label: string; required?: boolean; value: string; onChange: (value: string) => void };

/** 숫자 입력칸과 `%`를 이어 하나의 상자로 보이게 하는 반쪽 모양. */
const half = (theme: Theme) => ({
  boxSizing: 'border-box' as const,
  height: 28,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(theme.palette.text.primary, 0.03),
});

/** 진행률 입력. 다른 항목과 같은 한 칸 안에 얇은 슬라이더와 숫자 상자를 둔다. */
export function ProgressInput({ label, required, value, onChange }: Props) {
  const amount = Math.min(100, Math.max(0, Number(value) || 0));
  const tone = progressTone(amount >= 100);
  return (
    <TextField
      label={label}
      required={required}
      size="small"
      margin="none"
      fullWidth
      value={value}
      placeholder="0"
      onChange={(event) => onChange(event.target.value)}
      onFocus={(event) => { if (event.target instanceof HTMLInputElement && event.target.type === 'text') event.target.select(); }}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: { inputMode: 'decimal' },
        input: {
          startAdornment: (
            <Slider
              size="small"
              min={0}
              max={100}
              step={5}
              value={amount}
              aria-label={`${label} 막대`}
              onChange={(_, next) => onChange(String(next))}
              sx={{
                flex: 1, minWidth: 60, ml: 1, mr: 2, p: '12px 0 !important', height: 4, color: tone.main,
                '& .MuiSlider-rail': { opacity: 0.16, bgcolor: 'text.primary' },
                '& .MuiSlider-track': { border: 0 },
                '& .MuiSlider-thumb': {
                  width: 14, height: 14, boxShadow: `0 0 0 4px ${alpha(tone.main, 0.16)}`,
                  '&:hover, &.Mui-focusVisible, &.Mui-active': { boxShadow: `0 0 0 7px ${alpha(tone.main, 0.2)}` },
                },
              }}
            />
          ),
          endAdornment: (
            <InputAdornment
              position="end"
              sx={(theme) => ({ ...half(theme), m: 0, maxHeight: 'none', pr: 1, borderLeft: 0, borderRadius: '0 6px 6px 0', fontSize: 12 })}
            >
              %
            </InputAdornment>
          ),
        },
      }}
      sx={{
        // 날짜·글자 칸과 같은 높이를 쓴다.
        '& .MuiOutlinedInput-root': { pr: 0.75, height: 40 },
        '& .MuiInputBase-input': (theme: Theme) => ({
          ...half(theme), flex: '0 0 44px', width: 44, py: 0, pl: 0.5, pr: 0.25, borderRight: 0,
          borderRadius: '6px 0 0 6px', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums',
        }),
      }}
    />
  );
}

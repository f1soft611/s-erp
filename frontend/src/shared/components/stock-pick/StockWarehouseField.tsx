import { MenuItem, TextField } from '@mui/material';
import type { StockWarehouseFieldProps } from './stockPick.types';

/** 출고창고 선택. 헤더 기본값과 행별 변경에 같이 쓴다. */
export function StockWarehouseField({
  value,
  onChange,
  options,
  label = '출고창고',
  disabled,
  required,
  error,
  helperText,
}: StockWarehouseFieldProps) {
  return (
    <TextField
      select
      size="small"
      margin="none"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      required={required}
      error={error}
      helperText={helperText}
      slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
      sx={{ minWidth: 180 }}
    >
      <MenuItem value="">
        <em>선택</em>
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
      ))}
    </TextField>
  );
}

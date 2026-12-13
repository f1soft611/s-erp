import { Chip } from '@mui/material';
import type { StockStatus } from './stockPick.types';

/** 재고 반영 상태 칩. 반영 완료/재고 미처리만 보이고, 해당 없음(NA)·값 없음은 아무것도 그리지 않는다. */
export function StockStatusChip({ status, size = 'small' }: { status?: StockStatus | null; size?: 'small' | 'medium' }) {
  if (status === 'PENDING') return <Chip size={size} color="error" variant="outlined" label="⚠ 재고 미처리" />;
  if (status === 'APPLIED') return <Chip size={size} color="success" variant="outlined" label="반영 완료" />;
  return null;
}

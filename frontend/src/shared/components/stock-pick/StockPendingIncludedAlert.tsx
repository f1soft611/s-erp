import { Alert } from '@mui/material';

/** 거래명세서·매출마감처럼 납품을 가져다 쓰는 화면에서, 재고 미처리 납품 품목이 섞여 있을 때 보이는 경고. */
export function StockPendingIncludedAlert({ count, scope = 'statement' }: { count?: number; scope?: 'statement' | 'closing' }) {
  if (count !== undefined && count <= 0) return null;
  const suffix = count === undefined ? '' : ` (${count}건)`;
  return (
    <Alert severity="error" icon={false} sx={{ alignItems: 'center' }}>
      ⚠ 재고 미처리 포함{suffix} — {scope === 'closing'
        ? '재고가 반영되지 않은 납품 품목이 매출마감 대상에 있습니다.'
        : '연결된 납품 중 재고가 반영되지 않은 품목이 있습니다.'}
    </Alert>
  );
}

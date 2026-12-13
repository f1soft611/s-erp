import { Alert, Button } from '@mui/material';
import type { StockPendingBannerProps } from './stockPick.types';

/** 재고 미처리 품목이 있을 때 상세·수정 화면 상단에 두는 경고. */
export function StockPendingBanner({ count, onProcess }: StockPendingBannerProps) {
  if (count <= 0) return null;
  return (
    <Alert
      severity="error"
      icon={false}
      action={onProcess ? <Button color="inherit" size="small" onClick={onProcess}>재고 처리하기</Button> : undefined}
    >
      ⚠ 재고 미처리 품목 {count}건 — 재고가 반영되지 않았습니다. 수정에서 창고·LOT를 배정해 재고 처리를 하세요.
    </Alert>
  );
}

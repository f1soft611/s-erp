import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { formatStockQty, useStockDecimalRule } from '../../../../../../shared/components/stock-pick';
import type { ExactDeliveryDetail } from '../../create/types/salesDelivery.types';

const LOT_PREVIEW_LIMIT = 4;

/** 출하 품목 행 아래 들여쓴 줄: 출고창고와 LOT 배정(LOT번호·Location·소비기한·수량). 반영 완료 행만 쓴다. */
export function DeliveryStockLines({ detail }: { detail: ExactDeliveryDetail }) {
  const rule = useStockDecimalRule();
  const [expanded, setExpanded] = useState(false);
  const lots = detail.lots ?? [];
  const hidden = lots.length - LOT_PREVIEW_LIMIT;
  const shown = expanded || hidden <= 0 ? lots : lots.slice(0, LOT_PREVIEW_LIMIT);
  // 미처리에서 재고 처리로 전환된 행은 재고 처리일(수불 일자)을 함께 보여 준다(설계 5.4).
  const processedDt = detail.stockStatus === 'APPLIED' && detail.stockProcessedAt
    ? detail.stockProcessedAt.slice(0, 10) : null;
  if (!detail.warehouseName && lots.length === 0) return null;
  return <Box data-testid="delivery-stock-lines" sx={{ pl: 4, py: 0.5 }}>
    {detail.warehouseName ? <Typography variant="caption" component="div" color="text.secondary" sx={{ fontWeight: 600 }}>
      📦 {detail.warehouseName}</Typography> : null}
    {processedDt ? <Typography variant="caption" component="div" color="text.secondary" sx={{ pl: 2 }}>
      재고 처리 {processedDt}</Typography> : null}
    {shown.map((lot) => <Typography key={lot.salesDeliveryLotId} variant="caption" component="div" color="text.secondary"
      sx={{ pl: 2, overflowWrap: 'anywhere' }}>
      {[lot.lotNo || '-', lot.locationCode || '-', lot.expireDt ? `소비기한 ${lot.expireDt}` : '소비기한 -', formatStockQty(String(lot.deliveryQty), rule)].join(' · ')}
    </Typography>)}
    {hidden > 0 ? <Button size="small" sx={{ ml: 1, minWidth: 0, py: 0, fontSize: 12 }} aria-expanded={expanded}
      onClick={() => setExpanded((value) => !value)}>{expanded ? '접기 ▴' : `외 ${hidden}개 ▸`}</Button> : null}
  </Box>;
}

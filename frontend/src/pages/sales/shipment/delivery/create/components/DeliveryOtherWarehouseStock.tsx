import { Box, Button, Typography } from '@mui/material';
import { formatStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import type { GridDecimalRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import type { OtherWarehouseStock } from '../hooks/useOtherWarehouseStock';

type Props = {
  items: OtherWarehouseStock[];
  loading: boolean;
  error: string;
  /** 조회가 끝났는지(가용 재고가 있는 다른 창고가 없을 때 안내 문구를 보이기 위함). */
  checked?: boolean;
  /** 읽기 전용·잠금이면 보여 주기만 하고 창고를 바꾸지 않는다. */
  readOnly: boolean;
  decimalRule?: GridDecimalRule;
  onSelect: (warehouseId: string) => void;
};

/** 재고 부족 행의 다른 창고 가용재고 안내(승인 목업 ②). 누르면 그 행의 출고창고를 바꾼다. */
export function DeliveryOtherWarehouseStock({ items, loading, error, checked = false, readOnly, decimalRule, onSelect }: Props) {
  if (!loading && !error && items.length === 0 && !checked) return null;
  if (!loading && !error && items.length === 0) {
    return <Typography role="group" aria-label="다른 창고 재고" variant="body2" color="text.secondary">다른 창고에도 가용 재고가 없습니다.</Typography>;
  }
  return (
    <Box role="group" aria-label="다른 창고 재고" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
      <Typography variant="body2" color="text.secondary">다른 창고 재고:</Typography>
      {loading ? <Typography variant="body2" color="text.secondary">확인하는 중입니다.</Typography> : null}
      {error ? <Typography variant="body2" color="error">{error}</Typography> : null}
      {items.map((item, index) => {
        const text = `${item.label} ${formatStockQty(item.availableQty, decimalRule)}`;
        return (
          <Box component="span" key={item.warehouseId} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            {index > 0 ? <Typography component="span" variant="body2" color="text.secondary">·</Typography> : null}
            {readOnly
              ? <Typography component="span" variant="body2">{text}</Typography>
              : (
                <Button size="small" variant="text" sx={{ minWidth: 0, px: 0.5 }}
                  aria-label={`출고창고를 ${item.label}(으)로 변경, 가용 ${formatStockQty(item.availableQty, decimalRule)}`}
                  onClick={() => onSelect(item.warehouseId)}>
                  {text}
                </Button>
              )}
          </Box>
        );
      })}
    </Box>
  );
}

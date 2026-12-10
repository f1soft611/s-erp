import { Box } from '@mui/material';
import { formatStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import type { GridDecimalRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import { stockQtyOf, unallocatedQty } from '../data/deliveryStock';
import type { DeliveryRow } from '../types/salesDelivery.types';

type Props = { rows: DeliveryRow[]; decimalRule?: GridDecimalRule };

/**
 * 저장 전 재고 부족 경고창 본문. 확인창 본문이 문단(p) 안에 그려지므로 블록 span으로만 구성한다.
 * 문구는 승인된 목업(재고 부족 경고창)을 따른다.
 */
export function DeliveryStockShortageMessage({ rows, decimalRule }: Props) {
  return (
    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box component="span" sx={{ display: 'flex', flexDirection: 'column' }} aria-label="재고 부족 품목">
        {rows.map((row) => {
          const label = `${row.materialCode ?? ''} ${row.materialName ?? ''}`.trim() || '품목 미선택';
          const need = formatStockQty(stockQtyOf(row.deliveryQty), decimalRule);
          const detail = !row.warehouseId
            ? '출고창고 미선택'
            : `필요 ${need} / 가용 ${formatStockQty(row.availableQty, decimalRule)} (부족 ${formatStockQty(unallocatedQty(row), decimalRule)})`;
          return <Box component="span" key={row.rowId} sx={{ display: 'block' }}>{label} — {detail}</Box>;
        })}
      </Box>
      <Box component="span" sx={{ display: 'block' }}>
        이 품목은 <b>납품·거래명세서에는 반영되지만 재고에서는 차감되지 않습니다.</b>
        {' '}저장 후에도 &quot;재고 미처리&quot;로 계속 표시되며, 재고가 확보되면 수정에서 재고 처리를 해야 합니다.
      </Box>
    </Box>
  );
}

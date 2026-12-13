import { Chip } from '@mui/material';
import { formatStockQty, isPositiveStockQty } from './stockDecimal';
import type { StockLotChipProps } from './stockPick.types';

/** 그리드 행의 LOT 배정 칩. 누르면 배정(읽기 전용이면 보기) 패널을 연다. */
export function StockLotChip({ allocations, shortageQty = '0', status, readOnly = false, manual = false, decimalRule, onClick }: StockLotChipProps) {
  const count = allocations.length;
  const shortage = isPositiveStockQty(shortageQty);
  const pending = status === 'PENDING';
  const mark = readOnly ? '🔍' : '✎';
  const shortageText = formatStockQty(shortageQty, decimalRule);

  let label: string;
  let plain: string;
  let bad = false;
  if (pending && !readOnly) {
    label = `⚠ 미처리 → LOT 배정하고 재고 처리 ${mark}`;
    plain = '재고 미처리. LOT를 배정하고 재고 처리';
    bad = true;
  } else if (pending) {
    label = `⚠ 재고 미처리 ${mark}`;
    plain = '재고 미처리 품목의 LOT 내역 보기';
    bad = true;
  } else if (shortage) {
    // 일부만 배정할 수 있으면(창에는 일부 배정이 보인다) 배정 불가가 아니라 일부 배정으로 표시한다.
    label = count > 0 ? `일부 배정 · 부족 ${shortageText} ${mark}` : `배정 불가 · 부족 ${shortageText} ${mark}`;
    plain = `재고 부족 ${shortageText}. LOT 배정 열기`;
    bad = true;
  } else if (count === 0) {
    label = `LOT 배정 ${mark}`;
    plain = 'LOT 배정 열기';
  } else {
    // FEFO는 자동 배정 행만 표시한다. 직접 지정한 행은 FEFO 순서가 아니므로 붙이지 않는다.
    label = readOnly || manual ? `LOT ${count}개 ${mark}` : `LOT ${count}개 · FEFO ${mark}`;
    plain = readOnly ? `LOT ${count}개 내역 보기` : `LOT ${count}개 배정 변경`;
  }

  return (
    <Chip
      size="small"
      variant="outlined"
      color={bad ? 'error' : count > 0 ? 'success' : 'default'}
      label={label}
      aria-label={plain}
      onClick={onClick}
    />
  );
}

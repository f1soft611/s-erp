import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { CommonDialog } from '../CommonDialog';
import type { GridDecimalRule } from '../../services/gridDecimalPolicy.service';
import {
  addStockQty,
  clampStockQty,
  compareStockQty,
  DEFAULT_STOCK_DECIMAL_RULE,
  formatStockQty,
  isPositiveStockQty,
  parseStockDecimal,
  subtractStockQty,
  sumStockQty,
} from './stockDecimal';
import { allocateFefo, floorStockQty, isRoundingShortfall, roundingShortfallMessage } from './stockAllocate';
import type { StockAllocation, StockLotAssignDialogProps, StockLotOption } from './stockPick.types';

const lotKey = (lot: { lotId: number; locationCode: string }) => `${lot.lotId}|${lot.locationCode}`;
const date = (value: string | null) => (value ? value.slice(0, 10) : '-');
/** 입력칸 값: 정책 형식으로 정리하되 반올림하지 않는다(정확한 값 유지). */
const inputText = (value: string, rule: GridDecimalRule) => formatStockQty(value, rule, { exact: true });

/**
 * 필요 수량을 LOT 순서(FEFO)대로 채운다(공통 allocateFefo). LOT별 배정은 입력 자릿수(places)로 내림하고 남은 수량은 다음 LOT로 넘긴다.
 * 후보 합계가 모자라면 있는 만큼만 배정한다.
 */
function fefoFill(lots: StockLotOption[], required: string, rule: GridDecimalRule, places: number): Record<string, string> {
  const taken = new Map(allocateFefo(lots, required, { places }).allocations.map((item) => [lotKey(item), item.qty]));
  const result: Record<string, string> = {};
  lots.forEach((lot) => { result[lotKey(lot)] = inputText(taken.get(lotKey(lot)) ?? '0', rule); });
  return result;
}

function fromValue(value: StockAllocation[], rule: GridDecimalRule): Record<string, string> {
  const result: Record<string, string> = {};
  // 입력칸 표시값이므로 정책 형식으로 정리해 둔다(같은 십진 값이라 비교·적용 결과는 같다).
  value.forEach((item) => { result[lotKey(item)] = parseStockDecimal(item.qty) ? inputText(item.qty, rule) : item.qty; });
  return result;
}

/** 해석할 수 없는 가용 수량은 0으로 본다(배정 불가). */
function availableOf(lot: StockLotOption): string {
  return parseStockDecimal(lot.availableQty) ? lot.availableQty : '0';
}

/** 입력할 수 있는 LOT 상한: 가용을 입력 자릿수로 내린 값(floor_p). */
function assignableOf(lot: StockLotOption, places: number): string {
  return floorStockQty(availableOf(lot), places);
}

/** 배정 값 중 LOT 가용(floor_p)을 넘는 수량은 그 값으로 줄인다(불러온 배정 이후 재고가 줄었을 수 있다). */
function clampToLots(value: Record<string, string>, lots: StockLotOption[], rule: GridDecimalRule, places: number): Record<string, string> {
  const result = { ...value };
  lots.forEach((lot) => {
    const key = lotKey(lot);
    const available = assignableOf(lot, places);
    if (result[key] !== undefined && (compareStockQty(result[key], available) ?? 0) > 0) result[key] = inputText(available, rule);
  });
  return result;
}

/** 합계/필요 비율(%, 0~100 정수). 화면 막대용이며 비교 판정에는 쓰지 않는다. */
function percent(sum: string, required: string): number {
  const a = parseStockDecimal(sum);
  const b = parseStockDecimal(required);
  if (!a || !b || b.digits === 0n) return 0;
  const scale = Math.max(a.scale, b.scale);
  const x = a.digits * 10n ** BigInt(scale - a.scale);
  const y = b.digits * 10n ** BigInt(scale - b.scale);
  const ratio = (x * 100n) / y;
  return Number(ratio > 100n ? 100n : ratio);
}

/**
 * LOT 배정 패널. LOT별 수량을 직접 고치고, 합계가 필요 수량과 같을 때만 [적용]할 수 있다.
 * 가용을 넘는 입력은 가용으로 제한한다. `readOnly`이면 배정된 LOT 내역만 보여 준다(저장된 배정에는 입고일이 없어 입고일 열은 숨긴다).
 */
export function StockLotAssignDialog({
  open,
  onClose,
  materialLabel,
  warehouseName,
  requiredQty,
  lots,
  value,
  readOnly = false,
  loading = false,
  error = '',
  decimalRule = DEFAULT_STOCK_DECIMAL_RULE,
  notice,
  inputPlaces,
  resetKey,
  onApply,
}: StockLotAssignDialogProps) {
  const [wasOpen, setWasOpen] = useState(false);
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  // 열 때마다(또는 열린 채 resetKey가 바뀌면) 현재 배정으로 되돌린다(렌더 중 상태 정리 패턴).
  if (open !== wasOpen || (open && resetKey !== lastResetKey)) {
    setWasOpen(open);
    setLastResetKey(resetKey);
    if (open) setQtys(fromValue(value, decimalRule));
  }
  const places = Math.min(decimalRule.places, inputPlaces ?? decimalRule.places);

  const rows = useMemo(() => {
    if (!readOnly) return lots;
    const byKey = new Map(lots.map((lot) => [lotKey(lot), lot]));
    return value
      .filter((item) => isPositiveStockQty(item.qty))
      .map((item) => byKey.get(lotKey(item)) ?? {
        lotId: item.lotId, lotNo: `LOT ${item.lotId}`, locationCode: item.locationCode,
        availableQty: item.qty, expireDt: null, manufactureDt: null, receiptDt: null,
      });
  }, [lots, readOnly, value]);

  const shown = readOnly ? fromValue(value, decimalRule) : clampToLots(qtys, lots, decimalRule, places);
  const display = (qty: string) => formatStockQty(qty, decimalRule);
  const sum = sumStockQty(rows.map((lot) => shown[lotKey(lot)] ?? '0'));
  const order = compareStockQty(sum, requiredQty) ?? -1;
  const matched = order === 0;

  const change = (lot: StockLotOption, input: string) => {
    // 입력 자릿수는 재고관리 정책 자릿수와 업무 수량 자릿수(inputPlaces) 중 짧은 쪽. 친 값은 그대로 두고 가용으로 줄였을 때만 정리한다.
    const next = clampStockQty(input, assignableOf(lot, places), places);
    if (next === undefined) return;
    setQtys((current) => ({ ...current, [lotKey(lot)]: next !== input ? inputText(next, decimalRule) : next }));
  };

  /** 입력 중에는 친 그대로 두고, 포커스를 잃으면 표시 형식으로 정리한다("5." → "5", "1.50" → "1.5", "." → 빈칸). */
  const tidy = (lot: StockLotOption) => {
    setQtys((current) => {
      const raw = current[lotKey(lot)];
      if (raw === undefined || raw === '') return current;
      const next = parseStockDecimal(raw) ? inputText(raw, decimalRule) : '';
      return next === raw ? current : { ...current, [lotKey(lot)]: next };
    });
  };

  const apply = () => {
    const allocations: StockAllocation[] = [];
    lots.forEach((lot) => {
      const qty = addStockQty(shown[lotKey(lot)] || '0', '0');
      if (isPositiveStockQty(qty)) allocations.push({ locationCode: lot.locationCode, lotId: lot.lotId, qty });
    });
    onApply(allocations);
  };

  // 가용 원값 합계는 충분한데 입력 자릿수로 나누면 남는 잔량이 있으면 그 이유를 덧붙인다(사양 20261210_001 3.3).
  const fefoShortage = !readOnly && order < 0 ? allocateFefo(lots, requiredQty, { places }).shortageQty : '0';
  const roundingNote = isRoundingShortfall(lots, requiredQty, fefoShortage)
    ? ` ${roundingShortfallMessage(places, display(fefoShortage))}` : '';
  const message = matched
    ? '✔ 배정 합계가 일치합니다.'
    : order < 0
      ? `부족 ${display(subtractStockQty(requiredQty, sum))} — 더 배정하세요.${roundingNote}`
      : `초과 ${display(subtractStockQty(sum, requiredQty))} — 줄여 주세요.`;
  const required = display(requiredQty);

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={`LOT 배정 — ${materialLabel}`}
      closeButtonLabel="LOT 배정 창 닫기"
      size="md"
      fullScreenOnMobile
      actions={(
        <>
          {/* 앱 관례: 주 버튼(적용) 다음에 닫기가 맨 오른쪽. */}
          {readOnly ? null : <Button variant="contained" disabled={!matched} onClick={apply}>적용</Button>}
          <Button onClick={onClose}>닫기</Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">
          출고창고: {warehouseName || '-'} · 출하수량 <b>{required}</b> · 배정 합계 <b>{display(sum)}</b> / {required}
        </Typography>
        <LinearProgress
          variant="determinate"
          value={percent(sum, requiredQty)}
          color={matched ? 'success' : 'primary'}
          aria-label="LOT 배정 합계 진행률"
        />
        {notice}
        {error ? <Alert severity="error">{error}</Alert> : null}
        {readOnly ? null : (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => setQtys(fefoFill(lots, requiredQty, decimalRule, places))}
              aria-label="FEFO 자동 배정으로 되돌리기"
            >
              ↺ FEFO 자동 배정으로 되돌리기
            </Button>
            <Typography variant="caption" color="text.secondary">고객 지정 LOT는 아래 수량을 직접 고치세요.</Typography>
          </Box>
        )}
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="LOT 배정 목록">
            <TableHead>
              <TableRow>
                <TableCell>LOT번호</TableCell>
                <TableCell align="center">Location</TableCell>
                <TableCell align="center">소비기한</TableCell>
                {readOnly ? null : <TableCell align="center">입고일</TableCell>}
                <TableCell align="right">{readOnly ? '출고수량' : '가용'}</TableCell>
                {readOnly ? null : <TableCell align="right">배정수량</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((lot) => {
                const qty = shown[lotKey(lot)] ?? '';
                const selected = isPositiveStockQty(qty || '0');
                return (
                  <TableRow key={lotKey(lot)} selected={selected && !readOnly}>
                    <TableCell>{lot.lotNo}</TableCell>
                    <TableCell align="center">{lot.locationCode || '-'}</TableCell>
                    <TableCell align="center">{date(lot.expireDt)}</TableCell>
                    {readOnly ? null : <TableCell align="center">{date(lot.receiptDt)}</TableCell>}
                    <TableCell align="right">{display(readOnly ? qty : availableOf(lot))}</TableCell>
                    {readOnly ? null : (
                      <TableCell align="right" sx={{ width: 130 }}>
                        <TextField
                          size="small"
                          margin="none"
                          value={qty}
                          placeholder="0"
                          onChange={(event) => change(lot, event.target.value)}
                          onBlur={() => tidy(lot)}
                          slotProps={{
                            htmlInput: {
                              'aria-label': `${lot.lotNo} 배정수량`,
                              inputMode: 'decimal',
                              style: { textAlign: 'right' },
                            },
                          }}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={readOnly ? 4 : 6} align="center">
                    {loading ? 'LOT 목록을 불러오는 중입니다.' : '배정할 수 있는 재고 LOT가 없습니다.'}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </Box>
        {readOnly ? null : (
          <Typography variant="body2" role="status" color={matched ? 'success.main' : 'error.main'}>
            {message} 가용을 넘는 수량은 입력되지 않습니다.
          </Typography>
        )}
      </Box>
    </CommonDialog>
  );
}

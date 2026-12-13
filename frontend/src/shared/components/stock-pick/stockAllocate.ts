// FEFO LOT 분배 공통 순수 함수. 수량은 정확 소수 문자열로만 다룬다(BigInt 도우미 사용, 부동소수 금지).
// 규칙은 서버 lot-suggestions(qtyScale)와 같다: LOT 순서대로 take = min(floor_p(가용 − 예약), 남은 수량), take ≤ 0이면 건너뛴다.
import {
  addStockQty,
  compareStockQty,
  isPositiveStockQty,
  parseStockDecimal,
  subtractStockQty,
  sumStockQty,
} from './stockDecimal';
import type { StockAllocation, StockLotOption } from './stockPick.types';

/** LOT·Location 행 식별 키. 예약(reserved) 맵의 키로 쓴다. */
export const stockLotKey = (lot: { lotId: number; locationCode: string }) => `${lot.lotId}|${lot.locationCode}`;

/** LOT 행 키 → 다른 행이 이미 예약한 수량. */
export type StockReservation = Record<string, string>;

export type AllocateFefoOptions = {
  /** 배정 소수 자릿수. 없으면 내림하지 않는다(정확한 가용 그대로). */
  places?: number;
  /** 다른 행이 같은 LOT에서 먼저 가져간 수량. 가용에서 뺀다. */
  reserved?: StockReservation;
};

export type AllocateFefoResult = { allocations: StockAllocation[]; shortageQty: string };

/**
 * 수량을 places 자리로 내림(DOWN)한 정확 소수 문자열(끝 0 제거). places가 없으면 표기만 정리한다.
 * 해석할 수 없거나 0 이하이면 '0'.
 */
export function floorStockQty(value: string, places?: number): string {
  const parsed = parseStockDecimal(value);
  if (!parsed || parsed.digits === 0n) return '0';
  if (places === undefined || parsed.scale <= places) return addStockQty(value, '0');
  const units = parsed.digits / 10n ** BigInt(parsed.scale - places);
  if (units === 0n) return '0';
  const text = units.toString().padStart(places + 1, '0');
  return addStockQty(places ? `${text.slice(0, -places)}.${text.slice(-places)}` : text, '0');
}

/** LOT 원 가용에서 예약을 뺀 값(해석할 수 없으면 0, 0 미만은 0). */
export function remainingLotQty(lot: StockLotOption, reserved?: StockReservation): string {
  const available = parseStockDecimal(lot.availableQty) ? lot.availableQty : '0';
  const rest = subtractStockQty(available, reserved?.[stockLotKey(lot)] ?? '0');
  return isPositiveStockQty(rest) ? rest : '0';
}

/**
 * 필요 수량을 LOT 순서(서버가 FEFO로 정렬)대로 채운다. 각 LOT 배정은 places 자리로 내림하고 남은 수량은 다음 LOT로 넘긴다.
 * 끝까지 남은 수량은 shortageQty. 수량이 0 이하·해석 불가이면 빈 배정.
 */
export function allocateFefo(lots: StockLotOption[], requiredQty: string, options: AllocateFefoOptions = {}): AllocateFefoResult {
  if (!isPositiveStockQty(requiredQty)) return { allocations: [], shortageQty: '0' };
  let remaining = addStockQty(requiredQty, '0');
  const allocations: StockAllocation[] = [];
  for (const lot of lots) {
    if (!isPositiveStockQty(remaining)) break;
    const room = floorStockQty(remainingLotQty(lot, options.reserved), options.places);
    if (!isPositiveStockQty(room)) continue;
    const take = (compareStockQty(room, remaining) ?? 0) < 0 ? room : remaining;
    allocations.push({ locationCode: lot.locationCode, lotId: lot.lotId, qty: take });
    remaining = subtractStockQty(remaining, take);
  }
  return { allocations, shortageQty: isPositiveStockQty(remaining) ? remaining : '0' };
}

/**
 * 부족이 재고 자체가 아니라 소수 자리 내림 때문인가: 예약을 뺀 가용 원값 합계는 필요 수량 이상인데 부족이 남았다.
 * 이때 화면은 "소수 {p}자리 단위로 나눌 수 없는 잔량이 있어 {부족} 부족합니다."를 덧붙인다.
 */
export function isRoundingShortfall(
  lots: StockLotOption[], requiredQty: string, shortageQty: string, reserved?: StockReservation,
): boolean {
  if (!isPositiveStockQty(shortageQty) || !isPositiveStockQty(requiredQty)) return false;
  const total = sumStockQty(lots.map((lot) => remainingLotQty(lot, reserved)));
  return (compareStockQty(total, requiredQty) ?? -1) >= 0;
}

/** 소수 자리 내림 때문에 생긴 부족 안내 문구. */
export function roundingShortfallMessage(places: number, shortage: string): string {
  return `소수 ${places}자리 단위로 나눌 수 없는 잔량이 있어 ${shortage} 부족합니다.`;
}

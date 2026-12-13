import type { StockAllocation, StockLotOption } from '../../../../../../shared/components/stock-pick';
import {
  allocateFefo, floorStockQty, remainingLotQty, stockLotKey, type StockReservation,
} from '../../../../../../shared/components/stock-pick/stockAllocate';
import {
  addStockQty,
  compareStockQty,
  isPositiveStockQty,
  parseStockDecimal,
  plainStockQtyText,
  subtractStockQty,
  sumStockQty,
} from '../../../../../../shared/components/stock-pick/stockDecimal';
import type {
  DeliveryItem, DeliveryLotPayload, DeliveryPayload, DeliveryRow, ExactDeliveryDetail,
} from '../types/salesDelivery.types';

/** 납품 재고 연동의 수불 원천 구분(가용재고 조회에서 이 납품의 출고분을 되돌려 계산할 때 쓴다). */
export const SALES_DELIVERY_STOCK_SOURCE = 'SALES_DELIVERY';

/** 재고 연동 전 납품: 상세가 모두 NA(값 없음 포함). 재고 UI·경고를 보이지 않고 창고·LOT도 보내지 않는다. */
export function isLegacyStockDelivery(item: Pick<DeliveryItem, 'details'> | null | undefined): boolean {
  if (!item || item.details.length === 0) return false;
  return item.details.every((detail) => !detail.stockStatus || detail.stockStatus === 'NA');
}

/** 그리드 수량 값을 재고 계산용 정확 소수 문자열로 바꾼다(숫자 입력도 문자열로만 다룬다). */
export function stockQtyOf(value: number | string | null | undefined): string {
  return plainStockQtyText(value);
}

/** 수량 문자열의 표기를 정리한다(끝의 0 제거). 해석할 수 없으면 원문. */
export function normalizeStockQty(value: string): string {
  return parseStockDecimal(value) ? addStockQty(value, '0') : value;
}

export function allocationTotal(allocations: StockAllocation[]): string {
  return sumStockQty(allocations.map((item) => item.qty));
}

/** 배정 합계가 출하수량과 같은가(수량이 0보다 클 때만). */
export function isFullyAllocated(row: Pick<DeliveryRow, 'allocations' | 'deliveryQty'>): boolean {
  const qty = stockQtyOf(row.deliveryQty);
  return isPositiveStockQty(qty) && compareStockQty(allocationTotal(row.allocations), qty) === 0;
}

/** 출하수량 중 배정하지 못한 수량(음수면 '0'). */
export function unallocatedQty(row: Pick<DeliveryRow, 'allocations' | 'deliveryQty'>): string {
  const qty = stockQtyOf(row.deliveryQty);
  if (!isPositiveStockQty(qty)) return '0';
  const rest = subtractStockQty(qty, allocationTotal(row.allocations));
  return isPositiveStockQty(rest) ? rest : '0';
}

/** 저장된 상세를 그리드 행의 재고 필드로 바꾼다. 저장된 배정은 직접 지정으로 보고 수량 변경 때 유지한다. */
export function rowStockFromDetail(detail: ExactDeliveryDetail): Required<Pick<DeliveryRow,
  'warehouseId' | 'warehouseName' | 'warehouseManual' | 'allocations' | 'stockStatus' | 'shortageQty' | 'manualLot' | 'availableQty' | 'savedLots'>> {
  const lots = detail.lots ?? [];
  return {
    warehouseId: detail.warehouseId != null ? String(detail.warehouseId) : '',
    warehouseName: detail.warehouseName ?? null,
    warehouseManual: detail.warehouseId != null,
    allocations: lots.map((lot) => ({ locationCode: lot.locationCode ?? '', lotId: lot.lotId, qty: String(lot.deliveryQty) })),
    stockStatus: detail.stockStatus ?? 'NA',
    shortageQty: '0',
    manualLot: lots.length > 0,
    availableQty: null,
    savedLots: lots.map((lot) => ({
      lotId: lot.lotId, lotNo: lot.lotNo ?? `LOT ${lot.lotId}`, locationCode: lot.locationCode ?? '',
      availableQty: String(lot.deliveryQty), expireDt: lot.expireDt, manufactureDt: null, receiptDt: null,
    })),
  };
}

/** 배정을 qty까지만 남긴다. 줄일 때는 마지막 LOT부터 줄이고, 0이 된 LOT는 뺀다. */
export function trimAllocations(allocations: StockAllocation[], qty: string): StockAllocation[] {
  let remaining = qty;
  const result: StockAllocation[] = [];
  for (const item of allocations) {
    if (!isPositiveStockQty(remaining)) break;
    const take = (compareStockQty(item.qty, remaining) ?? 0) > 0 ? remaining : item.qty;
    if (isPositiveStockQty(take)) result.push({ ...item, qty: normalizeStockQty(take) });
    remaining = subtractStockQty(remaining, take);
  }
  return result;
}

const lotKey = stockLotKey;

/** 배정 소수 자릿수(places)와 다른 행 예약(reserved). 사양 20261210_001 3.2·4.2. */
export type DeliveryAllocateOptions = { places?: number; reserved?: StockReservation };

/**
 * 기존 배정에 extra만큼 FEFO 순서(lots 순서)로 더한다. 이미 배정한 LOT는 남은 가용(다른 행 예약 제외)만 쓰고,
 * 더하는 수량은 places 자리로 내린다. 다 채우지 못하면 shortageQty에 남은 수량을 돌려준다.
 */
export function extendAllocations(allocations: StockAllocation[], extra: string, lots: StockLotOption[],
  options: DeliveryAllocateOptions = {}): { allocations: StockAllocation[]; shortageQty: string } {
  const result = allocations.map((item) => ({ ...item }));
  let remaining = extra;
  for (const lot of lots) {
    if (!isPositiveStockQty(remaining)) break;
    const existing = result.find((item) => lotKey(item) === lotKey(lot));
    const room = floorStockQty(subtractStockQty(remainingLotQty(lot, options.reserved), existing?.qty ?? '0'), options.places);
    if (!isPositiveStockQty(room)) continue;
    const take = (compareStockQty(room, remaining) ?? 0) < 0 ? room : remaining;
    if (existing) existing.qty = normalizeStockQty(addStockQty(existing.qty, take));
    else result.push({ locationCode: lot.locationCode, lotId: lot.lotId, qty: normalizeStockQty(take) });
    remaining = subtractStockQty(remaining, take);
  }
  return { allocations: result, shortageQty: isPositiveStockQty(remaining) ? normalizeStockQty(remaining) : '0' };
}

/**
 * 직접 지정한 배정을 유지하고 새 수량과의 차이만 조정한다.
 * 감소: 마지막 LOT부터 줄인다. 증가: 차이만 FEFO로 더한다(가용이 모자라면 부족 수량).
 */
export function adjustManualAllocations(allocations: StockAllocation[], qty: string, lots: StockLotOption[],
  options: DeliveryAllocateOptions = {}): { allocations: StockAllocation[]; shortageQty: string } {
  const order = compareStockQty(allocationTotal(allocations), qty) ?? 0;
  if (order === 0) return { allocations, shortageQty: '0' };
  if (order > 0) return { allocations: trimAllocations(allocations, qty), shortageQty: '0' };
  return extendAllocations(allocations, subtractStockQty(qty, allocationTotal(allocations)), lots, options);
}

/** 그룹 재계획 입력 한 행(그리드 순서). manual은 직접 지정(또는 불러온 저장 배정)이 있는 행. */
export type DeliveryPlanRow = { rowId: string; qty: string; manual: boolean; allocations: StockAllocation[] };

/** 그룹 재계획 결과 한 행. lots·availableQty는 다른 행 예약을 뺀 값, reservedQty는 다른 행 예약 합계. */
export type DeliveryPlannedStock = {
  allocations: StockAllocation[];
  shortageQty: string;
  manualLot: boolean;
  availableQty: string;
  lots: StockLotOption[];
  reservedQty: string;
};

function addReservation(target: StockReservation, allocations: StockAllocation[]) {
  allocations.forEach((item) => {
    const key = lotKey(item);
    target[key] = addStockQty(target[key] ?? '0', item.qty);
  });
}

function reservationExcept(all: Map<string, StockAllocation[]>, rowId: string): StockReservation {
  const result: StockReservation = {};
  all.forEach((allocations, id) => { if (id !== rowId) addReservation(result, allocations); });
  return result;
}

/**
 * 같은 품목·창고 행(그룹)의 화면 배정을 그리드 순서로 다시 계산한다(사양 20261210_001 4.2). 서버는 저장 시 최종 판정한다.
 * 1) 직접 지정 행은 배정을 유지하고, 수량을 다 채운 행만 먼저 예약한다(부족 행은 예약하지 않음, 수량 감소: 마지막 LOT부터 줄임, 증가: 다른 행 예약을 뺀 가용에서 차이만 FEFO).
 * 2) 자동 행은 그리드 순서대로 allocateFefo(places, 앞선 예약). 완전히 배정된 자동 행만 예약에 더한다(부족 행은 저장 시 LOT 없이 나간다).
 * 3) 행별 LOT 가용·가용재고는 원 가용 − 다른 행 예약(0 미만은 0)이다.
 */
export function planGroup(rows: DeliveryPlanRow[], lots: StockLotOption[], places?: number): Record<string, DeliveryPlannedStock> {
  const reservedBy = new Map<string, StockAllocation[]>();
  const planned = new Map<string, { allocations: StockAllocation[]; shortageQty: string; manualLot: boolean }>();
  const manualRows = rows.filter((row) => row.manual && row.allocations.length > 0);
  manualRows.forEach((row) => {
    const qty = isPositiveStockQty(row.qty) ? row.qty : '0';
    const allocations = (compareStockQty(allocationTotal(row.allocations), qty) ?? 0) > 0
      ? trimAllocations(row.allocations, qty) : row.allocations;
    // 저장 때 LOT 없이 나가는 부족 행은 예약하지 않으므로, 수량을 다 채운 직접 지정 행만 먼저 예약한다(부족 행은 아래에서 늘린 뒤 판단).
    if (!isPositiveStockQty(qty) || (compareStockQty(allocationTotal(allocations), qty) ?? 0) >= 0) reservedBy.set(row.rowId, allocations);
    planned.set(row.rowId, { allocations, shortageQty: '0', manualLot: allocations.length > 0 });
  });
  manualRows.forEach((row) => {
    const current = planned.get(row.rowId);
    if (!current || !isPositiveStockQty(row.qty)
      || (compareStockQty(allocationTotal(current.allocations), row.qty) ?? 0) >= 0) return;
    const extended = adjustManualAllocations(current.allocations, row.qty, lots,
      { places, reserved: reservationExcept(reservedBy, row.rowId) });
    if (!isPositiveStockQty(extended.shortageQty)) reservedBy.set(row.rowId, extended.allocations);
    planned.set(row.rowId, { ...extended, manualLot: extended.allocations.length > 0 });
  });
  rows.forEach((row) => {
    if (planned.has(row.rowId)) return;
    const reserved: StockReservation = {};
    reservedBy.forEach((allocations) => addReservation(reserved, allocations));
    const result = allocateFefo(lots, isPositiveStockQty(row.qty) ? row.qty : '0', { places, reserved });
    if (!isPositiveStockQty(result.shortageQty) && result.allocations.length > 0) reservedBy.set(row.rowId, result.allocations);
    planned.set(row.rowId, { ...result, manualLot: false });
  });
  return Object.fromEntries(rows.map((row) => {
    const others = reservationExcept(reservedBy, row.rowId);
    const view = lots.map((item) => ({ ...item, availableQty: remainingLotQty(item, others) }));
    return [row.rowId, {
      ...(planned.get(row.rowId) ?? { allocations: [], shortageQty: '0', manualLot: false }),
      lots: view,
      availableQty: availableTotal(view),
      reservedQty: normalizeStockQty(sumStockQty(Object.values(others))),
    }];
  }));
}

/**
 * 같은 출하의 다른 행이 창고별로 이미 예약한 LOT 수량(창고 ID → LOT 예약). 그룹 계획과 같은 기준으로 완전히 배정된 반영 대상 행만 센다
 * (부족 행은 저장 시 LOT 없이 나가고, 재고 미처리 행은 재고 처리가 따로 판단한다). 같은 품목만 비교한다.
 */
export function reservationsByWarehouse(
  rows: Pick<DeliveryRow, 'rowId' | 'materialId' | 'warehouseId' | 'stockStatus'>[],
  entries: Record<string, { allocations: StockAllocation[]; shortageQty: string } | undefined>,
  excludeRowId: string, materialId: number | null | undefined, viewerStockStatus?: DeliveryRow['stockStatus'],
): Record<string, StockReservation> {
  const result: Record<string, StockReservation> = {};
  // 재고 미처리 행은 이 납품의 출고분을 되돌리지 않은 가용을 조회하므로, 다른 행 예약을 또 빼면 이중 차감이 된다.
  if (viewerStockStatus === 'PENDING') return result;
  rows.forEach((row) => {
    const entry = entries[row.rowId];
    if (row.rowId === excludeRowId || !materialId || row.materialId !== materialId || !row.warehouseId
      || row.stockStatus === 'NA' || row.stockStatus === 'PENDING' || !entry || isPositiveStockQty(entry.shortageQty)) return;
    result[row.warehouseId] = result[row.warehouseId] ?? {};
    addReservation(result[row.warehouseId], entry.allocations);
  });
  return result;
}

/** 다른 행 예약(reserved)을 뺀 LOT 가용 합계(0 미만은 LOT별로 0). */
export function availableAfterReservation(lots: StockLotOption[], reserved?: StockReservation): string {
  return availableTotal(lots.map((lot) => ({ ...lot, availableQty: remainingLotQty(lot, reserved) })));
}

/** LOT 목록의 가용 합계. */
export function availableTotal(lots: StockLotOption[]): string {
  return normalizeStockQty(sumStockQty(lots.map((lot) => (parseStockDecimal(lot.availableQty) ? lot.availableQty : '0'))));
}

export function toLotPayload(allocations: StockAllocation[]): DeliveryLotPayload[] {
  return allocations
    .filter((item) => isPositiveStockQty(item.qty))
    .map((item) => ({ locationCode: item.locationCode, lotId: item.lotId, qty: normalizeStockQty(item.qty) }));
}

/**
 * LOT를 배정해 보냈는데 서버가 재고 미처리(PENDING)로 저장한 상세. 납품 단위 동의(allowStockPending)는 기존 미처리 행 때문에도
 * 실리므로, 그 사이 재고가 줄어든 정상 행이 조용히 미처리로 바뀔 수 있다. 저장 결과를 보낸 상세와 lineNo(보낸 순서 + 1)로 맞춰 찾아낸다.
 * 확인창에서 동의해 LOT 없이 보낸 행과 원래 미처리였던 행(둘 다 lots=[])은 대상이 아니다.
 */
export function silentlyPendingDetails(payload: DeliveryPayload, saved: Pick<DeliveryItem, 'details'>): ExactDeliveryDetail[] {
  return payload.details.flatMap((sent, index) => {
    // 서버는 보낸 순서대로 lineNo를 1부터 매기고 lineNo 순으로 돌려준다. 위치보다 lineNo로 맞추는 것이 안전하다.
    const detail = saved.details?.find((item) => item.lineNo === index + 1);
    return (sent.lots?.length ?? 0) > 0 && detail?.stockStatus === 'PENDING' ? [detail] : [];
  });
}

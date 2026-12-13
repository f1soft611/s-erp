import { useEffect, useMemo, useState } from 'react';
import { fetchStockLots, type StockExcludeSource, type StockLotOption } from '../../../../../../shared/components/stock-pick';
import type { StockReservation } from '../../../../../../shared/components/stock-pick/stockAllocate';
import type { SelectOption } from '../../../../../../shared/types/selectOption';
import { isPositiveStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import { availableAfterReservation } from '../data/deliveryStock';

/** 다른 출고창고 하나의 가용 합계(정확 소수 문자열). 가용이 0인 창고는 목록에서 뺀다. */
export type OtherWarehouseStock = { warehouseId: string; label: string; availableQty: string };

type Options = {
  /** 재고가 부족한 행일 때만 조회한다. */
  enabled: boolean;
  materialId: number | null | undefined;
  warehouseId: string;
  warehouseOptions: SelectOption[];
  /** 수정 모드에서는 이 납품의 출고분을 되돌려 계산한다. */
  excludeSource?: StockExcludeSource;
  /** 같은 출하의 다른 행이 창고별로 이미 예약한 LOT 수량. 조회한 가용에서 뺀다. */
  reservations?: Record<string, StockReservation>;
};

type Result = { key: string; lots: { warehouseId: string; label: string; lots: StockLotOption[] }[]; error: string };

/**
 * 재고가 부족한 행의 다른 창고별 가용재고(설계 5.3). 다른 창고마다 LOT 가용을 병렬로 조회해 합계를 구한다.
 * 조건이 바뀌거나 화면이 닫히면 진행 중인 요청을 취소한다.
 */
export function useOtherWarehouseStock({ enabled, materialId, warehouseId, warehouseOptions, excludeSource, reservations }: Options) {
  const others = useMemo(
    () => warehouseOptions.filter((option) => option.value !== '' && option.value !== warehouseId),
    [warehouseOptions, warehouseId],
  );
  const sourceType = excludeSource?.sourceType;
  const sourceId = excludeSource?.sourceId;
  const key = enabled && materialId && others.length > 0
    ? [materialId, warehouseId, sourceType ?? '', sourceId ?? '', ...others.map((option) => option.value)].join('|')
    : '';
  const [result, setResult] = useState<Result>({ key: '', lots: [], error: '' });

  useEffect(() => {
    if (!key || !materialId) return undefined;
    const controller = new AbortController();
    const excluded = sourceType && sourceId != null ? { sourceType, sourceId } : undefined;
    void Promise.all(others.map(async (option) => {
      const lots = await fetchStockLots({ materialId, warehouseId: Number(option.value), excludeSource: excluded }, controller.signal);
      return { warehouseId: String(option.value), label: option.label, lots };
    })).then(
      (found) => { if (!controller.signal.aborted) setResult({ key, lots: found, error: '' }); },
      () => { if (!controller.signal.aborted) setResult({ key, lots: [], error: '다른 창고 재고를 불러오지 못했습니다.' }); },
    );
    return () => controller.abort();
  }, [key, materialId, others, sourceType, sourceId]);

  if (!key) return { items: [] as OtherWarehouseStock[], loading: false, error: '', checked: false };
  const ready = result.key === key;
  // 다른 행 예약은 조회 뒤에 빼므로 예약이 바뀌어도 다시 조회하지 않는다. 가용이 0인 창고는 뺀다.
  const items = ready ? result.lots
    .map((entry) => ({ warehouseId: entry.warehouseId, label: entry.label,
      availableQty: availableAfterReservation(entry.lots, reservations?.[entry.warehouseId]) }))
    .filter((entry) => isPositiveStockQty(entry.availableQty)) : [];
  return { items, loading: !ready, error: ready ? result.error : '', checked: ready && !result.error };
}

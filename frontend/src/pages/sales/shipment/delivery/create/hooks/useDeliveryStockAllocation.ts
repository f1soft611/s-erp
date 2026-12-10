import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchStockLots,
  useStockAllocation,
  type StockAllocation,
  type StockExcludeSource,
  type StockLotOption,
} from '../../../../../../shared/components/stock-pick';
import { isPositiveStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import { adjustManualAllocations, availableTotal, normalizeStockQty, stockQtyOf } from '../data/deliveryStock';
import type { DeliveryRow } from '../types/salesDelivery.types';

/** 행별 재고 배정 상태. 그리드 행과 따로 두어 비동기 제안이 편집 중인 셀을 덮어쓰지 않게 한다. */
export type DeliveryRowStock = Pick<DeliveryRow, 'allocations' | 'shortageQty' | 'manualLot' | 'availableQty'> & {
  /** 선택 창고의 출고 가능 LOT(FEFO 순). 아직 조회하지 않았으면 없다. */
  lots?: StockLotOption[];
  loading: boolean;
  /** 저장된 재고 미처리 행. 일반 저장에서는 계속 미처리로 둔다. */
  pending: boolean;
};

type RowKey = { materialId: number | null; warehouseId: string; qty: string };
type RefreshMode = 'auto' | 'adjust' | 'lots';

type Options = {
  /** 재고 연동 납품인가(연동 이전 납품은 아무것도 조회하지 않는다). */
  enabled: boolean;
  /** 수정 중인 납품. 이 납품의 출고분을 가용재고에 되돌려 계산한다. */
  excludeSource?: StockExcludeSource;
  onError: (message: string) => void;
};

const EMPTY_ENTRY: DeliveryRowStock = {
  allocations: [], shortageQty: '0', manualLot: false, availableQty: null, loading: false, pending: false,
};

const keyOf = (row: DeliveryRow): RowKey => ({
  materialId: row.materialId, warehouseId: row.warehouseId ?? '', qty: stockQtyOf(row.deliveryQty),
});

function entryOf(row: DeliveryRow): DeliveryRowStock {
  return {
    allocations: row.allocations ?? [], shortageQty: row.shortageQty ?? '0', manualLot: Boolean(row.manualLot),
    availableQty: row.availableQty ?? null, loading: false, pending: row.stockStatus === 'PENDING',
  };
}

/** 재고 배정이 바뀌었는지 비교하는 값. 미처리 행의 미리 채운 제안은 저장되지 않으므로 뺀다. */
function signature(entries: Record<string, DeliveryRowStock>): string {
  return JSON.stringify(Object.keys(entries).sort()
    .filter((id) => !entries[id].pending)
    .map((id) => [id, entries[id].allocations]));
}

/**
 * 납품 상세 행의 창고·LOT 배정. 품목·창고·수량이 바뀐 행만 다시 제안받는다.
 * - 품목·창고가 바뀌었거나 직접 지정 LOT가 없으면 서버 FEFO 제안으로 채운다.
 * - 직접 지정(또는 저장된) LOT가 있는 행의 수량만 바뀌면 그 LOT를 유지하고 차이만 조정한다.
 * 가용재고는 참고용이며 저장 시 서버가 잠근 뒤 최종 판단한다.
 */
export function useDeliveryStockAllocation({ enabled, excludeSource, onError }: Options) {
  const [entries, setEntries] = useState<Record<string, DeliveryRowStock>>({});
  const [baseline, setBaseline] = useState(() => signature({}));
  const entriesRef = useRef(entries);
  const keys = useRef(new Map<string, RowKey>());
  /** 현재 배정·LOT 목록이 어느 품목·창고 기준인지. 조회 실패 때 낡은 배정을 남길지 판단한다. */
  const allocatedFor = useRef(new Map<string, { materialId: number | null; warehouseId: string }>());
  const tokens = useRef(new Map<string, number>());
  const inflight = useRef(new Set<Promise<void>>());
  const controllers = useRef(new Set<AbortController>());
  const options = useRef({ enabled, excludeSource, onError });
  useEffect(() => { options.current = { enabled, excludeSource, onError }; }, [enabled, excludeSource, onError]);
  const { suggest } = useStockAllocation();

  useEffect(() => {
    const active = controllers.current;
    return () => { active.forEach((controller) => controller.abort()); active.clear(); };
  }, []);

  // 비동기 응답이 바로 이어서 읽을 수 있도록 ref를 먼저 바꾸고 화면 상태를 맞춘다.
  const patch = useCallback((rowId: string, next: Partial<DeliveryRowStock>) => {
    const current = entriesRef.current;
    const updated = { ...current, [rowId]: { ...(current[rowId] ?? EMPTY_ENTRY), ...next } };
    entriesRef.current = updated;
    setEntries(updated);
  }, []);

  const refresh = useCallback((row: DeliveryRow, mode: RefreshMode) => {
    const rowId = row.rowId;
    const token = (tokens.current.get(rowId) ?? 0) + 1;
    tokens.current.set(rowId, token);
    const materialId = row.materialId;
    const warehouseId = Number(row.warehouseId);
    const qty = stockQtyOf(row.deliveryQty);
    const previous = entriesRef.current[rowId];
    const stockFor = { materialId: row.materialId, warehouseId: row.warehouseId ?? '' };
    if (!materialId || !Number.isSafeInteger(warehouseId) || warehouseId <= 0) {
      allocatedFor.current.set(rowId, stockFor);
      patch(rowId, { allocations: [], shortageQty: '0', manualLot: false, availableQty: null, lots: undefined, loading: false });
      return;
    }
    patch(rowId, { loading: true });
    // 미처리 행은 재고 처리 API가 제외 원천 없이 판단하므로, 이 납품의 출고분을 되돌려 보여 주지 않는다.
    const excluded = row.stockStatus === 'PENDING' ? undefined : options.current.excludeSource;
    const controller = new AbortController();
    controllers.current.add(controller);
    const task = (async () => {
      try {
        const lotsRequest = fetchStockLots({ materialId, warehouseId, excludeSource: excluded }, controller.signal);
        let lots: StockLotOption[];
        let allocations: StockAllocation[] = previous?.allocations ?? [];
        let shortageQty = previous?.shortageQty ?? '0';
        let manualLot = Boolean(previous?.manualLot);
        if (mode === 'auto') {
          const [loaded, suggestion] = await Promise.all([
            lotsRequest, suggest({ materialId, warehouseId, qty, excludeSource: excluded }),
          ]);
          lots = loaded;
          allocations = suggestion.allocations;
          shortageQty = normalizeStockQty(suggestion.shortageQty);
          manualLot = false;
        } else {
          lots = await lotsRequest;
          if (mode === 'adjust') {
            const adjusted = adjustManualAllocations(allocations, isPositiveStockQty(qty) ? qty : '0', lots);
            allocations = adjusted.allocations;
            shortageQty = adjusted.shortageQty;
            manualLot = allocations.length > 0;
          }
        }
        if (tokens.current.get(rowId) !== token) return;
        allocatedFor.current.set(rowId, stockFor);
        patch(rowId, { allocations, shortageQty, manualLot, lots, availableQty: availableTotal(lots), loading: false });
      } catch (cause) {
        if (controller.signal.aborted || tokens.current.get(rowId) !== token) return;
        const basis = allocatedFor.current.get(rowId);
        if (basis && basis.materialId === stockFor.materialId && basis.warehouseId === stockFor.warehouseId) {
          // 품목·창고가 그대로면 이전 배정을 남긴다(수량만 바뀐 조회 실패).
          patch(rowId, { loading: false });
        } else {
          // 품목·창고가 바뀐 행의 이전 배정은 다른 재고 기준이므로 비우고, 다음 동기화 때 다시 받도록 키를 버린다.
          allocatedFor.current.delete(rowId);
          keys.current.delete(rowId);
          patch(rowId, { allocations: [], shortageQty: '0', manualLot: false, availableQty: null, lots: undefined, loading: false });
        }
        options.current.onError(`재고 LOT를 불러오지 못했습니다. ${cause instanceof Error ? cause.message : ''}`.trim());
      } finally {
        controllers.current.delete(controller);
      }
    })();
    inflight.current.add(task);
    void task.finally(() => inflight.current.delete(task));
  }, [patch, suggest]);

  /** 불러온(또는 저장 후 다시 불러온) 행으로 초기화한다. 이 상태가 변경 여부 비교의 기준이 된다. fetch=false(자세히보기)이면 가용재고를 조회하지 않는다. */
  const reset = useCallback((rows: DeliveryRow[], linked: boolean, fetch: boolean, excludeSource?: StockExcludeSource) => {
    // 저장 직후 다시 불러온 경우 화면 상태가 갱신되기 전이므로 연동 여부·제외 원천을 바로 반영한다.
    options.current = { ...options.current, enabled: linked, excludeSource };
    tokens.current.forEach((value, id) => tokens.current.set(id, value + 1));
    keys.current = new Map(rows.map((row) => [row.rowId, keyOf(row)]));
    allocatedFor.current = new Map(rows.map((row) => [row.rowId, { materialId: row.materialId, warehouseId: row.warehouseId ?? '' }]));
    const next = Object.fromEntries(rows.map((row) => [row.rowId, entryOf(row)]));
    entriesRef.current = next;
    setEntries(next);
    setBaseline(signature(next));
    if (!linked || !fetch) return;
    rows.forEach((row) => {
      // 저장된 배정은 그대로 두고 가용재고만, 미처리 행은 재고 처리용 FEFO 제안까지 미리 받아 둔다.
      if (row.stockStatus === 'APPLIED') refresh(row, 'lots');
      else if (row.stockStatus === 'PENDING') refresh(row, 'auto');
    });
  }, [refresh]);

  /** 그리드 변경 뒤 품목·창고·수량이 바뀐 행만 다시 배정한다. */
  const sync = useCallback((rows: DeliveryRow[]) => {
    if (!options.current.enabled) return;
    rows.forEach((row) => {
      if (row.stockStatus === 'NA') return;
      const next = keyOf(row);
      const previous = keys.current.get(row.rowId);
      if (previous && previous.materialId === next.materialId && previous.warehouseId === next.warehouseId && previous.qty === next.qty) return;
      keys.current.set(row.rowId, next);
      const entry = entriesRef.current[row.rowId];
      const onlyQty = previous && previous.materialId === next.materialId && previous.warehouseId === next.warehouseId;
      refresh(row, onlyQty && entry?.manualLot && entry.allocations.length > 0 ? 'adjust' : 'auto');
    });
  }, [refresh]);

  /** 서버 판단과 화면이 어긋났을 때(409) 가용재고와 제안을 다시 받는다. 직접 지정 LOT는 유지한다. */
  const refreshAll = useCallback((rows: DeliveryRow[]) => {
    if (!options.current.enabled) return;
    rows.forEach((row) => {
      if (row.stockStatus === 'NA') return;
      const entry = entriesRef.current[row.rowId];
      refresh(row, entry?.manualLot && entry.allocations.length > 0 ? 'adjust' : 'auto');
    });
  }, [refresh]);

  /** 배정 패널에서 고친 LOT를 직접 지정으로 반영한다. */
  const applyManual = useCallback((rowId: string, allocations: StockAllocation[]) => {
    tokens.current.set(rowId, (tokens.current.get(rowId) ?? 0) + 1);
    patch(rowId, { allocations, shortageQty: '0', manualLot: allocations.length > 0, loading: false });
  }, [patch]);

  /** 배정 패널을 열 때 LOT 목록이 없으면 다시 받는다. */
  const ensureLots = useCallback((row: DeliveryRow) => {
    const entry = entriesRef.current[row.rowId];
    if (entry?.lots || entry?.loading) return;
    refresh(row, entry?.manualLot ? 'lots' : 'auto');
  }, [refresh]);

  /** 진행 중인 조회가 모두 끝날 때까지 기다린다(저장 직전). */
  const settle = useCallback(async () => {
    while (inflight.current.size > 0) await Promise.allSettled([...inflight.current]);
  }, []);

  /** 그리드 행에 최신 배정 상태를 합친다(저장 요청·경고에 쓴다). */
  const merge = useCallback((rows: DeliveryRow[]): DeliveryRow[] => rows.map((row) => {
    const entry = entriesRef.current[row.rowId];
    if (!entry) return row;
    return { ...row, allocations: entry.allocations, shortageQty: entry.shortageQty, manualLot: entry.manualLot,
      availableQty: entry.availableQty };
  }), []);

  const dirty = useMemo(() => signature(entries) !== baseline, [entries, baseline]);

  return { entries, dirty, reset, sync, refreshAll, applyManual, ensureLots, settle, merge };
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchStockLots,
  type StockAllocation,
  type StockExcludeSource,
  type StockLotOption,
} from '../../../../../../shared/components/stock-pick';
import { isPositiveStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import { planGroup, stockQtyOf } from '../data/deliveryStock';
import type { DeliveryRow } from '../types/salesDelivery.types';

/** 행별 재고 배정 상태. 그리드 행과 따로 두어 비동기 조회가 편집 중인 셀을 덮어쓰지 않게 한다. */
export type DeliveryRowStock = Pick<DeliveryRow, 'allocations' | 'shortageQty' | 'manualLot' | 'availableQty'> & {
  /** 선택 창고의 출고 가능 LOT(FEFO 순). 가용은 같은 품목·창고의 다른 행 예약을 뺀 값이다. 아직 조회하지 않았으면 없다. */
  lots?: StockLotOption[];
  /** 같은 품목·창고의 다른 행이 예약한 수량 합계(배정 창 안내용). */
  reservedQty?: string;
  loading: boolean;
  /** 저장된 재고 미처리 행. 일반 저장에서는 계속 미처리로 둔다. */
  pending: boolean;
};

type RowKey = { materialId: number | null; warehouseId: string; qty: string };

type Options = {
  /** 재고 연동 납품인가(연동 이전 납품은 아무것도 조회하지 않는다). */
  enabled: boolean;
  /** 수정 중인 납품. 이 납품의 출고분을 가용재고에 되돌려 계산한다. */
  excludeSource?: StockExcludeSource;
  /** LOT 배정 소수 자릿수 = min(재고 수량 자릿수, 영업 출하수량 자릿수). 없으면 내림하지 않는다. */
  qtyPlaces?: number;
  onError: (message: string) => void;
};

const EMPTY_ENTRY: DeliveryRowStock = {
  allocations: [], shortageQty: '0', manualLot: false, availableQty: null, loading: false, pending: false,
};
const CLEARED: Partial<DeliveryRowStock> = {
  allocations: [], shortageQty: '0', manualLot: false, availableQty: null, lots: undefined, reservedQty: undefined, loading: false,
};

const keyOf = (row: DeliveryRow, qty: string = stockQtyOf(row.deliveryQty)): RowKey => ({
  materialId: row.materialId, warehouseId: row.warehouseId ?? '', qty,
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
 * 재고 배정 그룹 키(사양 20261210_001 4.1). 반영 대상 행은 `품목|창고`로 묶어 가용을 서로 차감한다.
 * 저장된 미처리 행은 재고 처리 API가 따로(제외 원천 없이) 판단하므로 행마다 따로 둔다. 품목·창고가 없거나 NA면 null.
 */
function groupKeyOf(row: DeliveryRow): string | null {
  if (row.stockStatus === 'NA') return null;
  const warehouseId = Number(row.warehouseId);
  if (!row.materialId || !Number.isSafeInteger(warehouseId) || warehouseId <= 0) return null;
  const base = `${row.materialId}|${warehouseId}`;
  return row.stockStatus === 'PENDING' ? `pending|${row.rowId}|${base}` : base;
}

/**
 * 납품 상세 행의 창고·LOT 배정. 같은 품목·창고 행은 한 그룹으로 LOT 목록을 한 번 받고, 화면에서 공통 `allocateFefo`로
 * 그리드 순서대로 배정하면서 앞 행의 배정을 차감한다(서버 제안 API는 쓰지 않는다, 오너 결정 2).
 * - 품목·창고가 바뀐 행은 자동 배정으로 돌아간다. 직접 지정(또는 저장된) LOT가 있는 행은 수량 차이만 조정한다.
 * - LOT 배정은 qtyPlaces 자리로 내림하고 남은 수량은 다음 LOT로 넘긴다.
 * 가용재고는 참고용이며 저장 시 서버가 잠근 뒤 최종 판단한다.
 */
export function useDeliveryStockAllocation({ enabled, excludeSource, qtyPlaces, onError }: Options) {
  const [entries, setEntries] = useState<Record<string, DeliveryRowStock>>({});
  const [baseline, setBaseline] = useState(() => signature({}));
  const entriesRef = useRef(entries);
  /** 마지막으로 받은 그리드 행(그리드 순서). 그룹 재계획의 기준이다. */
  const rowsRef = useRef<DeliveryRow[]>([]);
  const keys = useRef(new Map<string, RowKey>());
  /** 저장된 재고 미처리 행의 저장 수량. 재고 처리는 저장 수량으로 하므로 미처리 행의 계획·키는 편집 중 수량을 따르지 않는다. */
  const savedQtys = useRef(new Map<string, string>());
  const planQtyOf = useCallback((row: DeliveryRow) => (row.stockStatus === 'PENDING' && savedQtys.current.has(row.rowId)
    ? savedQtys.current.get(row.rowId) as string : stockQtyOf(row.deliveryQty)), []);
  /** 현재 배정·LOT 목록이 어느 품목·창고 기준인지. 조회 실패 때 낡은 배정을 남길지 판단한다. */
  const allocatedFor = useRef(new Map<string, { materialId: number | null; warehouseId: string }>());
  /** 그룹별 원 LOT 목록(서버 FEFO 순). */
  const groupLots = useRef(new Map<string, StockLotOption[]>());
  /** 그룹별 조회 순번. 늦게 도착한 이전 응답을 버린다. */
  const tokens = useRef(new Map<string, number>());
  const inflight = useRef(new Set<Promise<void>>());
  const controllers = useRef(new Set<AbortController>());
  const options = useRef({ enabled, excludeSource, qtyPlaces, onError });
  useEffect(() => { options.current = { enabled, excludeSource, qtyPlaces, onError }; }, [enabled, excludeSource, qtyPlaces, onError]);

  useEffect(() => {
    const active = controllers.current;
    return () => { active.forEach((controller) => controller.abort()); active.clear(); };
  }, []);

  // 비동기 응답이 바로 이어서 읽을 수 있도록 ref를 먼저 바꾸고 화면 상태를 맞춘다.
  const patchMany = useCallback((changes: Record<string, Partial<DeliveryRowStock>>) => {
    const current = entriesRef.current;
    const updated = { ...current };
    Object.entries(changes).forEach(([rowId, next]) => { updated[rowId] = { ...(current[rowId] ?? EMPTY_ENTRY), ...next }; });
    entriesRef.current = updated;
    setEntries(updated);
  }, []);

  const membersOf = useCallback((groupKey: string) => rowsRef.current.filter((row) => groupKeyOf(row) === groupKey), []);

  /** 받아 둔 LOT 목록으로 그룹을 그리드 순서대로 다시 배정한다. */
  const plan = useCallback((groupKey: string) => {
    const lots = groupLots.current.get(groupKey);
    const members = membersOf(groupKey);
    if (!lots || members.length === 0) return;
    const current = entriesRef.current;
    const planned = planGroup(members.map((row) => {
      const entry = current[row.rowId];
      const qty = planQtyOf(row);
      return {
        rowId: row.rowId, qty: isPositiveStockQty(qty) ? qty : '0',
        manual: Boolean(entry?.manualLot), allocations: entry?.allocations ?? [],
      };
    }), lots, options.current.qtyPlaces);
    const changes: Record<string, Partial<DeliveryRowStock>> = {};
    members.forEach((row) => {
      allocatedFor.current.set(row.rowId, { materialId: row.materialId, warehouseId: row.warehouseId ?? '' });
      changes[row.rowId] = { ...planned[row.rowId], loading: false };
    });
    patchMany(changes);
  }, [membersOf, patchMany, planQtyOf]);

  /** 그룹 LOT 목록을 한 번 받아 그룹을 다시 배정한다. */
  const fetchGroup = useCallback((groupKey: string) => {
    const members = membersOf(groupKey);
    if (members.length === 0) return;
    const sample = members[0];
    const token = (tokens.current.get(groupKey) ?? 0) + 1;
    tokens.current.set(groupKey, token);
    patchMany(Object.fromEntries(members.map((row) => [row.rowId, { loading: true }])));
    // 미처리 행은 재고 처리 API가 제외 원천 없이 판단하므로, 이 납품의 출고분을 되돌려 보여 주지 않는다.
    const excluded = sample.stockStatus === 'PENDING' ? undefined : options.current.excludeSource;
    const controller = new AbortController();
    controllers.current.add(controller);
    const task = (async () => {
      try {
        const lots = await fetchStockLots({
          materialId: sample.materialId as number, warehouseId: Number(sample.warehouseId), excludeSource: excluded,
        }, controller.signal);
        if (tokens.current.get(groupKey) !== token) return;
        groupLots.current.set(groupKey, lots);
        plan(groupKey);
      } catch (cause) {
        if (controller.signal.aborted || tokens.current.get(groupKey) !== token) return;
        const changes: Record<string, Partial<DeliveryRowStock>> = {};
        membersOf(groupKey).forEach((row) => {
          const basis = allocatedFor.current.get(row.rowId);
          if (basis && basis.materialId === row.materialId && basis.warehouseId === (row.warehouseId ?? '')) {
            // 품목·창고가 그대로면 이전 배정을 남긴다(수량만 바뀐 조회 실패).
            changes[row.rowId] = { loading: false };
          } else {
            // 품목·창고가 바뀐 행의 이전 배정은 다른 재고 기준이므로 비우고, 다음 동기화 때 다시 받도록 키를 버린다.
            allocatedFor.current.delete(row.rowId);
            keys.current.delete(row.rowId);
            changes[row.rowId] = CLEARED;
          }
        });
        patchMany(changes);
        options.current.onError(`재고 LOT를 불러오지 못했습니다. ${cause instanceof Error ? cause.message : ''}`.trim());
      } finally {
        controllers.current.delete(controller);
      }
    })();
    inflight.current.add(task);
    void task.finally(() => inflight.current.delete(task));
  }, [membersOf, patchMany, plan]);

  // 출하수량 자릿수(소수점 정책)가 늦게 도착하거나 바뀌면 받아 둔 LOT로 다시 배정한다.
  useEffect(() => {
    groupLots.current.forEach((_, groupKey) => plan(groupKey));
  }, [qtyPlaces, plan]);

  /** 불러온(또는 저장 후 다시 불러온) 행으로 초기화한다. 이 상태가 변경 여부 비교의 기준이 된다. fetch=false(자세히보기)이면 가용재고를 조회하지 않는다. */
  const reset = useCallback((rows: DeliveryRow[], linked: boolean, fetch: boolean, excludeSource?: StockExcludeSource) => {
    // 저장 직후 다시 불러온 경우 화면 상태가 갱신되기 전이므로 연동 여부·제외 원천을 바로 반영한다.
    options.current = { ...options.current, enabled: linked, excludeSource };
    tokens.current.forEach((value, id) => tokens.current.set(id, value + 1));
    groupLots.current = new Map();
    rowsRef.current = rows;
    savedQtys.current = new Map(rows.filter((row) => row.stockStatus === 'PENDING').map((row) => [row.rowId, stockQtyOf(row.deliveryQty)]));
    keys.current = new Map(rows.map((row) => [row.rowId, keyOf(row, planQtyOf(row))]));
    allocatedFor.current = new Map(rows.map((row) => [row.rowId, { materialId: row.materialId, warehouseId: row.warehouseId ?? '' }]));
    const next = Object.fromEntries(rows.map((row) => [row.rowId, entryOf(row)]));
    entriesRef.current = next;
    setEntries(next);
    setBaseline(signature(next));
    if (!linked || !fetch) return;
    // 저장된 배정은 직접 지정으로 그대로 두고 가용재고만, 미처리 행은 재고 처리용 FEFO 배정까지 미리 계산해 둔다.
    const groups = new Set<string>();
    rows.forEach((row) => {
      if (row.stockStatus !== 'APPLIED' && row.stockStatus !== 'PENDING') return;
      const groupKey = groupKeyOf(row);
      if (groupKey) groups.add(groupKey);
    });
    groups.forEach((groupKey) => fetchGroup(groupKey));
  }, [fetchGroup, planQtyOf]);

  /** 그리드 변경 뒤 품목·창고·수량이 바뀐 행(과 삭제된 행)이 속한 그룹만 다시 받아 재계획한다. */
  const sync = useCallback((rows: DeliveryRow[]) => {
    if (!options.current.enabled) return;
    const previousRows = new Map(rowsRef.current.map((row) => [row.rowId, row]));
    rowsRef.current = rows;
    const affected = new Set<string>();
    const present = new Set(rows.map((row) => row.rowId));
    previousRows.forEach((row, rowId) => {
      if (present.has(rowId)) return;
      keys.current.delete(rowId);
      const groupKey = groupKeyOf(row);
      if (groupKey) affected.add(groupKey);
    });
    const changes: Record<string, Partial<DeliveryRowStock>> = {};
    rows.forEach((row) => {
      if (row.stockStatus === 'NA') return;
      const next = keyOf(row, planQtyOf(row));
      const previous = keys.current.get(row.rowId);
      if (previous && previous.materialId === next.materialId && previous.warehouseId === next.warehouseId && previous.qty === next.qty) return;
      keys.current.set(row.rowId, next);
      const before = previousRows.get(row.rowId);
      const beforeGroup = before ? groupKeyOf(before) : null;
      if (beforeGroup) affected.add(beforeGroup);
      const onlyQty = previous && previous.materialId === next.materialId && previous.warehouseId === next.warehouseId;
      const groupKey = groupKeyOf(row);
      if (!groupKey) {
        allocatedFor.current.set(row.rowId, { materialId: row.materialId, warehouseId: row.warehouseId ?? '' });
        changes[row.rowId] = CLEARED;
        return;
      }
      // 품목·창고가 바뀌면 직접 지정 LOT를 버리고 자동 배정으로 돌아간다(수량만 바뀌면 직접 지정 유지·차이만 조정).
      if (!onlyQty) changes[row.rowId] = { manualLot: false };
      affected.add(groupKey);
    });
    if (Object.keys(changes).length > 0) patchMany(changes);
    affected.forEach((groupKey) => fetchGroup(groupKey));
  }, [fetchGroup, patchMany, planQtyOf]);

  /** 서버 판단과 화면이 어긋났을 때(409) 그룹 LOT를 다시 받아 재계획한다. 직접 지정 LOT는 유지한다. */
  const refreshAll = useCallback((rows: DeliveryRow[]) => {
    if (!options.current.enabled) return;
    // 일부 행만 넘어올 수 있으므로(재고 처리 실패) 아는 행을 최신 값으로 바꾸고 모르는 행은 뒤에 붙인다.
    const byId = new Map(rows.map((row) => [row.rowId, row]));
    const known = new Set(rowsRef.current.map((row) => row.rowId));
    rowsRef.current = [...rowsRef.current.map((row) => byId.get(row.rowId) ?? row), ...rows.filter((row) => !known.has(row.rowId))];
    const groups = new Set<string>();
    rows.forEach((row) => {
      const groupKey = groupKeyOf(row);
      if (groupKey) groups.add(groupKey);
    });
    groups.forEach((groupKey) => fetchGroup(groupKey));
  }, [fetchGroup]);

  /** 배정 패널에서 고친 LOT를 직접 지정으로 반영하고, 같은 그룹 자동 행을 받아 둔 LOT로 다시 배정한다. */
  const applyManual = useCallback((rowId: string, allocations: StockAllocation[]) => {
    patchMany({ [rowId]: { allocations, shortageQty: '0', manualLot: allocations.length > 0, loading: false } });
    const row = rowsRef.current.find((item) => item.rowId === rowId);
    const groupKey = row ? groupKeyOf(row) : null;
    if (groupKey && groupLots.current.has(groupKey)) plan(groupKey);
  }, [patchMany, plan]);

  /** 배정 패널을 열 때 LOT 목록이 없으면 그 행의 그룹을 다시 받는다. */
  const ensureLots = useCallback((row: DeliveryRow) => {
    const entry = entriesRef.current[row.rowId];
    if (entry?.lots || entry?.loading) return;
    const groupKey = groupKeyOf(row);
    if (!groupKey) return;
    if (!rowsRef.current.some((item) => item.rowId === row.rowId)) rowsRef.current = [...rowsRef.current, row];
    fetchGroup(groupKey);
  }, [fetchGroup]);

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

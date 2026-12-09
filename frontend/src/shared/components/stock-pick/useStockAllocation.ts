import { useCallback, useEffect, useRef } from 'react';
import { isPositiveStockQty } from './stockDecimal';
import { fetchStockSuggestion } from './stockPick.service';
import type { StockAllocationRow, StockSuggestion } from './stockPick.types';

const EMPTY: StockSuggestion = { allocations: [], shortageQty: '0' };

/**
 * 행의 품목·창고·수량으로 FEFO 배정 제안을 받아 온다. 품목·창고·수량이 아직 없으면 조회하지 않고
 * 빈 제안을 돌려준다. 화면이 닫히면 진행 중인 조회를 모두 취소한다.
 */
export function useStockAllocation() {
  const controllers = useRef(new Set<AbortController>());
  useEffect(() => {
    const active = controllers.current;
    return () => {
      active.forEach((controller) => controller.abort());
      active.clear();
    };
  }, []);

  const suggest = useCallback(async (row: StockAllocationRow): Promise<StockSuggestion> => {
    // 수량이 0·음수·숫자가 아니면 배정할 것이 없으므로 서버에 묻지 않는다.
    if (!row.materialId || !row.warehouseId || !isPositiveStockQty(row.qty)) return EMPTY;
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      return await fetchStockSuggestion({
        materialId: row.materialId,
        warehouseId: row.warehouseId,
        qty: row.qty,
        excludeSource: row.excludeSource,
      }, controller.signal);
    } finally {
      controllers.current.delete(controller);
    }
  }, []);

  /** 이 행의 부족 수량(문자열). 0이면 충분하다. */
  const shortageOf = useCallback(async (row: StockAllocationRow): Promise<string> => (await suggest(row)).shortageQty, [suggest]);

  return { suggest, shortageOf };
}

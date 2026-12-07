import { useCallback, useEffect, useState } from 'react';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { fetchStockClosing } from '../services/stockClosing.service';
import type { StockClosingState } from '../types/stockClosing.types';

const EMPTY_STATE: StockClosingState = { closingType: 'month', current: null, history: [] };

/** 마감 기준(정책)·현재 마감·이력을 조회한다. `reload`는 저장·해제 뒤 화면 상태를 유지한 채 다시 읽는다. */
export function useStockClosing() {
  const [state, setState] = useState<StockClosingState>(EMPTY_STATE);
  const [version, setVersion] = useState(0);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState();

  useEffect(() => {
    let cancelled = false;
    start();
    void fetchStockClosing()
      .then((loaded) => {
        if (cancelled) return;
        setState(loaded);
        succeed();
      })
      .catch((error: unknown) => {
        if (!cancelled) fail(error);
      });
    return () => {
      cancelled = true;
    };
  }, [version, start, succeed, fail]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { initialLoad, state, reload };
}

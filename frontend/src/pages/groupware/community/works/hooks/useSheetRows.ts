import { useCallback, useEffect, useRef, useState } from 'react';
import { toGridRows } from '../data/worksRows';
import { fetchRows } from '../services/works.service';
import type { WorksGridRow, WorksRowQuery } from '../types/works.types';

/** 조건에 맞는 행을 불러온다. load는 조회에 실패하면 false. version이 바뀌면 그리드를 새로 그려 편집 상태를 비운다. */
export function useSheetRows(appId: number, initialQuery: WorksRowQuery) {
  const initial = useRef(initialQuery);
  const [query, setQuery] = useState<WorksRowQuery>(initialQuery);
  const [data, setData] = useState<{ rows: WorksGridRow[]; total: number; version: number }>({ rows: [], total: 0, version: 0 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(
    async (next: WorksRowQuery) => {
      const call = (latest.current += 1);
      setQuery(next);
      setLoading(true);
      try {
        const page = await fetchRows(appId, next);
        if (call !== latest.current) return true;
        setData((current) => ({ rows: toGridRows(page.items), total: page.total, version: current.version + 1 }));
        setError(null);
        return true;
      } catch (reason) {
        if (call === latest.current) setError(reason instanceof Error ? reason.message : '행을 조회하지 못했습니다.');
        return false;
      } finally {
        // 늦게 끝난 이전 조회가 표시를 끄지 않게 한다.
        if (call === latest.current) setLoading(false);
      }
    },
    [appId],
  );

  useEffect(() => {
    void load(initial.current);
  }, [load]);

  /** 그리드의 행과 편집 상태를 비운다. */
  const clear = useCallback(() => setData((current) => ({ rows: [], total: 0, version: current.version + 1 })), []);

  return { ...data, query, loading, error, load, clear };
}

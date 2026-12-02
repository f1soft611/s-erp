import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { fetchOrderHistory } from '../services/order.service';
import type { OrderHistoryFilters, OrderHistoryRow } from '../types/order.types';

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/** 처리 내역 탭의 조회. 필터를 바꾸거나 refreshToken이 바뀌면 다시 조회한다(처리 직후 갱신용). */
export function useOrderHistory(initialFilters: OrderHistoryFilters, refreshToken: number) {
  const [filters, setFilters] = useState<OrderHistoryFilters>(initialFilters);
  const [rows, setRows] = useState<OrderHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const version = useRef(0);
  const [retryToken, setRetryToken] = useState(0);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });

  useEffect(() => {
    const current = ++version.current;
    const load = async () => {
      setLoading(true);
      start();
      setError('');
      try {
        const loaded = await fetchOrderHistory(filters);
        if (current !== version.current) return;
        setRows(loaded);
        succeed();
      } catch (cause) {
        if (current !== version.current) return;
        setRows([]);
        fail(cause);
        setError(messageOf(cause, '처리 내역을 불러오지 못했습니다.'));
      } finally {
        if (current === version.current) setLoading(false);
      }
    };
    void load();
    return () => { version.current += 1; };
  }, [filters, refreshToken, retryToken, start, succeed, fail]);

  const reload = useCallback(() => setRetryToken((token) => token + 1), []);
  const apply = useCallback((next: OrderHistoryFilters) => setFilters({ ...next }), []);

  return { filters, rows, loading, error, setError, apply, initialLoad, reload };
}

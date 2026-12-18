import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { defaultPurchaseCalendarFilters, fetchPurchaseCalendarEvents, validatePurchaseCalendarFilters } from '../services/purchaseCalendar.service';
import type { PurchaseCalendarEvent, PurchaseCalendarFilters, PurchaseCalendarSummary, PurchaseCalendarView } from '../types/purchaseCalendar.types';

const EMPTY_SUMMARY: PurchaseCalendarSummary = { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 };

/**
 * 구매 종합캘린더 조회 상태. 서버 응답 1회를 달력·타임라인·상세 패널이 공유하므로
 * 탭(view) 전환은 재조회하지 않고, 조회(search/reset/reload)에서만 서버를 호출한다.
 */
export function usePurchaseCalendarData() {
  const [filters, setFilters] = useState<PurchaseCalendarFilters>(() => defaultPurchaseCalendarFilters());
  const [events, setEvents] = useState<PurchaseCalendarEvent[]>([]);
  const [summary, setSummary] = useState<PurchaseCalendarSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [searchCount, setSearchCount] = useState(0);
  const [selected, setSelected] = useState<PurchaseCalendarEvent | null>(null);
  const [view, setView] = useState<PurchaseCalendarView>('calendar');
  const requestId = useRef(0);
  const lastRequested = useRef(filters);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });

  const load = useCallback(async (next: PurchaseCalendarFilters) => {
    const invalid = validatePurchaseCalendarFilters(next);
    if (invalid) { setError(invalid); return; }
    const id = ++requestId.current;
    lastRequested.current = next;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await fetchPurchaseCalendarEvents(next);
      if (id !== requestId.current) return;
      setFilters(next);
      setEvents(result.events);
      setSummary(result.summary);
      setSelected(null);
      setLoaded(true);
      setSearchCount((count) => count + 1);
      succeed();
    } catch (cause) {
      if (id !== requestId.current) return;
      fail(cause);
      setError(cause instanceof Error ? cause.message : '구매 종합캘린더 조회에 실패했습니다.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [start, succeed, fail]);

  useEffect(() => { void load(lastRequested.current); }, [load]);

  const search = useCallback((next: PurchaseCalendarFilters) => load(next), [load]);
  const reset = useCallback(() => {
    const next = defaultPurchaseCalendarFilters();
    void load(next);
    return next;
  }, [load]);
  const reload = useCallback(() => load(lastRequested.current), [load]);

  return {
    filters, events, summary, loading, loaded, error, setError, searchCount, selected, select: setSelected,
    view, setView, search, reset, reload, initialLoad,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { defaultSalesCalendarFilters, fetchSalesCalendarEvents, validateSalesCalendarFilters } from '../services/salesCalendar.service';
import type { SalesCalendarEvent, SalesCalendarFilters, SalesCalendarSummary, SalesCalendarView } from '../types/salesCalendar.types';

const EMPTY_SUMMARY: SalesCalendarSummary = { totalPlans: 0, scheduledPlans: 0, completedPlans: 0, latePlans: 0, lateOrderLines: 0 };

/**
 * 영업 종합캘린더 조회 상태. 서버 응답 1회를 달력·타임라인·상세 패널이 공유하므로
 * 탭(view) 전환은 재조회하지 않고, 조회(search/reset/reload)에서만 서버를 호출한다.
 */
export function useSalesCalendarData() {
  // filters = 마지막으로 조회에 성공한 조건(달력 이동·타임라인 범위의 기준)
  const [filters, setFilters] = useState<SalesCalendarFilters>(() => defaultSalesCalendarFilters());
  const [events, setEvents] = useState<SalesCalendarEvent[]>([]);
  const [summary, setSummary] = useState<SalesCalendarSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [searchCount, setSearchCount] = useState(0);
  const [selected, setSelected] = useState<SalesCalendarEvent | null>(null);
  const [view, setView] = useState<SalesCalendarView>('calendar');
  const requestId = useRef(0);
  const lastRequested = useRef(filters);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });

  const load = useCallback(async (next: SalesCalendarFilters) => {
    const invalid = validateSalesCalendarFilters(next);
    if (invalid) { setError(invalid); return; }
    // 가장 마지막 요청만 반영한다(느린 이전 응답이 새 결과를 덮어쓰지 않도록).
    const id = ++requestId.current;
    lastRequested.current = next;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await fetchSalesCalendarEvents(next);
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
      // 첫 조회의 서버 연결 실패는 fail()이 페이지 오류 화면으로, 그 외·이후 실패는 항상 메시지로 남긴다.
      fail(cause);
      setError(cause instanceof Error ? cause.message : '영업 종합캘린더 조회에 실패했습니다.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [start, succeed, fail]);

  useEffect(() => { void load(lastRequested.current); }, [load]);

  const search = useCallback((next: SalesCalendarFilters) => load(next), [load]);
  const reset = useCallback(() => {
    const next = defaultSalesCalendarFilters();
    void load(next);
    return next;
  }, [load]);
  // 다시 조회: 현재 조건 그대로 재호출. 진행 중이면 무시해 중복 요청을 막는다(동기 연속 클릭 대비 ref 가드).
  const reloading = useRef(false);
  const reload = useCallback(async () => {
    if (reloading.current) return;
    reloading.current = true;
    try { await load(lastRequested.current); } finally { reloading.current = false; }
  }, [load]);

  return {
    filters, events, summary, loading, loaded, error, setError, searchCount, selected, select: setSelected,
    view, setView, search, reset, reload, initialLoad,
  };
}

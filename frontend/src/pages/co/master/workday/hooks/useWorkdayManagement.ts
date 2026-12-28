import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import * as workdayService from '../services/workday.service';
import type { WorkdayGenerateRequest, WorkdayItem, WorkdayType, WorkdayWeek } from '../types/workday.types';
import { applyChanges, DEFAULT_TYPE_NAMES } from '../utils/workdayRules';

const errorMessage = (cause: unknown, fallback: string) => (
  cause instanceof Error && cause.message ? cause.message : fallback
);

export function useWorkdayManagement(initialYear: number) {
  const [year, setYear] = useState(initialYear);
  const [loaded, setLoaded] = useState<{ year: number; items: WorkdayItem[]; weeks: WorkdayWeek[] } | null>(null);
  // 저장 전 변경분. 날짜가 키라서 월·연도를 옮겨도 유지된다.
  const [changes, setChanges] = useState<Record<string, WorkdayItem>>({});
  const [typeNames, setTypeNames] = useState<Record<WorkdayType, string>>(DEFAULT_TYPE_NAMES);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'save' | 'generate' | 'refresh' | null>(null);
  const [error, setError] = useState('');
  const initialLoad = useInitialLoadState();
  const loadVersion = useRef(0);
  // 저장·생성·반영 중에도 월을 옮길 수 있어, 작업 뒤에는 지금 보고 있는 연도를 다시 읽는다.
  const yearRef = useRef(initialYear);
  const { start, succeed, fail } = initialLoad;

  const load = useCallback(async (targetYear: number) => {
    const version = ++loadVersion.current;
    setLoading(true);
    setError('');
    start();
    try {
      const [items, weeks] = await Promise.all([
        workdayService.listWorkdays(targetYear), workdayService.listWeeks(targetYear),
      ]);
      if (version !== loadVersion.current) return;
      setLoaded({ year: targetYear, items, weeks });
      succeed();
    } catch (cause) {
      if (version !== loadVersion.current) return;
      setError(errorMessage(cause, '업무일을 조회하지 못했습니다.'));
      fail(cause);
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [start, succeed, fail]);

  useEffect(() => {
    yearRef.current = year;
    void load(year);
  }, [load, year]);

  useEffect(() => {
    let active = true;
    workdayService.fetchWorkdayTypeNames()
      .then((names) => { if (active) setTypeNames({ ...DEFAULT_TYPE_NAMES, ...names }); })
      .catch(() => { /* 기본 이름을 그대로 쓴다. */ });
    return () => { active = false; };
  }, []);

  const run = useCallback(async (kind: 'save' | 'generate' | 'refresh', action: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    try {
      await action();
    } finally {
      setBusy(null);
    }
  }, []);

  const change = useCallback((item: WorkdayItem) => {
    setChanges((current) => ({ ...current, [item.workdayDate]: { ...item, source: 'MANUAL' } }));
  }, []);

  const save = useCallback(async () => {
    try {
      await run('save', async () => {
        await workdayService.saveWorkdays(Object.values(changes));
        setChanges({});
        await load(yearRef.current);
      });
      return true;
    } catch (cause) {
      setError(errorMessage(cause, '업무일을 저장하지 못했습니다.'));
      return false;
    }
  }, [changes, load, run]);

  /** 실패는 생성 창에 보여 주도록 그대로 던진다. */
  const generate = useCallback((request: WorkdayGenerateRequest) => run('generate', async () => {
    await workdayService.generateWorkdays(request);
    await load(yearRef.current);
  }), [load, run]);

  const refreshHolidays = useCallback(async () => {
    try {
      let count = 0;
      await run('refresh', async () => {
        count = await workdayService.refreshHolidays(year);
        await load(yearRef.current);
      });
      return count;
    } catch (cause) {
      setError(errorMessage(cause, '공휴일을 반영하지 못했습니다.'));
      return null;
    }
  }, [load, run, year]);

  const ready = loaded?.year === year && !loading;

  return {
    year,
    setYear,
    items: applyChanges(ready && loaded ? loaded.items : [], changes),
    weeks: ready && loaded ? loaded.weeks : [],
    ready,
    empty: ready && loaded !== null && loaded.items.length === 0,
    changes,
    hasChanges: Object.keys(changes).length > 0,
    hasYearChanges: Object.keys(changes).some((date) => date.startsWith(`${year}-`)),
    typeNames,
    loading,
    busy,
    error,
    setError,
    initialLoad,
    reload: () => load(year),
    changedYears: Array.from(new Set(Object.keys(changes).map((date) => Number(date.slice(0, 4))))),
    change,
    save,
    generate,
    refreshHolidays,
  };
}

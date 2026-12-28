import { useCallback, useEffect, useState } from 'react';
import { monthGrid } from '../data/scheduleDates';
import { fetchSchedules } from '../services/schedule.service';
import type { ScheduleList } from '../types/schedule';

export function useSchedules(month: string, refreshToken: number) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ month: string; key: string; data: ScheduleList | null; error: boolean }>(
    { month: '', key: '', data: null, error: false });
  const key = `${month}:${version}:${refreshToken}`;

  useEffect(() => {
    const request = new AbortController();
    const grid = monthGrid(month);
    void fetchSchedules(grid[0], grid[grid.length - 1], request.signal)
      .then((data) => {
        if (!request.signal.aborted) setResult({ month, key, data, error: false });
      })
      .catch(() => {
        // 같은 달을 다시 조회하다 실패하면 보던 일정은 남긴다.
        if (!request.signal.aborted) setResult((current) => (
          { month, key, data: current.month === month ? current.data : null, error: true }));
      });
    return () => request.abort();
  }, [month, key]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return {
    data: result.month === month ? result.data : null,
    loading: result.key !== key,
    error: result.key === key && result.error,
    reload,
  };
}

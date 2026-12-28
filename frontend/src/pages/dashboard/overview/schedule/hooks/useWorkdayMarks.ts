import { useEffect, useState } from 'react';
import { DEFAULT_TYPE_NAMES, dayColor, isDesignatedOff, isOffType } from '../../../../co/master/workday/utils/workdayRules';
import { monthGrid } from '../data/scheduleDates';
import { fetchWorkdayMarks } from '../services/workdayMark.service';

export type WorkdayMark = {
  /** 날짜 숫자 색. 휴무일만 칠한다. */
  color: 'red' | 'blue' | null;
  /** 공휴일·지정 휴무·특근 이름. 주간 휴무 패턴은 이름을 표시하지 않는다. */
  label: string;
  /** 회사 휴무일 이름은 눈에 덜 띄는 색으로 쓴다. */
  muted: boolean;
};

export function useWorkdayMarks(month: string, refreshToken: number): Record<string, WorkdayMark> {
  const [result, setResult] = useState<{ month: string; marks: Record<string, WorkdayMark> }>({ month: '', marks: {} });

  useEffect(() => {
    const request = new AbortController();
    const grid = monthGrid(month);
    void fetchWorkdayMarks(grid[0], grid[grid.length - 1], request.signal)
      .then((items) => {
        if (request.signal.aborted) return;
        setResult({ month, marks: Object.fromEntries(items.map((item) => [item.workdayDate, {
          color: isOffType(item.dayType) ? dayColor(item.workdayDate, item.dayType, item.source) ?? 'red' : null,
          muted: item.dayType === 'COMPANY_HOLIDAY' && !isDesignatedOff(item.dayType, item.source),
          label: item.dayType === 'SPECIAL_WORK' || item.source !== 'PATTERN'
            ? item.dayName || DEFAULT_TYPE_NAMES[item.dayType] : '',
        }])) });
      })
      // 휴일 표시는 보조 정보라서 실패해도 일정은 그대로 보여 준다.
      .catch(() => undefined);
    return () => request.abort();
  }, [month, refreshToken]);

  return result.month === month ? result.marks : {};
}

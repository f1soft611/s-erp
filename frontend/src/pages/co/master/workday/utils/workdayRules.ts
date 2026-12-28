import type { WorkdayItem, WorkdayType } from '../types/workday.types';

/** 공통코드 WORKDAY_TYPE 조회 전·실패 시에도 화면을 쓸 수 있게 하는 기본 이름. */
export const DEFAULT_TYPE_NAMES: Record<WorkdayType, string> = {
  WORK: '근무',
  PUBLIC_HOLIDAY: '법정공휴일',
  COMPANY_HOLIDAY: '휴무일',
  SUBSTITUTE_HOLIDAY: '대체공휴일',
  SPECIAL_WORK: '특근',
};

export const WORKDAY_TYPES = Object.keys(DEFAULT_TYPE_NAMES) as WorkdayType[];

export const isOffType = (type: WorkdayType) => type !== 'WORK' && type !== 'SPECIAL_WORK';

/** 직접 지정한 휴무일. 요일 패턴으로 생긴 휴무일과 달리 눈에 띄게 표시한다. */
export const isDesignatedOff = (type: WorkdayType, source?: WorkdayItem['source']) => (
  type === 'COMPANY_HOLIDAY' && source === 'MANUAL'
);

/** 달력 글자색: 법정·대체공휴일, 직접 지정한 휴무일, 일요일은 red, 토요일은 blue. */
export function dayColor(date: string, type: WorkdayType, source?: WorkdayItem['source']): 'red' | 'blue' | null {
  if (type === 'PUBLIC_HOLIDAY' || type === 'SUBSTITUTE_HOLIDAY' || isDesignatedOff(type, source)) return 'red';
  const weekday = new Date(`${date}T00:00:00`).getDay();
  if (weekday === 0) return 'red';
  if (weekday === 6) return 'blue';
  return null;
}

export function applyChanges(items: WorkdayItem[], changes: Record<string, WorkdayItem>): WorkdayItem[] {
  return items.map((item) => changes[item.workdayDate] ?? item);
}

const inMonth = (item: WorkdayItem, month: string) => item.workdayDate.startsWith(month);

export function summarizeMonth(items: WorkdayItem[], month: string) {
  const rows = items.filter((item) => inMonth(item, month));
  const offDays = rows.filter((item) => isOffType(item.dayType)).length;
  return { workDays: rows.length - offDays, offDays };
}

/** 우측 목록: 특근과, 주간 휴무 패턴이 아닌 휴무(공휴일·직접 지정). */
export function specialDays(items: WorkdayItem[], month: string): WorkdayItem[] {
  return items.filter((item) => inMonth(item, month) && (
    item.dayType === 'SPECIAL_WORK' || (isOffType(item.dayType) && item.source !== 'PATTERN')
  ));
}

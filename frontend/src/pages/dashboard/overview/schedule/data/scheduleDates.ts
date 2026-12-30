import type { ScheduleScope } from '../types/schedule';

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const SCOPES: { code: ScheduleScope; label: string; color: string; guide: string }[] = [
  { code: 'PERSONAL', label: '개인', color: '#1d4ed8', guide: '나만 볼 수 있습니다.' },
  { code: 'COMPANY', label: '전사', color: '#c2410c', guide: '회사의 모든 사용자에게 보입니다.' },
  { code: 'SHARED', label: '공유', color: '#7c3aed', guide: '나와 선택한 사용자만 볼 수 있습니다.' },
];
/** 일정 구분이 아니라 할 일의 기한을 함께 보여 주는 표시 구분. */
export const TODO_SCOPE = { code: 'TODO' as const, label: '할 일', color: '#0f766e' };
export const scopeOf = (code: ScheduleScope) => SCOPES.find((scope) => scope.code === code)!;

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const parts = (month: string) => month.split('-').map(Number) as [number, number];

/** yyyy-MM 달력에 보이는 날짜(일요일 시작, 주 단위). */
export function monthGrid(month: string): string[] {
  const [year, value] = parts(month);
  const lead = new Date(year, value - 1, 1).getDay();
  const length = Math.ceil((lead + new Date(year, value, 0).getDate()) / 7) * 7;
  return Array.from({ length }, (_, index) => dateKey(new Date(year, value - 1, 1 - lead + index)));
}

export function shiftMonth(month: string, offset: number) {
  const [year, value] = parts(month);
  return dateKey(new Date(year, value - 1 + offset, 1)).slice(0, 7);
}

export const weekdayOf = (date: string) => WEEKDAYS[new Date(`${date}T00:00:00`).getDay()];

export const timeText = (start: string | null, end: string | null) => (start ? `${start} ~ ${end}` : '종일');

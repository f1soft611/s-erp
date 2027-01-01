import dayjs from 'dayjs';
import type { WorkspaceGanttItem } from '../types/workspace.types';

export const GANTT_DAYS = 42;
export const GANTT_STEP = 14;
const FORMAT = 'YYYY-MM-DD';

/** 처음 위치: 지난주 월요일부터. */
export function defaultGanttStart(now: Date = new Date()): string {
  const base = dayjs(now).subtract(7, 'day');
  return base.subtract((base.day() + 6) % 7, 'day').format(FORMAT);
}

export const shiftDate = (date: string, days: number) => dayjs(date).add(days, 'day').format(FORMAT);

export type GanttDay = { date: string; day: number; weekday: string; month: string; weekend: 'sat' | 'sun' | null };

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function ganttDays(start: string, count = GANTT_DAYS): GanttDay[] {
  return Array.from({ length: count }, (_, index) => {
    const value = dayjs(start).add(index, 'day');
    const weekday = value.day();
    return {
      date: value.format(FORMAT),
      day: value.date(),
      weekday: WEEKDAYS[weekday],
      month: value.format('YYYY년 M월'),
      weekend: weekday === 0 ? 'sun' : weekday === 6 ? 'sat' : null,
    };
  });
}

export type GanttBar = {
  left: number;
  span: number;
  /** 보이는 막대 안에서 진한 색이 차지하는 비율(0~1). */
  filled: number;
  cutLeft: boolean;
  cutRight: boolean;
  from: string;
  to: string;
  progress: number | null;
};

/** 보이는 기간 안의 막대 위치. 날짜가 하나면 하루, 거꾸로면 이른 날부터 늦은 날까지. */
export function ganttBar(item: WorkspaceGanttItem, start: string, count = GANTT_DAYS): GanttBar | null {
  const first = item.startDate || item.endDate;
  const second = item.endDate || item.startDate;
  if (!first || !second) return null;
  const [from, to] = first <= second ? [first, second] : [second, first];
  const begin = dayjs(from).diff(dayjs(start), 'day');
  const end = dayjs(to).diff(dayjs(start), 'day');
  if (Number.isNaN(begin) || Number.isNaN(end) || end < 0 || begin >= count) return null;
  const left = Math.max(begin, 0);
  const span = Math.min(end, count - 1) - left + 1;
  const raw = item.progress === '' || item.progress == null ? null : Number(item.progress);
  const progress = raw === null || Number.isNaN(raw) ? null : Math.min(100, Math.max(0, raw));
  // 진행률은 전체 기간 기준이므로, 잘린 앞부분만큼 빼고 계산한다.
  const total = end - begin + 1;
  const done = progress === null ? 0 : (total * progress) / 100;
  const filled = Math.min(1, Math.max(0, (done - (left - begin)) / span));
  return { left, span, filled, cutLeft: begin < 0, cutRight: end >= count, from, to, progress };
}

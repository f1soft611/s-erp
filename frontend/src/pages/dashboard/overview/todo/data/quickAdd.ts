import dayjs, { type Dayjs } from 'dayjs';
import { REPEAT_LABEL, REPEATS, type TodoPriority, type TodoRepeat } from '../types/todo';

export type QuickToken = { index: number; kind: 'date' | 'list' | 'label' | 'priority' | 'schedule' | 'repeat' | 'remind'; text: string };
export type QuickAdd = {
  title: string;
  dueDate: string | null;
  listName: string | null;
  labelNames: string[];
  priority: TodoPriority | null;
  showSchedule: boolean;
  repeatType: TodoRepeat | null;
  remindTime: string | null;
  tokens: QuickToken[];
};

/** dayjs의 day()와 같은 순서(일요일 0). */
const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const format = (date: Dayjs) => date.format('YYYY-MM-DD');

/** 올해에 없거나 지난 날짜면 내년. 달력에 없는 날짜는 null. */
function monthDay(today: Dayjs, month: number, day: number): string | null {
  for (const year of [today.year(), today.year() + 1]) {
    const date = dayjs(new Date(year, month - 1, day));
    if (date.month() === month - 1 && date.date() === day && !date.isBefore(today, 'day')) return format(date);
  }
  return null;
}

/** 오늘부터 그 날짜가 있는 첫 달. "매월 25일"의 첫 기한. */
function dayOfMonth(today: Dayjs, day: number): string | null {
  for (let ahead = 0; ahead < 3; ahead += 1) {
    const date = dayjs(new Date(today.year(), today.month() + ahead, day));
    if (date.date() === day && !date.isBefore(today, 'day')) return format(date);
  }
  return null;
}

/** words[i]에서 시작하는 날짜 표현과 사용한 낱말 수. */
function readDate(words: string[], i: number, today: Dayjs): { date: string; size: number } | null {
  const word = words[i];
  const next = words[i + 1] ?? '';
  const offset = ['오늘', '내일', '모레'].indexOf(word);
  if (offset >= 0) return { date: format(today.add(offset, 'day')), size: 1 };
  if (word === '다음주' && WEEKDAYS.includes(next)) {
    const monday = today.subtract((today.day() + 6) % 7, 'day').add(7, 'day');
    return { date: format(monday.add((WEEKDAYS.indexOf(next) + 6) % 7, 'day')), size: 2 };
  }
  if (WEEKDAYS.includes(word)) {
    return { date: format(today.add((WEEKDAYS.indexOf(word) - today.day() + 7) % 7, 'day')), size: 1 };
  }
  const later = /^(\d{1,4})일$/.exec(word);
  if (later && next === '후') return { date: format(today.add(Number(later[1]), 'day')), size: 2 };
  const korean = /^(\d{1,2})월$/.exec(word);
  const koreanDay = /^(\d{1,2})일$/.exec(next);
  if (korean && koreanDay) {
    const date = monthDay(today, Number(korean[1]), Number(koreanDay[1]));
    return date ? { date, size: 2 } : null;
  }
  const slash = /^(\d{1,2})\/(\d{1,2})$/.exec(word);
  if (slash) {
    const date = monthDay(today, Number(slash[1]), Number(slash[2]));
    return date ? { date, size: 1 } : null;
  }
  return null;
}

type Found = QuickToken & { size: number; value: string };

/** 공백으로 떨어진 낱말만 인식한다. ignored는 인식을 해제한 낱말 순번이다. */
export function parseQuickAdd(text: string, today: string, ignored: ReadonlySet<number>): QuickAdd {
  const words = text.split(/\s+/).filter(Boolean);
  const base = dayjs(today);
  const found: Found[] = [];
  for (let i = 0; i < words.length; i += 1) {
    if (ignored.has(i)) continue;
    const word = words[i];
    const monthly = words[i - 1] === '매월' && !ignored.has(i - 1) ? /^(\d{1,2})일$/.exec(word) : null;
    const monthlyDate = monthly ? dayOfMonth(base, Number(monthly[1])) : null;
    const date = monthlyDate ? { date: monthlyDate, size: 1 } : readDate(words, i, base);
    const remind = /^!([01]?\d|2[0-3]):([0-5]\d)$/.exec(word);
    const repeat = REPEATS.find((type) => REPEAT_LABEL[type] === word);
    if (remind) {
      found.push({ index: i, kind: 'remind', size: 1, value: `${remind[1].padStart(2, '0')}:${remind[2]}`, text: word });
    } else if (repeat) {
      found.push({ index: i, kind: 'repeat', size: 1, value: repeat, text: word });
    } else if (date) {
      found.push({ index: i, kind: 'date', size: date.size, value: date.date, text: words.slice(i, i + date.size).join(' ') });
      i += date.size - 1;
    } else if (/^[#@].+/.test(word)) {
      found.push({ index: i, kind: word.startsWith('#') ? 'list' : 'label', size: 1, value: word.slice(1), text: word });
    } else if (word === '*일정') {
      found.push({ index: i, kind: 'schedule', size: 1, value: 'Y', text: word });
    } else if (/^p[1-4]$/i.test(word)) {
      found.push({ index: i, kind: 'priority', size: 1, value: word.slice(1), text: word });
    }
  }
  // 라벨 말고는 마지막 것만 쓰고 앞의 것은 제목에 남긴다.
  const used = found.filter((item, at) => item.kind === 'label' || !found.slice(at + 1).some((other) => other.kind === item.kind));
  const taken = new Set(used.flatMap((item) => Array.from({ length: item.size }, (_, n) => item.index + n)));
  const value = (kind: QuickToken['kind']) => used.find((item) => item.kind === kind)?.value ?? null;
  const priority = value('priority');
  return {
    title: words.filter((_, i) => !taken.has(i)).join(' '),
    dueDate: value('date'),
    listName: value('list'),
    labelNames: used.filter((item) => item.kind === 'label').map((item) => item.value),
    priority: priority === null ? null : Number(priority) as TodoPriority,
    showSchedule: value('schedule') !== null,
    repeatType: value('repeat') as TodoRepeat | null,
    remindTime: value('remind'),
    tokens: used.map(({ index, kind, text: word }) => ({ index, kind, text: word })),
  };
}

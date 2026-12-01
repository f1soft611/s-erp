import { normalizeDateInput } from '../../../../../shared/components/f1-grid/editing/dateInput';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { localDate } from './accessHistoryFormat';

export const HISTORY_MAX_RANGE_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 8자리 붙여쓰기(yyyyMMdd)는 상세 검색 패널과 같게 yyyy-MM-dd 로 바꾼다. 실제 없는 날짜는 원문을 유지해 검증에서 걸러진다. */
const normalizeCompactDate = (raw: string) => {
  const text = raw.trim();
  return /^[0-9]{8}$/.test(text) ? normalizeDateInput(text) || text : text;
};

export const periodOf = (value: PageSearchFieldValue | undefined) => ({
  from: value && typeof value === 'object' ? normalizeCompactDate(value.from ?? '') : '',
  to: value && typeof value === 'object' ? normalizeCompactDate(value.to ?? '') : '',
});

/** yyyy-MM-dd 형식이며 실제로 존재하는 날짜인지 확인한다. */
function isIsoDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

/** 조회 기간 검증 문구 목록. 비어 있으면 통과다(필수, 날짜 형식, 순서, 최대 31일). */
export function validatePeriod(value: PageSearchFieldValue | undefined): string[] {
  const { from, to } = periodOf(value);
  if (!from || !to) return ['조회 기간의 시작일과 종료일을 모두 입력해 주세요.'];
  if (!isIsoDate(from) || !isIsoDate(to)) return ['조회 기간은 yyyy-MM-dd 형식의 올바른 날짜로 입력해 주세요.'];
  const days = (Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / DAY_MS;
  if (days < 0) return ['조회 기간의 시작일은 종료일보다 늦을 수 없습니다.'];
  if (days + 1 > HISTORY_MAX_RANGE_DAYS) return [`조회 기간은 최대 ${HISTORY_MAX_RANGE_DAYS}일까지 선택할 수 있습니다.`];
  return [];
}

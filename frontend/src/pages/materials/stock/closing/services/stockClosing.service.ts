import { apiDelete, apiGet, apiPost } from '../../../../../shared/services/apiClient';
import type { StockClosingRow, StockClosingState, StockClosingType } from '../types/stockClosing.types';

const CLOSING_PATH = '/api/v1/materials/stock-closings';

export const STOCK_CLOSING_TYPE_LABELS: Record<StockClosingType, string> = {
  day: '일마감',
  month: '월마감',
  year: '년마감',
};

export const STOCK_CLOSING_INPUT_LABELS: Record<StockClosingType, string> = {
  day: '마감일',
  month: '마감월',
  year: '마감년도',
};

function normalizeType(value: unknown): StockClosingType {
  return value === 'day' || value === 'year' ? value : 'month';
}

/**
 * 입력 값에서 제한 기준일(포함, YYYY-MM-DD)을 계산한다. 서버 계산과 같은 규칙의 미리보기용이며 확정은 서버가 한다.
 * 형식이 맞지 않거나 없는 날짜면 null.
 */
export function computeClosingDate(type: StockClosingType, value: string): string | null {
  const text = value.trim();
  if (type === 'day') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    const valid =
      date.getUTCFullYear() === Number(match[1]) &&
      date.getUTCMonth() === Number(match[2]) - 1 &&
      date.getUTCDate() === Number(match[3]);
    return valid ? text : null;
  }
  if (type === 'year') {
    return /^\d{4}$/.test(text) ? `${text}-12-31` : null;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const lastDay = new Date(Date.UTC(Number(match[1]), month, 0)).getUTCDate();
  return `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`;
}

/** 마감 이력 구분 표시. */
export function stockClosingActionLabel(row: Pick<StockClosingRow, 'actionType'>): string {
  return row.actionType === 'RELEASE' ? '마감 해제' : '마감 지정';
}

export async function fetchStockClosing(): Promise<StockClosingState> {
  const response = await apiGet<{
    closingType?: unknown;
    current?: StockClosingRow | null;
    resultList?: StockClosingRow[];
  }>(CLOSING_PATH);
  return {
    closingType: normalizeType(response?.closingType),
    current: response?.current ?? null,
    history: response?.resultList ?? [],
  };
}

export async function saveStockClosing(closingValue: string, remark: string): Promise<void> {
  await apiPost(CLOSING_PATH, { closingValue: closingValue.trim(), remark: remark.trim() });
}

export async function releaseStockClosing(): Promise<void> {
  await apiDelete(CLOSING_PATH);
}

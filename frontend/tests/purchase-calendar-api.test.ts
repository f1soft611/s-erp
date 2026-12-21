import { describe, expect, it } from 'vitest';
import {
  defaultPurchaseCalendarFilters, PURCHASE_CALENDAR_MAX_DAYS, validatePurchaseCalendarFilters,
} from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

describe('purchaseCalendar.service', () => {
  it('기본 필터는 이번 달 1일을 포함하는 전체 격자를 조회 기간으로 잡는다', () => {
    const filters = defaultPurchaseCalendarFilters(new Date(2026, 11, 18)); // 2026-12-18
    expect(filters.startDate <= '2026-12-01').toBe(true);
    expect(filters.endDate >= '2026-12-31').toBe(true);
    expect(filters.progressFilter).toBe('');
  });

  it('시작일이 종료일보다 늦으면 오류 문구를 돌려준다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-12-20', endDate: '2026-12-01' };
    expect(validatePurchaseCalendarFilters(filters)).toMatch(/확인/);
  });

  it(`조회 기간이 ${PURCHASE_CALENDAR_MAX_DAYS}일을 넘으면 오류 문구를 돌려준다`, () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-01-01', endDate: '2026-12-31' };
    expect(validatePurchaseCalendarFilters(filters)).toMatch(new RegExp(`${PURCHASE_CALENDAR_MAX_DAYS}일`));
  });

  it('정상 범위는 오류가 없다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-12-01', endDate: '2026-12-31' };
    expect(validatePurchaseCalendarFilters(filters)).toBeNull();
  });
});

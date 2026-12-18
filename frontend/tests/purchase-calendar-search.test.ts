import { describe, expect, it } from 'vitest';
import {
  filtersToSearchValues, PURCHASE_CALENDAR_SEARCH_FIELDS, searchValuesToFilters,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarSearch';
import { defaultPurchaseCalendarFilters } from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

describe('purchaseCalendarSearch', () => {
  it('필드 목록에 진행상태 select가 있고 5개 선택지(전체 포함)를 가진다', () => {
    const progressField = PURCHASE_CALENDAR_SEARCH_FIELDS.find((f) => f.field === 'progressFilter');
    expect(progressField?.type).toBe('select');
    expect(progressField?.options?.map((o) => o.value)).toEqual(['', 'RECEIVED', 'INSPECT_WAITING', 'LATE', 'CLOSING_PENDING']);
  });

  it('filtersToSearchValues -> searchValuesToFilters 왕복은 원래 값을 보존한다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), supplierKeyword: '거래처', itemKeyword: '품목', orderNo: 'PO-1', progressFilter: 'LATE' as const };
    const values = filtersToSearchValues(filters);
    const back = searchValuesToFilters(values);
    expect(back.supplierKeyword).toBe('거래처');
    expect(back.itemKeyword).toBe('품목');
    expect(back.orderNo).toBe('PO-1');
    expect(back.progressFilter).toBe('LATE');
    expect(back.startDate).toBe(filters.startDate);
    expect(back.endDate).toBe(filters.endDate);
  });
});

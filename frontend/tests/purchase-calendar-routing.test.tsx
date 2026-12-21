import { describe, expect, it } from 'vitest';
import { pageContentMap } from '../src/pages/dashboard/services/dashboardData';

describe('구매 종합캘린더 대시보드 라우팅', () => {
  it('pageContentMap에 purchase-calendar 키가 있고 calendar(영업) 키와 다른 제목을 쓴다', () => {
    expect(pageContentMap['purchase-calendar']).toBeDefined();
    expect(pageContentMap['purchase-calendar'].title).toBe('구매 종합캘린더');
    expect(pageContentMap['purchase-calendar'].title).not.toBe(pageContentMap.calendar?.title);
  });
});

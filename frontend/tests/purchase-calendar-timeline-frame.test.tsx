import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarTimelineFrame } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarTimelineFrame';

describe('PurchaseCalendarTimelineFrame', () => {
  it('코너 라벨과 날짜 열 머리글을 보여준다', () => {
    render(
      <PurchaseCalendarTimelineFrame events={[]} startDate="2026-12-10" endDate="2026-12-12" cornerLabel="구매처 (발주건수 / 수량)">
        {() => null}
      </PurchaseCalendarTimelineFrame>,
    );
    expect(screen.getByText('구매처 (발주건수 / 수량)')).toBeInTheDocument();
    expect(screen.getByText('12-10 목')).toBeInTheDocument();
  });

  it('children에 날짜 목록을 넘겨준다', () => {
    const renderRows = vi.fn().mockReturnValue(null);
    render(
      <PurchaseCalendarTimelineFrame events={[]} startDate="2026-12-10" endDate="2026-12-11" cornerLabel="코너">
        {renderRows}
      </PurchaseCalendarTimelineFrame>,
    );
    expect(renderRows).toHaveBeenCalledWith(['2026-12-10', '2026-12-11']);
  });
});

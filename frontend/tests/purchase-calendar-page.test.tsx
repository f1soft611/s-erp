import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/components/PageSearchArea', () => ({
  PageSearchArea: (props: { searchField?: React.ReactNode; onDefaultSearch?: () => void }) => (
    <div>
      {props.searchField}
      <button onClick={() => props.onDefaultSearch?.()}>빠른 검색</button>
    </div>
  ),
}));

import { PurchaseCalendarPage } from '../src/pages/materials/purchase-calendar/PurchaseCalendarPage';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';
import type { PurchaseCalendarResult } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

afterEach(() => { vi.restoreAllMocks(); });

const baseProps = {
  selectedModule: { id: 'materials', tree: [] } as never,
  currentMenuName: '구매 종합캘린더',
  content: { description: '설명' } as never,
  breadcrumbItems: ['구매자재관리', '구매 종합캘린더'],
};

describe('PurchaseCalendarPage', () => {
  it('요약카드와 탭 3개(달력/구매처별/품목별)를 보여준다', async () => {
    vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({
      events: [], summary: { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 },
    });

    render(<PurchaseCalendarPage {...baseProps} />);

    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '달력' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '구매처별 타임라인' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '품목별 타임라인' })).toBeInTheDocument();
  });

  function summaryResult(totalOrders: number): PurchaseCalendarResult {
    return { events: [], summary: { totalOrders, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 } };
  }

  it('헤더 새로고침 버튼으로 현재 검색어로 재조회하고 조회 중에는 비활성화한다', async () => {
    const fetchMock = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValueOnce(summaryResult(3));
    render(<PurchaseCalendarPage {...baseProps} />);
    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('3'));

    fireEvent.change(screen.getByRole('textbox', { name: '구매 종합캘린더 빠른 검색' }), { target: { value: ' 에프원 ' } });
    let resolveNext!: (value: PurchaseCalendarResult) => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { resolveNext = resolve; }));
    fireEvent.click(screen.getByRole('button', { name: '새로고침' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toMatchObject({ keyword: '에프원' });
    await waitFor(() => expect(screen.getByRole('button', { name: '새로고침' })).toBeDisabled());
    resolveNext(summaryResult(7));
    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('7'));
    expect(screen.getByRole('button', { name: '새로고침' })).toBeEnabled();
  });

  it('재조회 실패 시 기존 데이터를 유지하고 오류 메시지를 보여준다', async () => {
    const fetchMock = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValueOnce(summaryResult(3));
    render(<PurchaseCalendarPage {...baseProps} />);
    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('3'));

    fetchMock.mockRejectedValueOnce(new Error('재조회 실패'));
    fireEvent.click(screen.getByRole('button', { name: '새로고침' }));

    expect(await screen.findByText('재조회 실패')).toBeInTheDocument();
    expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('3');
  });
});

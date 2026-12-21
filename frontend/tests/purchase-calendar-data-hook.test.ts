import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePurchaseCalendarData } from '../src/pages/materials/purchase-calendar/hooks/usePurchaseCalendarData';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

describe('usePurchaseCalendarData', () => {
  it('마운트 시 기본 기간으로 한 번 조회한다', async () => {
    const spy = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({ events: [], summary: {
      totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0,
    } });

    const { result } = renderHook(() => usePurchaseCalendarData());

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.searchCount).toBe(1);
  });

  it('조회 실패는 error에 메시지를 남기고 loaded는 그대로 둔다', async () => {
    vi.spyOn(service, 'fetchPurchaseCalendarEvents')
      .mockResolvedValueOnce({ events: [], summary: { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 } })
      .mockRejectedValueOnce(new Error('서버 오류'));

    const { result } = renderHook(() => usePurchaseCalendarData());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    await act(async () => { await result.current.search(result.current.filters); });

    expect(result.current.error).toBe('서버 오류');
  });

  it('reset은 기본 필터로 되돌리고 다시 조회한다', async () => {
    const spy = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({ events: [], summary: {
      totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0,
    } });
    const { result } = renderHook(() => usePurchaseCalendarData());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => { result.current.select({ purchaseOrderDetailId: 1 } as never); });
    expect(result.current.selected).not.toBeNull();

    await act(async () => { result.current.reset(); });

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    expect(result.current.selected).toBeNull();
  });
});

// frontend/tests/purchase-calendar-stock-section.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarStockSection } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

describe('PurchaseCalendarStockSection', () => {
  it('현재고 합계와 창고별 재고, 최근 입출고, 미입고 발주를 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockResolvedValue({
      materialId: 1, onhandQty: 320,
      warehouses: [{ warehouseName: '1창고', stockQty: 200 }, { warehouseName: '2창고', stockQty: 120 }],
      recentReceipts: [{ postingDt: '2026-12-10', qty: 150, sourceNo: 'PO-20261210-0003' }],
      recentOutbound: [{ postingDt: '2026-12-12', qty: 50, sourceNo: 'OUT-20261212-0001' }],
      incoming: [{ orderNo: 'PO-20261215-0005', deliveryDt: '2026-12-20', orderQty: 200, receivedQty: 100, remainingQty: 100 }],
    });

    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);

    await waitFor(() => expect(screen.getByText('320')).toBeInTheDocument());
    expect(screen.getByText('1창고')).toBeInTheDocument();
    expect(screen.getByText('PO-20261210-0003')).toBeInTheDocument();
    expect(screen.getByText('OUT-20261212-0001')).toBeInTheDocument();
    expect(screen.getByText('PO-20261215-0005')).toBeInTheDocument();
  });

  it('조회 실패는 다시 시도 버튼을 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockRejectedValueOnce(new Error('재고 조회 실패'));
    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);
    await waitFor(() => expect(screen.getByText('재고 조회 실패')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

// frontend/tests/purchase-calendar-stock-section.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarStockSection } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

describe('PurchaseCalendarStockSection', () => {
  it('현재고 합계와 창고별 재고를 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockResolvedValue({
      materialId: 1, onhandQty: 320,
      warehouses: [{ warehouseName: '1창고', stockQty: 200 }, { warehouseName: '2창고', stockQty: 120 }],
    });

    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);

    await waitFor(() => expect(screen.getByText('320')).toBeInTheDocument());
    expect(screen.getByText('1창고')).toBeInTheDocument();
    expect(screen.getByText('2창고')).toBeInTheDocument();
  });

  it('조회 실패는 다시 시도 버튼을 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockRejectedValueOnce(new Error('재고 조회 실패'));
    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);
    await waitFor(() => expect(screen.getByText('재고 조회 실패')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

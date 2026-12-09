import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { StockClosingHistoryTable } from '../src/pages/stock/closing/components/StockClosingHistoryTable';
import type { StockClosingRow } from '../src/pages/stock/closing/types/stockClosing.types';

describe('재고입출마감 이력 F1-Grid', () => {
  it('shows the processor display name in a read-only labeled grid', async () => {
    const row: StockClosingRow = {
      closingId: 1,
      actionType: 'CLOSE',
      closingType: 'month',
      closingValue: '2026-12',
      closingDt: '2026-12-31',
      remark: '월말 마감',
      createdBy: 'admin',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
    };
    render(<StockClosingHistoryTable rows={[row]} />);

    expect(await screen.findByText('홍길동')).toBeInTheDocument();
    expect(screen.getByLabelText('재고마감 이력')).toBeInTheDocument();
    expect(screen.queryByText('admin')).not.toBeInTheDocument();
  });
});

import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalesOrderDetailGrid } from '../src/pages/sales/order/create/components/SalesOrderDetailGrid';
import { createSalesOrderDetailRow, type SalesOrderDetailRow } from '../src/pages/sales/order/create/data/salesOrderDetail';
import { buildSalesOrderCreatePayload } from '../src/pages/sales/order/create/services/salesOrder.service';
import type { F1GridRef } from '../src/shared/components/f1-grid';

describe('수주 상세 납기일 일괄 입력', () => {
  it('선택된 여러 행에만 납기일을 반영한다', () => {
    const ref = createRef<F1GridRef<SalesOrderDetailRow>>();
    const rows = ['1', '2', '3'].map((rowId) => ({
      ...createSalesOrderDetailRow('2026-12-10'), rowId, materialId: 1,
    }));
    render(<SalesOrderDetailGrid gridRef={ref} rows={rows}
      onChangesChange={vi.fn()} onSelectionChange={vi.fn()} onOpenMaterialPicker={vi.fn()}
      deliveryDate="2026-12-10" progressStatusOptions={[]} onCalculationError={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('1 행 선택').querySelector('input')!);
    fireEvent.click(screen.getByLabelText('2 행 선택').querySelector('input')!);
    expect(ref.current?.getSelectedRowIds()).toEqual(['1', '2']);
    fireEvent.click(screen.getByRole('button', { name: '납기일 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('납기일'), { target: { value: '2026-12-25' } });
    fireEvent.blur(within(dialog).getByLabelText('납기일'));
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows().map((row) => row.deliveryDt)).toEqual([
      '2026-12-25', '2026-12-25', '2026-12-10',
    ]);
    const payload = buildSalesOrderCreatePayload({
      customerId: 1, salesDestinationId: 1, billingCustomerId: 1, orderDt: '2026-12-09',
      deliveryDt: '2026-12-10', quotNo: '', deliveryPlace: '', deliveryMethod: '',
      receiptMethod: 'EMAIL', orderType: 'NORMAL', taxType: 'TAXABLE', vatIncludedAt: 'N',
      remark: '', details: ref.current!.getRows(),
    });
    expect(payload.deliveryDt).toBe('2026-12-10');
    expect(payload.details.map((detail) => detail.deliveryDt)).toEqual(['2026-12-25', '2026-12-25', '2026-12-10']);
  });

  it('잘못된 날짜는 행에 반영하지 않는다', () => {
    const ref = createRef<F1GridRef<SalesOrderDetailRow>>();
    const rows = [{ ...createSalesOrderDetailRow('2026-12-10'), rowId: '1' }];
    render(<SalesOrderDetailGrid gridRef={ref} rows={rows}
      onChangesChange={vi.fn()} onSelectionChange={vi.fn()} onOpenMaterialPicker={vi.fn()}
      deliveryDate="2026-12-10" progressStatusOptions={[]} onCalculationError={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('1 행 선택').querySelector('input')!);
    fireEvent.click(screen.getByRole('button', { name: '납기일 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('납기일'), { target: { value: '2026-99-99' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows()[0].deliveryDt).toBe('2026-12-10');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('올바른 납기일');
  });

  it('일괄 입력 창을 연 후 읽기 전용이 되면 반영하지 않는다', () => {
    const ref = createRef<F1GridRef<SalesOrderDetailRow>>();
    const rows = [{ ...createSalesOrderDetailRow('2026-12-10'), rowId: '1' }];
    const props = { gridRef: ref, rows, onChangesChange: vi.fn(), onSelectionChange: vi.fn(),
      onOpenMaterialPicker: vi.fn(), deliveryDate: '2026-12-10', progressStatusOptions: [], onCalculationError: vi.fn() };
    const { rerender } = render(<SalesOrderDetailGrid {...props} />);
    fireEvent.click(screen.getByLabelText('1 행 선택').querySelector('input')!);
    fireEvent.click(screen.getByRole('button', { name: '납기일 컬럼 메뉴' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '일괄 입력' }));
    const dialog = screen.getByRole('dialog', { name: '일괄 입력' });
    fireEvent.change(within(dialog).getByLabelText('납기일'), { target: { value: '2026-12-25' } });
    rerender(<SalesOrderDetailGrid {...props} disabled />);
    fireEvent.click(within(dialog).getByRole('button', { name: '적용' }));
    expect(ref.current?.getRows()[0].deliveryDt).toBe('2026-12-10');
  });
});

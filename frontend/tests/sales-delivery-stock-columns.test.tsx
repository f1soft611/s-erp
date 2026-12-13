import { render } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { DeliveryDetailGrid } from '../src/pages/sales/shipment/delivery/create/components/DeliveryDetailGrid';
import type { F1GridColumn, F1GridRef } from '../src/shared/components/f1-grid';
import type { DeliveryRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

const captured: { columns?: F1GridColumn<DeliveryRow>[] } = {};
vi.mock('../src/shared/components/f1-grid', async (original) => ({
  ...await original<object>(),
  F1Grid: (props: { columns: F1GridColumn<DeliveryRow>[] }) => { captured.columns = props.columns; return null; },
}));

it('aligns the stock columns: warehouse centered like code columns, available as quantity, LOT chip centered in header and cells', () => {
  render(<DeliveryDetailGrid rows={[]} gridRef={createRef<F1GridRef<DeliveryRow>>()} disabled={false} source={false}
    onChanges={vi.fn()} onSelection={vi.fn()} onMaterial={vi.fn()}
    stock={{ entries: {}, warehouseOptions: [], showAvailable: true, canEditWarehouse: () => true,
      chipReadOnly: () => false, onOpenLot: vi.fn() }} />);
  const column = (field: string) => captured.columns?.find((item) => item.field === field);
  expect(column('materialName')?.align).toBe('left');
  expect(column('warehouseId')).toMatchObject({ align: 'center' });
  expect(column('materialCode')?.align).toBe('center');
  expect(column('warehouseId')?.headerAlign).toBeUndefined();
  expect(column('availableQty')).toMatchObject({ align: 'right' });
  expect(column('stockLot')).toMatchObject({ align: 'center', headerAlign: 'center' });
});

it('tints PENDING and shortage rows on every column without dropping a column own cell style', () => {
  render(<DeliveryDetailGrid rows={[]} gridRef={createRef<F1GridRef<DeliveryRow>>()} disabled={false} source={false}
    onChanges={vi.fn()} onSelection={vi.fn()} onMaterial={vi.fn()}
    stock={{ entries: { short: { allocations: [], shortageQty: '5', manualLot: false, availableQty: null, loading: false, pending: false } },
      warehouseOptions: [], showAvailable: true, canEditWarehouse: () => true, chipReadOnly: () => false, onOpenLot: vi.fn() }} />);
  const columns = captured.columns ?? [];
  expect(columns.length).toBeGreaterThan(0);
  const style = (column: F1GridColumn<DeliveryRow>, row: Partial<DeliveryRow>) => column.getCellStyle?.({ row } as never);
  columns.forEach((column) => {
    expect(style(column, { rowId: 'ok', stockStatus: 'APPLIED' }), column.field).toBeUndefined();
    expect(style(column, { rowId: 'ok', stockStatus: 'PENDING' }), column.field).toMatchObject({ backgroundColor: expect.any(String) });
    expect(style(column, { rowId: 'short', stockStatus: 'APPLIED' }), column.field).toMatchObject({ backgroundColor: expect.any(String) });
  });
});

it('renders an empty unit price cell as empty (not 0), while a typed 0 still shows as a formatted 0', () => {
  render(<DeliveryDetailGrid rows={[]} gridRef={createRef<F1GridRef<DeliveryRow>>()} disabled={false} source={false}
    onChanges={vi.fn()} onSelection={vi.fn()} onMaterial={vi.fn()} />);
  const column = captured.columns?.find((item) => item.field === 'unitPrice') as F1GridColumn<DeliveryRow>;
  const cell = (value: unknown) => column.renderCell?.({ value, column, row: {} as DeliveryRow, rowId: 'r', field: 'unitPrice', rowIndex: 0 });
  expect(cell('')).toBe('');
  expect(cell(null)).toBe('');
  expect(cell(undefined)).toBe('');
  expect(cell('0')).toMatch(/^0(\.0+)?$/);
  expect(cell(0)).toMatch(/^0(\.0+)?$/);
  expect(cell('1500.5')).toContain('1,500');
});

it('passes the manual-assignment flag of the row entry to the LOT chip so manual rows are not labelled FEFO', () => {
  const entry = (manualLot: boolean) => ({ allocations: [{ locationCode: '', lotId: 1, qty: '5' }], shortageQty: '0', manualLot, availableQty: null, loading: false, pending: false });
  render(<DeliveryDetailGrid rows={[]} gridRef={createRef<F1GridRef<DeliveryRow>>()} disabled={false} source={false}
    onChanges={vi.fn()} onSelection={vi.fn()} onMaterial={vi.fn()}
    stock={{ entries: { auto: entry(false), hand: entry(true) }, warehouseOptions: [], showAvailable: false, canEditWarehouse: () => true,
      chipReadOnly: () => false, onOpenLot: vi.fn() }} />);
  const column = captured.columns?.find((item) => item.field === 'stockLot') as F1GridColumn<DeliveryRow>;
  const chipProps = (rowId: string) => (column.renderCell?.({ value: undefined, column, row: { rowId } as DeliveryRow, rowId, field: 'stockLot', rowIndex: 0 }) as { props: { manual: boolean } }).props;
  expect(chipProps('auto').manual).toBe(false);
  expect(chipProps('hand').manual).toBe(true);
});

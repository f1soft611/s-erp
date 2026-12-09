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

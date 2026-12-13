import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useDeliveryWarehouses } from '../src/pages/sales/shipment/delivery/create/hooks/useDeliveryWarehouses';
import { fetchWarehouses } from '../src/shared/services/warehouseQuery.service';
import { getStoredAuth } from '../src/shared/services/authService';
import type { WarehouseRow } from '../src/shared/types/warehouse';

vi.mock('../src/shared/services/warehouseQuery.service', async (original) => ({
  ...await original<object>(), fetchWarehouses: vi.fn(),
}));
vi.mock('../src/shared/services/authService', async (original) => ({
  ...await original<object>(), getStoredAuth: vi.fn(),
}));

const row = (warehouseId: number, warehouseName: string, warehouseType: string) => ({ warehouseId, warehouseName, warehouseType }) as WarehouseRow;

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  vi.mocked(getStoredAuth).mockReturnValue({ userId: 'u1', tenantCode: 't1' } as ReturnType<typeof getStoredAuth>);
  // 사용자가 마지막에 쓴 창고(자재창고)가 있어도 기본값은 제품창고다.
  localStorage.setItem('s-erp:sales-delivery:last-warehouse:t1:u1', '3');
});

it('defaults the header warehouse to the product warehouse and asks only active warehouses', async () => {
  vi.mocked(fetchWarehouses).mockResolvedValue([row(3, '자재창고', 'MATERIALS'), row(1, '제품창고', 'PRODUCTS'), row(2, '외부창고', 'EXTERNAL')]);
  const { result } = renderHook(() => useDeliveryWarehouses(true));
  await waitFor(() => expect(result.current.headerWarehouseId).toBe('1'));
  expect(fetchWarehouses).toHaveBeenCalledWith({ disuseAt: 'N', useAt: 'Y' });
  expect(result.current.options.map((option) => option.label)).toEqual(['자재창고', '제품창고', '외부창고']);
});

it('falls back to the last used warehouse, then the first, when there is no product warehouse', async () => {
  vi.mocked(fetchWarehouses).mockResolvedValue([row(2, '외부창고', 'EXTERNAL'), row(3, '자재창고', 'MATERIALS')]);
  const { result } = renderHook(() => useDeliveryWarehouses(true));
  await waitFor(() => expect(result.current.headerWarehouseId).toBe('3'));
  localStorage.clear();
  const second = renderHook(() => useDeliveryWarehouses(true));
  await waitFor(() => expect(second.result.current.headerWarehouseId).toBe('2'));
});

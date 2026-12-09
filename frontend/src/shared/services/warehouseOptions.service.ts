import { fetchWarehouses } from './warehouseQuery.service';
import type { SelectOption } from '../types/selectOption';

export async function fetchWarehouseOptions(): Promise<SelectOption[]> {
  const warehouses = await fetchWarehouses({ disuseAt: 'N', useAt: 'Y' });
  return warehouses.map((warehouse) => ({
    value: String(warehouse.warehouseId),
    label: warehouse.warehouseName,
  }));
}

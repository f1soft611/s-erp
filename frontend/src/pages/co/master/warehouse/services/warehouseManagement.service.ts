import { apiPost, apiPut } from '../../../../../shared/services/apiClient';
import { GridSaveReconciliationError, resolveSavedGridRows, type F1GridSavedRow } from '../../../../../shared/components/f1-grid';
import { normalizeWarehouseRow } from '../../../../../shared/services/warehouseQuery.service';
export { fetchWarehouses, normalizeWarehouseRow } from '../../../../../shared/services/warehouseQuery.service';
import type {
  WarehouseBatchPayload,
  WarehousePayload,
  WarehouseRow,
} from '../types/warehouseManagement.types';

type ApiRow = Record<string, unknown>;

function isApiRow(value: unknown): value is ApiRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function createWarehouse(
  payload: WarehousePayload,
): Promise<WarehouseRow> {
  const result = await apiPost<{ item?: unknown }>(
    '/api/v1/co/master/warehouses',
    payload,
  );
  if (!isApiRow(result.item)) {
    throw new Error('창고 저장 응답을 확인할 수 없습니다.');
  }
  return normalizeWarehouseRow(result.item);
}

export async function updateWarehouse(
  warehouseId: number,
  payload: WarehousePayload,
): Promise<WarehouseRow> {
  const result = await apiPut<{ item?: unknown }>(
    `/api/v1/co/master/warehouses/${warehouseId}`,
    payload,
  );
  if (!isApiRow(result.item)) {
    throw new Error('창고 저장 응답을 확인할 수 없습니다.');
  }
  return normalizeWarehouseRow(result.item);
}

export async function saveWarehouseRows(
  payload: WarehouseBatchPayload,
  requested: WarehouseRow[],
): Promise<F1GridSavedRow<WarehouseRow>[]> {
  const result = await apiPost<{ item?: { warehouses?: unknown; rowIdMappings?: unknown } }>(
    '/api/v1/co/master/warehouses/save-batch', payload,
  );
  try {
    const warehouses = result.item?.warehouses;
    if (!Array.isArray(warehouses) || !warehouses.every(isApiRow)) {
      throw new Error('창고 일괄 저장 응답을 확인할 수 없습니다.');
    }
    return resolveSavedGridRows(
      requested,
      warehouses.map(normalizeWarehouseRow),
      result.item?.rowIdMappings,
      'warehouseId',
    );
  } catch (cause) {
    throw new GridSaveReconciliationError(cause);
  }
}

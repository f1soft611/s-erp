import { useCallback, useEffect, useState } from 'react';
import { getStoredAuth } from '../../../../../../shared/services/authService';
import { fetchWarehouses } from '../../../../../../shared/services/warehouseQuery.service';
import type { SelectOption } from '../../../../../../shared/types/selectOption';

/** 창고구분(공통코드 WAREHOUSE_TYPE) 중 제품창고. 출하는 제품을 내보내므로 헤더 기본 출고창고로 쓴다. */
export const PRODUCT_WAREHOUSE_TYPE = 'PRODUCTS';

function storageKey(): string | null {
  const auth = getStoredAuth();
  return auth?.userId ? `s-erp:sales-delivery:last-warehouse:${auth.tenantCode ?? ''}:${auth.userId}` : null;
}

function readLastWarehouse(): string {
  const key = storageKey();
  if (!key) return '';
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeLastWarehouse(value: string) {
  const key = storageKey();
  if (!key || !value) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 저장이 막혀도 화면은 계속 동작한다.
  }
}

/**
 * 출고창고 선택지와 헤더 기본 창고. 헤더 값은 새 행에 채울 입력 편의 기본값이며 저장하지 않는다.
 * 기본값은 제품창고(창고구분 PRODUCTS, 목록 순서상 첫 번째)다. 제품창고가 없으면 사용자별 마지막 사용 창고(이 브라우저),
 * 그것도 없거나 쓸 수 없으면 첫 창고를 고른다.
 */
export function useDeliveryWarehouses(enabled: boolean) {
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [error, setError] = useState('');
  const [headerWarehouseId, setHeaderWarehouseId] = useState('');

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetchWarehouses({ disuseAt: 'N', useAt: 'Y' })
      .then((warehouses) => {
        if (!active) return;
        const loaded = warehouses.map((warehouse) => ({ value: String(warehouse.warehouseId), label: warehouse.warehouseName }));
        setOptions(loaded);
        setError('');
        const product = warehouses.find((warehouse) => warehouse.warehouseType === PRODUCT_WAREHOUSE_TYPE);
        const last = readLastWarehouse();
        setHeaderWarehouseId((current) => current
          || (product ? String(product.warehouseId)
            : loaded.some((option) => option.value === last) ? last : loaded[0]?.value ?? ''));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? `출고창고를 불러오지 못했습니다. ${cause.message}` : '출고창고를 불러오지 못했습니다.');
      });
    return () => { active = false; };
  }, [enabled]);

  const labelOf = useCallback((value: string) => options.find((option) => option.value === value)?.label ?? '', [options]);

  /** 저장에 성공하면 그 헤더 창고를 다음 등록의 기본값으로 기억한다. */
  const remember = useCallback((value: string) => writeLastWarehouse(value), []);

  return { options, error, headerWarehouseId, setHeaderWarehouseId, labelOf, remember };
}

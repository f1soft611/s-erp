import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProductionOrderStatus } from '../src/pages/pr/order/status/hooks/useProductionOrderStatus';

const services = vi.hoisted(() => ({ listPackages: vi.fn(), listBatches: vi.fn(), listMaterialSummary: vi.fn() }));
const defaults = vi.hoisted(() => ({
  values: { productionDt: { from: '2026-11-30', to: '2026-12-31' } }, loading: false, error: null,
  retry: () => undefined, initialLoad: { loading: false, error: null, hasLoaded: true },
}));
vi.mock('../src/pages/pr/order/create/services/productionOrder.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/pr/order/create/services/productionOrder.service')>()),
  ...services,
}));
vi.mock('../src/shared/hooks/usePageSearchDefaults', () => ({ usePageSearchDefaults: () => defaults }));

describe('생산지시현황 통합검색 대상 열기', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    services.listPackages.mockResolvedValue([{ productionPackageId: 40, packageNo: 'PK-40' }]);
    services.listBatches.mockResolvedValue([{ productionBatchId: 50, batchNo: 'BT-50' }]);
    services.listMaterialSummary.mockResolvedValue([]);
  });

  it('대상 생산일로 조회한 뒤 배합계획 탭에서 상세를 연다', async () => {
    const { result } = renderHook(() => useProductionOrderStatus({ kind: 'batch', id: 50, productionDt: '2026-10-05' }));
    await waitFor(() => expect(result.current.selectedBatch?.batchNo).toBe('BT-50'));
    expect(result.current.tabIndex).toBe(1);
    expect(services.listBatches).toHaveBeenCalledWith(undefined, '2026-10-05', '2026-10-05', '');
    expect(services.listPackages).toHaveBeenCalledTimes(1);
  });

  it('포장계획 상세를 연다', async () => {
    const { result } = renderHook(() => useProductionOrderStatus({ kind: 'package', id: 40, productionDt: '2026-10-05' }));
    await waitFor(() => expect(result.current.selectedPackage?.packageNo).toBe('PK-40'));
    expect(result.current.tabIndex).toBe(0);
  });

  it('조회 결과에 없으면 알려 준다', async () => {
    const { result } = renderHook(() => useProductionOrderStatus({ kind: 'batch', id: 99, productionDt: '2026-10-05' }));
    await waitFor(() => expect(result.current.error).toBe('검색한 생산 문서를 찾을 수 없습니다.'));
    expect(result.current.selectedBatchId).toBeNull();
  });
});

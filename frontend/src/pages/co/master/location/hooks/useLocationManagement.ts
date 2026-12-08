import { useCallback, useEffect, useRef, useState } from 'react';
import type { F1GridChanges } from '../../../../../shared/components/f1-grid';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { buildLocationSavePayload } from '../data/locationGridData';
import { hasGridChanges } from '../data/locationMaterialGridData';
import {
  fetchLocationWarehouses,
  fetchLocations,
  saveLocations,
} from '../services/location.service';
import type {
  LocationFilters,
  LocationRow,
  LocationSaveResult,
  LocationWarehouseOption,
} from '../types/location.types';
import { toLocationFilters, type LocationSearchSession } from '../data/locationSearch';

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/** Location 일괄 저장 결과와 요청한 삭제 건수(저장 안내 문구에 쓴다). */
export type LocationSaveOutcome = { result: LocationSaveResult; deleteRequested: number };

/**
 * Location관리 화면의 창고 목록·Location 목록 조회와 일괄 저장.
 * 처음 열 때 사용 중 창고를 불러와 세션의 창고(없으면 첫 창고)로 조회한다.
 * 저장 후에는 같은 조건으로 다시 조회해 그리드 변경 상태를 초기화한다. 성공 안내는 화면이 지정 품목 저장과 묶어 한 번 띄운다.
 */
export function useLocationManagement(initialSession: LocationSearchSession) {
  const initialSessionRef = useRef(initialSession);
  const [warehouses, setWarehouses] = useState<LocationWarehouseOption[]>([]);
  const [rows, setRows] = useState<LocationRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const loadVersion = useRef(0);
  const [hasChanges, setHasChanges] = useState(false);
  const [gridKey, setGridKey] = useState(0);
  const [appliedFilters, setAppliedFilters] = useState<LocationFilters | null>(null);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState();

  const loadRows = useCallback(async (filters: LocationFilters) => {
    const version = ++loadVersion.current;
    setLoading(true);
    start();
    setError('');
    try {
      const next = await fetchLocations(filters);
      if (version !== loadVersion.current) return false;
      setRows(next);
      setHasChanges(false);
      // 그리드를 새로 만들어 변경 상태를 비우고 선택한 Location을 다시 고른다.
      setGridKey((key) => key + 1);
      succeed();
      return true;
    } catch (cause) {
      if (version !== loadVersion.current) return false;
      fail(cause);
      setError(messageOf(cause, 'Location 목록을 불러오지 못했습니다.'));
      return false;
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [start, succeed, fail]);

  /** 창고 목록을 불러오고 세션 창고(없거나 사라졌으면 첫 창고)로 조회한다. 고른 창고 ID를 돌려준다. */
  const loadWarehouses = useCallback(async (preferredId: number | null) => {
    const version = ++loadVersion.current;
    setLoading(true);
    start();
    setError('');
    try {
      const options = await fetchLocationWarehouses();
      if (version !== loadVersion.current) return null;
      setWarehouses(options);
      const chosen = options.find((option) => option.warehouseId === preferredId) ?? options[0];
      if (!chosen) {
        setRows([]);
        setAppliedFilters(null);
        succeed();
        setLoading(false);
        setError('사용 중인 창고가 없습니다. 창고관리에서 창고를 먼저 등록해 주세요.');
        return null;
      }
      const filters = toLocationFilters({ ...initialSessionRef.current, warehouseId: chosen.warehouseId });
      if (filters) {
        setAppliedFilters(filters);
        await loadRows(filters);
      }
      return chosen.warehouseId;
    } catch (cause) {
      if (version !== loadVersion.current) return null;
      fail(cause);
      setError(messageOf(cause, '창고 목록을 불러오지 못했습니다.'));
      setLoading(false);
      return null;
    }
  }, [fail, loadRows, start, succeed]);

  const applyFilters = useCallback((filters: LocationFilters) => {
    setAppliedFilters(filters);
    void loadRows(filters);
  }, [loadRows]);

  const reload = useCallback(() => {
    if (appliedFilters) void loadRows(appliedFilters);
  }, [appliedFilters, loadRows]);

  const discardChanges = useCallback(() => {
    setHasChanges(false);
    setGridKey((key) => key + 1);
  }, []);

  const handleChangesChange = useCallback((changes: F1GridChanges<LocationRow>) => {
    setHasChanges(hasGridChanges(changes));
  }, []);

  /** 저장에 성공하면 결과를, 실패하면 오류 문구를 메시지 영역에 두고 null을 돌려준다. */
  const saveChanges = useCallback(async (
    changes: F1GridChanges<LocationRow>,
    allRows: LocationRow[],
  ): Promise<LocationSaveOutcome | null> => {
    if (savingRef.current || !appliedFilters || !hasGridChanges(changes)) return null;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const payload = buildLocationSavePayload(appliedFilters.warehouseId, changes, allRows);
      const result = await saveLocations(payload);
      // 저장은 끝났으므로 다시 조회가 실패해도 같은 변경을 또 보내지 않게 서버 결과로 먼저 바꾼다.
      setRows(result.items);
      setHasChanges(false);
      setGridKey((key) => key + 1);
      await loadRows(appliedFilters);
      return { result, deleteRequested: payload.deleted.length };
    } catch (cause) {
      setError(messageOf(cause, 'Location을 저장하지 못했습니다.'));
      return null;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [appliedFilters, loadRows]);

  useEffect(() => {
    void loadWarehouses(initialSessionRef.current.warehouseId);
    return () => { loadVersion.current += 1; };
  }, [loadWarehouses]);

  return {
    initialLoad,
    warehouses,
    rows,
    error,
    setError,
    loading,
    saving,
    hasChanges,
    gridKey,
    appliedFilters,
    applyFilters,
    reload,
    retry: () => (appliedFilters ? loadRows(appliedFilters) : loadWarehouses(initialSessionRef.current.warehouseId)),
    discardChanges,
    handleChangesChange,
    saveChanges,
  };
}

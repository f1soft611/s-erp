import { useCallback, useEffect, useMemo, useState } from 'react';
import { toPageSearchFields } from '../../../../shared/components/page-search/searchFields';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { usePageSearchDefaults } from '../../../../shared/hooks/usePageSearchDefaults';
import { usePageSessionState } from '../../../../shared/hooks/usePageSessionState';
import { useEntryState } from '../../../../shared/hooks/useEntryState';
import { createStockStatusColumns } from '../data/stockStatusColumns';
import {
  cloneStockStatusSearchValues,
  fetchStockLedger,
  fetchStockWarehouseOptions,
  isStockStatusSearchSession,
  searchStockStatus,
  defaultStockStatusPeriod,
  STOCK_STATUS_DEFAULT_NEAR_DAYS,
  STOCK_STATUS_DEFAULT_VIEW,
  toStockStatusFilters,
  type StockLedgerQuery,
} from '../services/stockStatus.service';
import type {
  StockLedgerResult,
  StockStatusFilters,
  StockStatusResult,
  StockStatusSearchSession,
  StockStatusSearchValues,
} from '../types/stockStatus.types';

const SESSION_KEY = 's-erp:page:materials-stock-status';

/** 검색어(품목)·상세검색 값과 기본값, 세션 보존을 관리한다. 기본은 LOT별·조회기간 이번 달 1일~오늘·재고 0 제외·임박 30일이다. */
export function useStockStatusSearch() {
  const [warehouseOptions, setWarehouseOptions] = useState<{ value: string; label: string }[]>([]);
  useEffect(() => {
    let active = true;
    fetchStockWarehouseOptions()
      .then((options) => {
        if (active) setWarehouseOptions(options);
      })
      .catch(() => {
        // 창고 목록을 못 불러와도 다른 조건으로 조회할 수 있다. 창고 선택만 비어 있다.
      });
    return () => {
      active = false;
    };
  }, []);
  const detailFields = useMemo(
    () => toPageSearchFields(createStockStatusColumns({ view: 'LOT', warehouseOptions })),
    [warehouseOptions],
  );
  const {
    values: loadedDefaultValues,
    loading: defaultsLoading,
    error: defaultsError,
    retry: retryDefaults,
    initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(detailFields);
  const defaultValues = useMemo<StockStatusSearchValues | null>(
    () =>
      loadedDefaultValues
        ? {
            ...loadedDefaultValues,
            groupBy: STOCK_STATUS_DEFAULT_VIEW,
            periodDt: defaultStockStatusPeriod(),
            nearDays: STOCK_STATUS_DEFAULT_NEAR_DAYS,
            includeZero: 'N',
          }
        : null,
    [loadedDefaultValues],
  );
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<StockStatusSearchSession | null>(SESSION_KEY, null, {
      version: 1,
      validate: (value): value is StockStatusSearchSession | null =>
        value === null || isStockStatusSearchSession(value),
      persistWhen: (value) => value !== null,
    });
  const [keyword, setKeyword] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<StockStatusSearchValues>(
    () => cloneStockStatusSearchValues(searchSession?.detailValues ?? {}),
  );
  const [appliedFilters, setAppliedFilters] = useState<StockStatusFilters | null>(() =>
    searchSession ? toStockStatusFilters(searchSession.keyword, searchSession.detailValues) : null,
  );

  const applySnapshot = useCallback((snapshot: StockStatusSearchSession) => {
    setSearchSession(snapshot);
    setAppliedFilters(toStockStatusFilters(snapshot.keyword, snapshot.detailValues));
  }, [setSearchSession]);

  if (defaultValues && searchSession === null) {
    const snapshot = { keyword: '', detailValues: cloneStockStatusSearchValues(defaultValues) };
    setKeyword('');
    setDetailValues(snapshot.detailValues);
    applySnapshot(snapshot);
  }

  const applySearch = useCallback((values: StockStatusSearchValues = detailValues) => {
    applySnapshot({ keyword, detailValues: cloneStockStatusSearchValues(values) });
  }, [applySnapshot, detailValues, keyword]);

  const resetSearch = useCallback(() => {
    if (!defaultValues) return;
    const snapshot = { keyword: '', detailValues: cloneStockStatusSearchValues(defaultValues) };
    setKeyword('');
    setDetailValues(snapshot.detailValues);
    applySnapshot(snapshot);
  }, [applySnapshot, defaultValues]);

  return {
    keyword,
    setKeyword,
    detailFields,
    warehouseOptions,
    detailValues,
    appliedDetailValues: searchSession?.detailValues ?? {},
    setDetailValues,
    searchAreaDefaultValues: searchSession === null ? (defaultValues ?? {}) : {},
    appliedFilters,
    defaultsInitialized: appliedFilters !== null,
    defaultsLoading,
    defaultsError,
    defaultsInitialLoad,
    retryDefaults,
    applySearch,
    resetSearch,
  };
}

const EMPTY_RESULT: StockStatusResult = { rows: [], totalCarryQty: 0, totalInQty: 0, totalOutQty: 0, totalQty: 0 };

/** 적용된 검색 조건으로 현재고를 조회한다. */
export function useStockStatusList(filters: StockStatusFilters | null) {
  const [result, setResult] = useState<StockStatusResult>(EMPTY_RESULT);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const [previousRequest, setPreviousRequest] = useState<{
    filters: typeof filters | undefined;
    retryVersion: number;
  }>({ filters: undefined, retryVersion: 0 });
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState();

  if (previousRequest.filters !== filters || previousRequest.retryVersion !== retryVersion) {
    setPreviousRequest({ filters, retryVersion });
    if (filters) {
      start();
      setHasLoaded(false);
      setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (!filters) return undefined;
    let cancelled = false;
    void searchStockStatus(filters)
      .then((loaded) => {
        if (cancelled) return;
        setResult(loaded);
        setHasLoaded(true);
        succeed();
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        fail(loadError);
        setError(loadError instanceof Error ? loadError.message : '재고현황을 조회하지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, retryVersion, start, succeed, fail]);

  const clearError = useCallback(() => setError(''), []);
  const retry = useCallback(() => setRetryVersion((version) => version + 1), []);

  return { initialLoad, rows: result.rows, totals: result, loading, hasLoaded, error, clearError, retry };
}

/** 선택한 재고(또는 합산 대상)의 수불 이력 패널 상태를 관리한다. */
export function useStockLedger() {
  // 뒤로 가기로 돌아오면 열어 둔 수불 이력을 다시 연다.
  const [query, setQuery] = useEntryState<StockLedgerQuery | null>('stock.ledger', null);
  const [result, setResult] = useState<StockLedgerResult | null>(null);
  const [loading, setLoading] = useState(query !== null);
  const [error, setError] = useState('');
  const [previousQuery, setPreviousQuery] = useState<StockLedgerQuery | null>(null);

  if (previousQuery !== query) {
    setPreviousQuery(query);
    if (query) {
      setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (!query) return undefined;
    let active = true;
    fetchStockLedger(query)
      .then((loaded) => {
        if (active) setResult(loaded);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setResult(null);
        setError(loadError instanceof Error ? loadError.message : '수불 이력을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  const open = useCallback((next: StockLedgerQuery) => {
    setResult(null);
    setQuery(next);
  }, [setQuery]);
  const close = useCallback(() => {
    setQuery(null);
    setResult(null);
    setError('');
  }, [setQuery]);

  return { query, result, loading, error, open, close };
}

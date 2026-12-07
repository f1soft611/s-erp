import { useCallback, useEffect, useMemo, useState } from 'react';
import { toPageSearchFields } from '../../../../../../shared/components/page-search/searchFields';
import { useInitialLoadState } from '../../../../../../shared/hooks/useInitialLoadState';
import { usePageSearchDefaults } from '../../../../../../shared/hooks/usePageSearchDefaults';
import { usePageSessionState } from '../../../../../../shared/hooks/usePageSessionState';
import { getStockOpening } from '../../create/services/stockOpening.service';
import type { StockOpeningPageMode } from '../../create/StockOpeningCreatePage';
import type { StockOpeningItem } from '../../create/types/stockOpening.types';
import { createStockOpeningStatusColumns } from '../data/stockOpeningStatusColumns';
import {
  cloneStockOpeningStatusSearchValues,
  isStockOpeningStatusSearchSession,
  STOCK_OPENING_STATUS_DEFAULT,
  searchStockOpeningStatus,
  toStockOpeningStatusFilters,
} from '../services/stockOpeningStatus.service';
import type {
  StockOpeningStatusFilters,
  StockOpeningStatusRow,
  StockOpeningStatusSearchSession,
  StockOpeningStatusSearchValues,
} from '../types/stockOpeningStatus.types';

const SESSION_KEY = 's-erp:page:materials-stock-opening-status';

/** 검색어·상세검색 값과 기본값, 세션 보존을 관리한다. 상태 기본값은 정상이다(취소건은 취소·전체를 고를 때만 조회). */
export function useStockOpeningStatusSearch() {
  const detailFields = useMemo(() => toPageSearchFields(createStockOpeningStatusColumns()), []);
  const {
    values: loadedDefaultValues,
    loading: defaultsLoading,
    error: defaultsError,
    retry: retryDefaults,
    initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(detailFields);
  const defaultValues = useMemo<StockOpeningStatusSearchValues | null>(
    () => (loadedDefaultValues ? { ...loadedDefaultValues, status: STOCK_OPENING_STATUS_DEFAULT } : null),
    [loadedDefaultValues],
  );
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<StockOpeningStatusSearchSession | null>(SESSION_KEY, null, {
      // 2: 상태 기본값(정상)이 없던 예전 세션을 버린다.
      version: 2,
      validate: (value): value is StockOpeningStatusSearchSession | null =>
        value === null || isStockOpeningStatusSearchSession(value),
      persistWhen: (value) => value !== null,
    });
  const [keyword, setKeyword] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<StockOpeningStatusSearchValues>(
    () => cloneStockOpeningStatusSearchValues(searchSession?.detailValues ?? {}),
  );
  const [appliedFilters, setAppliedFilters] = useState<StockOpeningStatusFilters | null>(() =>
    searchSession ? toStockOpeningStatusFilters(searchSession.keyword, searchSession.detailValues) : null,
  );

  const applySnapshot = useCallback((snapshot: StockOpeningStatusSearchSession) => {
    setSearchSession(snapshot);
    setAppliedFilters(toStockOpeningStatusFilters(snapshot.keyword, snapshot.detailValues));
  }, [setSearchSession]);

  if (defaultValues && searchSession === null) {
    const snapshot = { keyword: '', detailValues: cloneStockOpeningStatusSearchValues(defaultValues) };
    setKeyword('');
    setDetailValues(snapshot.detailValues);
    applySnapshot(snapshot);
  }

  const applySearch = useCallback((values: StockOpeningStatusSearchValues = detailValues) => {
    applySnapshot({ keyword, detailValues: cloneStockOpeningStatusSearchValues(values) });
  }, [applySnapshot, detailValues, keyword]);

  const resetSearch = useCallback(() => {
    if (!defaultValues) return;
    const snapshot = { keyword: '', detailValues: cloneStockOpeningStatusSearchValues(defaultValues) };
    setKeyword('');
    setDetailValues(snapshot.detailValues);
    applySnapshot(snapshot);
  }, [applySnapshot, defaultValues]);

  return {
    keyword,
    setKeyword,
    detailFields,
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

/** 적용된 검색 조건으로 목록을 조회한다. */
export function useStockOpeningStatusList(filters: StockOpeningStatusFilters | null) {
  const [rows, setRows] = useState<StockOpeningStatusRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [retryRequest, setRetryRequest] = useState({ version: 0, quiet: false });
  const [previousRequest, setPreviousRequest] = useState<{
    filters: typeof filters | undefined;
    retryRequest: typeof retryRequest;
    retryVersion: number;
  }>({ filters: undefined, retryRequest, retryVersion: 0 });
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState();

  if (previousRequest.filters !== filters || previousRequest.retryRequest !== retryRequest) {
    const quiet = retryRequest.quiet && retryRequest.version !== previousRequest.retryVersion;
    setPreviousRequest({
      filters,
      retryRequest,
      retryVersion: filters ? retryRequest.version : previousRequest.retryVersion,
    });
    if (filters) {
      start();
      setHasLoaded(false);
      if (!quiet) setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (!filters) return undefined;
    let cancelled = false;
    void searchStockOpeningStatus(filters)
      .then((result) => {
        if (cancelled) return;
        setRows(result);
        setHasLoaded(true);
        succeed();
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        fail(loadError);
        setError(loadError instanceof Error ? loadError.message : '기초재고현황을 조회하지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, retryRequest, start, succeed, fail]);

  const clearError = useCallback(() => setError(''), []);
  const retry = useCallback(() => setRetryRequest((current) => ({ version: current.version + 1, quiet: false })), []);
  const refreshQuietly = useCallback(
    () => setRetryRequest((current) => ({ version: current.version + 1, quiet: true })),
    [],
  );

  return { initialLoad, rows, loading, hasLoaded, error, clearError, retry, refreshQuietly };
}

export type StockOpeningEditorMode = Extract<StockOpeningPageMode, 'edit' | 'view'>;

/** 선택한 기초재고의 상세 패널과 조회/수정 다이얼로그 상태를 관리한다. */
export function useStockOpeningStatusDetail() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [item, setItem] = useState<StockOpeningItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [editorMode, setEditorMode] = useState<StockOpeningEditorMode | null>(null);

  const [previousRequest, setPreviousRequest] = useState({ id: selectedId, token: refreshToken });

  if (previousRequest.id !== selectedId || previousRequest.token !== refreshToken) {
    setPreviousRequest({ id: selectedId, token: refreshToken });
    if (selectedId !== null) {
      setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (selectedId === null) return undefined;
    let active = true;
    getStockOpening(selectedId)
      .then((loaded) => {
        if (active) setItem(loaded);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setItem(null);
        setError(loadError instanceof Error ? loadError.message : '기초재고 상세를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken, selectedId]);

  const openDetail = useCallback((stockOpeningId: number) => {
    setItem((current) => (current?.stockOpeningId === stockOpeningId ? current : null));
    setSelectedId(stockOpeningId);
  }, []);
  const closeDetail = useCallback(() => {
    setSelectedId(null);
    setItem(null);
    setError('');
    setEditorMode(null);
  }, []);
  const refreshDetail = useCallback(() => setRefreshToken((token) => token + 1), []);
  const openEditor = useCallback((mode: StockOpeningEditorMode) => setEditorMode(mode), []);
  const closeEditor = useCallback(() => setEditorMode(null), []);

  return { selectedId, item, loading, error, editorMode, openDetail, closeDetail, refreshDetail, openEditor, closeEditor };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toPageSearchFields } from '../../../../../shared/components/page-search/searchFields';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { usePageSearchDefaults } from '../../../../../shared/hooks/usePageSearchDefaults';
import { usePageSessionState } from '../../../../../shared/hooks/usePageSessionState';
import type { PurchaseOutboundRequestItem } from '../../request/types/purchaseOutboundRequest.types';
import { getPurchaseOutboundRequest } from '../../request/services/purchaseOutboundRequest.service';
import { createPurchaseOutboundStatusColumns } from '../data/purchaseOutboundStatusColumns';
import {
  clonePurchaseOutboundStatusSearchValues,
  fetchPurchaseOutboundHistory,
  isPurchaseOutboundStatusSearchSession,
  searchPurchaseOutboundStatus,
  toPurchaseOutboundStatusFilters,
} from '../services/purchaseOutboundStatus.service';
import type {
  PurchaseOutboundHistoryRow,
  PurchaseOutboundStatusFilters,
  PurchaseOutboundStatusRow,
  PurchaseOutboundStatusSearchSession,
  PurchaseOutboundStatusSearchValues,
} from '../types/purchaseOutboundStatus.types';

const SESSION_KEY = 's-erp:page:materials-purchase-outbound-status';

/** 검색어·상세검색 값과 기본값, 세션 보존을 관리한다. (구매요청현황 검색 훅과 같은 동작) */
export function usePurchaseOutboundStatusSearch() {
  const detailFields = useMemo(() => toPageSearchFields(createPurchaseOutboundStatusColumns()), []);
  const {
    values: defaultValues,
    loading: defaultsLoading,
    error: defaultsError,
    retry: retryDefaults,
    initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(detailFields);
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<PurchaseOutboundStatusSearchSession | null>(SESSION_KEY, null, {
      version: 1,
      validate: (value): value is PurchaseOutboundStatusSearchSession | null =>
        value === null || isPurchaseOutboundStatusSearchSession(value),
      persistWhen: (value) => value !== null,
    });
  const [keyword, setKeyword] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<PurchaseOutboundStatusSearchValues>(
    () => clonePurchaseOutboundStatusSearchValues(searchSession?.detailValues ?? {}),
  );
  const [appliedFilters, setAppliedFilters] = useState<PurchaseOutboundStatusFilters | null>(() =>
    searchSession ? toPurchaseOutboundStatusFilters(searchSession.keyword, searchSession.detailValues) : null,
  );

  const applySnapshot = useCallback((snapshot: PurchaseOutboundStatusSearchSession) => {
    setSearchSession(snapshot);
    setAppliedFilters(toPurchaseOutboundStatusFilters(snapshot.keyword, snapshot.detailValues));
  }, [setSearchSession]);

  if (defaultValues && searchSession === null) {
    const snapshot = { keyword: '', detailValues: clonePurchaseOutboundStatusSearchValues(defaultValues) };
    setKeyword('');
    setDetailValues(snapshot.detailValues);
    applySnapshot(snapshot);
  }

  const applySearch = useCallback((values: PurchaseOutboundStatusSearchValues = detailValues) => {
    applySnapshot({ keyword, detailValues: clonePurchaseOutboundStatusSearchValues(values) });
  }, [applySnapshot, detailValues, keyword]);

  const resetSearch = useCallback(() => {
    if (!defaultValues) return;
    const snapshot = { keyword: '', detailValues: clonePurchaseOutboundStatusSearchValues(defaultValues) };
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
export function usePurchaseOutboundStatusList(filters: PurchaseOutboundStatusFilters | null) {
  const [rows, setRows] = useState<PurchaseOutboundStatusRow[]>([]);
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
    if (!filters) return;
    let cancelled = false;
    void searchPurchaseOutboundStatus(filters)
      .then((result) => {
        if (cancelled) return;
        setRows(result);
        setHasLoaded(true);
        succeed();
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        fail(loadError);
        setError(loadError instanceof Error ? loadError.message : '출고의뢰별출고현황을 조회하지 못했습니다.');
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

/** 열려 있는 편집 창의 종류. 의뢰 편집, 출고 편집 중 하나만 열린다. */
export type OutboundEditor =
  | { kind: 'request'; mode: 'edit' | 'view' }
  | { kind: 'outbound'; mode: 'edit' | 'view'; purchaseOutboundId: number };

/** 선택한 의뢰의 상세 패널(의뢰 헤더 + 출고 이력)과 편집 다이얼로그 상태를 관리한다. */
export function usePurchaseOutboundStatusDetail() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [item, setItem] = useState<PurchaseOutboundRequestItem | null>(null);
  const [history, setHistory] = useState<PurchaseOutboundHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [editor, setEditor] = useState<OutboundEditor | null>(null);

  const [previousRequest, setPreviousRequest] = useState({ id: selectedId, token: refreshToken });

  if (previousRequest.id !== selectedId || previousRequest.token !== refreshToken) {
    setPreviousRequest({ id: selectedId, token: refreshToken });
    if (selectedId !== null) {
      setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (selectedId === null) return;
    let active = true;
    Promise.all([getPurchaseOutboundRequest(selectedId), fetchPurchaseOutboundHistory(selectedId)])
      .then(([loadedItem, loadedHistory]) => {
        if (!active) return;
        setItem(loadedItem);
        setHistory(loadedHistory);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setItem(null);
        setHistory([]);
        setError(loadError instanceof Error ? loadError.message : '출고의뢰 상세를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken, selectedId]);

  const openDetail = useCallback((purchaseOutboundRequestId: number) => {
    setItem((current) => (current?.purchaseOutboundRequestId === purchaseOutboundRequestId ? current : null));
    setHistory([]);
    setSelectedId(purchaseOutboundRequestId);
  }, []);
  const closeDetail = useCallback(() => {
    setSelectedId(null);
    setItem(null);
    setHistory([]);
    setError('');
    setEditor(null);
  }, []);
  const refreshDetail = useCallback(() => setRefreshToken((token) => token + 1), []);
  const openEditor = useCallback((next: OutboundEditor) => setEditor(next), []);
  const closeEditor = useCallback(() => setEditor(null), []);

  return {
    selectedId, item, history, loading, error, editor,
    openDetail, closeDetail, refreshDetail, openEditor, closeEditor,
  };
}

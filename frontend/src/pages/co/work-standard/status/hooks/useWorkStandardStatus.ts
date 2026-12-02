import { useCallback, useEffect, useState } from 'react';
import { usePageSearchDefaults } from '../../../../../shared/hooks/usePageSearchDefaults';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { searchWorkStandards } from '../../services/workStandard.service';
import type {
  WorkStandardSearchFilters,
  WorkStandardSearchValues,
  WorkStandardStatusRow,
} from '../../types/workStandard.types';
import {
  toWorkStandardFilters,
  WORK_STANDARD_STATUS_SEARCH_FIELDS,
} from '../data/workStandardStatusSearch';

export type WorkStandardStatusEditorMode = 'view' | 'edit' | 'revise' | 'copy';

function cloneValues(values: WorkStandardSearchValues): WorkStandardSearchValues {
  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      value !== null && typeof value === 'object' ? { ...value } : value,
    ]),
  );
}

export function useWorkStandardStatus() {
  const {
    values: defaultValues,
    loading: defaultsLoading,
    error: defaultsError,
    retry: retryDefaults,
    initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(WORK_STANDARD_STATUS_SEARCH_FIELDS);

  const [keyword, setKeyword] = useState('');
  const [detailValues, setDetailValues] = useState<WorkStandardSearchValues>({});
  const [appliedDetailValues, setAppliedDetailValues] = useState<WorkStandardSearchValues>({});
  const [appliedFilters, setAppliedFilters] = useState<WorkStandardSearchFilters | null>(null);

  const [rows, setRows] = useState<WorkStandardStatusRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [reloadRequest, setReloadRequest] = useState({ version: 0, quiet: false });
  const { start, succeed, fail, ...listInitialLoad } = useInitialLoadState();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editorMode, setEditorMode] = useState<WorkStandardStatusEditorMode | null>(null);

  // 기본 검색 조건이 준비되면 첫 조회 조건을 확정한다.
  useEffect(() => {
    if (!defaultValues || appliedFilters !== null) return;
    const snapshot = cloneValues(defaultValues);
    setDetailValues(snapshot);
    setAppliedDetailValues(cloneValues(snapshot));
    setAppliedFilters(toWorkStandardFilters('', snapshot));
  }, [appliedFilters, defaultValues]);

  useEffect(() => {
    if (!appliedFilters) return undefined;
    let cancelled = false;
    start();
    if (!reloadRequest.quiet) setLoading(true);
    setError('');
    searchWorkStandards(appliedFilters)
      .then((result) => {
        if (cancelled) return;
        setRows(result);
        setHasLoaded(true);
        succeed();
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        fail(cause);
        setError(cause instanceof Error ? cause.message : '작업표준서 현황을 조회하지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedFilters, fail, reloadRequest, start, succeed]);

  const applySearch = useCallback(
    (values: WorkStandardSearchValues = detailValues) => {
      const snapshot = cloneValues(values);
      setAppliedDetailValues(snapshot);
      setHasLoaded(false);
      setAppliedFilters(toWorkStandardFilters(keyword, snapshot));
    },
    [detailValues, keyword],
  );

  const resetSearch = useCallback(() => {
    if (!defaultValues) return;
    const snapshot = cloneValues(defaultValues);
    setKeyword('');
    setDetailValues(snapshot);
    setAppliedDetailValues(cloneValues(snapshot));
    setHasLoaded(false);
    setAppliedFilters(toWorkStandardFilters('', snapshot));
  }, [defaultValues]);

  const retry = useCallback(() => setReloadRequest((current) => ({ version: current.version + 1, quiet: false })), []);
  const refreshQuietly = useCallback(
    () => setReloadRequest((current) => ({ version: current.version + 1, quiet: true })),
    [],
  );

  return {
    keyword,
    setKeyword,
    detailFields: WORK_STANDARD_STATUS_SEARCH_FIELDS,
    detailValues,
    setDetailValues,
    appliedDetailValues,
    searchAreaDefaultValues: defaultValues ?? {},
    appliedFilters,
    initialized: appliedFilters !== null,
    defaultsLoading,
    defaultsError,
    defaultsInitialLoad,
    retryDefaults,
    applySearch,
    resetSearch,
    rows,
    loading,
    hasLoaded,
    error,
    clearError: () => setError(''),
    listInitialLoad,
    retry,
    refreshQuietly,
    selectedId,
    editorMode,
    openDetail: (workStandardId: number) => setSelectedId(workStandardId),
    closeDetail: () => {
      setSelectedId(null);
      setEditorMode(null);
    },
    openEditor: (mode: WorkStandardStatusEditorMode) => setEditorMode(mode),
    closeEditor: () => setEditorMode(null),
  };
}

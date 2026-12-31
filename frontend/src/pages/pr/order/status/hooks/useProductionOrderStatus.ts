import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import type { F1GridRef } from '@f1soft/f1-grid';
import { usePageMessages } from '../../../../../shared/hooks/usePageMessages';
import { usePageSearchDefaults } from '../../../../../shared/hooks/usePageSearchDefaults';
import { useNotification } from '../../../../../shared/context/notification';
import { toPageSearchFields } from '../../../../../shared/components/page-search/searchFields';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { createPackageColumns, MATERIAL_CATEGORY_SEARCH_FIELD } from '../../create/data/productionOrderColumns';
import { listBatches, listMaterialSummary, listPackages } from '../../create/services/productionOrder.service';
import type {
  ProductionBatchItem,
  ProductionMaterialSummary,
  ProductionPackageItem,
} from '../../create/types/productionOrder.types';

type SearchValues = Record<string, PageSearchFieldValue>;

/** 통합검색에서 넘어온 생산 문서. 상세 조회 API가 없어 생산일로 목록을 조회한 뒤 연다. */
export type ProductionSearchTarget = { kind: 'package' | 'batch'; id: number; productionDt: string };

const SEARCH_COLUMNS = createPackageColumns(false);

function toDateRange(values: SearchValues): { from: string; to: string } {
  const raw = values.productionDt;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return { from: raw.from ?? '', to: raw.to ?? '' };
  }
  return { from: '', to: '' };
}

export function useProductionOrderStatus(searchTarget?: ProductionSearchTarget) {
  // 화면이 라우터 state를 지워도 첫 조회까지 유지한다.
  const targetRef = useRef(searchTarget);
  const { validationMessages, warning, error, setError, clearMessages } = usePageMessages();
  const { showSuccess } = useNotification();

  const detailFields = useMemo(
    () => [...toPageSearchFields(SEARCH_COLUMNS), MATERIAL_CATEGORY_SEARCH_FIELD],
    [],
  );
  const {
    values: defaultValues, loading: defaultsLoading, error: defaultsError, retry: retryDefaults, initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(detailFields, true);

  const [keyword, setKeyword] = useState('');
  const [detailValues, setDetailValues] = useState<SearchValues>({});
  const [appliedDetailValues, setAppliedDetailValues] = useState<SearchValues>({});
  const [defaultsApplied, setDefaultsApplied] = useState(false);

  const [tabIndex, setTabIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const [packageBaseline, setPackageBaseline] = useState<ProductionPackageItem[]>([]);
  const packageGridRef = useRef<F1GridRef<ProductionPackageItem>>(null);

  const [batchBaseline, setBatchBaseline] = useState<ProductionBatchItem[]>([]);
  const batchGridRef = useRef<F1GridRef<ProductionBatchItem>>(null);

  const [materialSummary, setMaterialSummary] = useState<ProductionMaterialSummary[]>([]);
  // 계량계획(BOM소요량) 탭 전용 조회조건(품목구분, 조회조건 안의 "선택" 박스). 빈 값이면 전체 표시.
  const materialCategoryFilter = useMemo(() => {
    const raw = appliedDetailValues.materialCategory;
    return typeof raw === 'string' && raw ? raw.split(',') : [];
  }, [appliedDetailValues.materialCategory]);
  const filteredMaterialSummary = useMemo(
    () => (materialCategoryFilter.length === 0
      ? materialSummary
      : materialSummary.filter((row) => materialCategoryFilter.includes(row.category))),
    [materialSummary, materialCategoryFilter],
  );

  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [packageEditorMode, setPackageEditorMode] = useState<'view' | 'edit' | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [batchEditorMode, setBatchEditorMode] = useState<'view' | 'edit' | null>(null);

  const runSearch = useCallback(async (values: SearchValues) => {
    const { from, to } = toDateRange(values);
    if (!from || !to) {
      setError('생산일자 조회 기간을 입력해 주세요.');
      return;
    }
    setLoading(true);
    clearMessages();
    try {
      const [packages, batches, materials] = await Promise.all([
        listPackages(undefined, from, to, keyword),
        listBatches(undefined, from, to, keyword),
        listMaterialSummary(undefined, from, to),
      ]);
      setPackageBaseline(packages);
      setBatchBaseline(batches);
      setMaterialSummary(materials);
      setSearched(true);
      return { packages, batches };
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '생산지시 내역을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [clearMessages, keyword, setError]);

  // 기본 조회기간(최근 1개월~오늘)이 서버 시간 기준으로 계산되면 바로 한 번 조회한다.
  useEffect(() => {
    if (!defaultValues || defaultsApplied) return;
    const target = targetRef.current;
    const values = target
      ? { ...defaultValues, productionDt: { from: target.productionDt, to: target.productionDt } }
      : defaultValues;
    setDetailValues(values);
    setAppliedDetailValues(values);
    setDefaultsApplied(true);
    void runSearch(values).then((result) => {
      if (!target || !result) return;
      const found = target.kind === 'package'
        ? result.packages.some((row) => row.productionPackageId === target.id)
        : result.batches.some((row) => row.productionBatchId === target.id);
      if (!found) {
        setError('검색한 생산 문서를 찾을 수 없습니다.');
      } else if (target.kind === 'package') {
        setTabIndex(0);
        setSelectedPackageId(target.id);
      } else {
        setTabIndex(1);
        setSelectedBatchId(target.id);
      }
    });
  }, [defaultValues, defaultsApplied, runSearch, setError]);

  const applySearch = useCallback((values: SearchValues = detailValues) => {
    setAppliedDetailValues(values);
    void runSearch(values);
  }, [detailValues, runSearch]);

  const resetSearch = useCallback(() => {
    if (!defaultValues) return;
    setKeyword('');
    setDetailValues(defaultValues);
    setAppliedDetailValues(defaultValues);
    void runSearch(defaultValues);
  }, [defaultValues, runSearch]);

  const openPackageDetail = useCallback((row: ProductionPackageItem) => {
    setSelectedBatchId(null);
    setBatchEditorMode(null);
    setSelectedPackageId(row.productionPackageId);
  }, []);
  const closePackageDetail = useCallback(() => {
    setSelectedPackageId(null);
    setPackageEditorMode(null);
  }, []);
  const selectedPackage = useMemo(
    () => packageBaseline.find((row) => row.productionPackageId === selectedPackageId) ?? null,
    [packageBaseline, selectedPackageId],
  );
  const openPackageEditor = useCallback((mode: 'view' | 'edit') => setPackageEditorMode(mode), []);
  const closePackageEditor = useCallback(() => setPackageEditorMode(null), []);
  const handlePackageSaved = useCallback(() => {
    setPackageEditorMode(null);
    void runSearch(appliedDetailValues);
    showSuccess('포장계획을 저장했습니다.');
  }, [appliedDetailValues, runSearch, showSuccess]);
  const handlePackageCanceled = useCallback(() => {
    setSelectedPackageId(null);
    setPackageEditorMode(null);
    void runSearch(appliedDetailValues);
    showSuccess('포장계획을 취소했습니다.');
  }, [appliedDetailValues, runSearch, showSuccess]);
  const packageMaterialRows = useMemo(
    () => (selectedPackage ? materialSummary.filter((row) => row.sourceNo === selectedPackage.packageNo) : []),
    [materialSummary, selectedPackage],
  );

  const openBatchDetail = useCallback((row: ProductionBatchItem) => {
    setSelectedPackageId(null);
    setPackageEditorMode(null);
    setSelectedBatchId(row.productionBatchId);
  }, []);
  const closeBatchDetail = useCallback(() => {
    setSelectedBatchId(null);
    setBatchEditorMode(null);
  }, []);
  const selectedBatch = useMemo(
    () => batchBaseline.find((row) => row.productionBatchId === selectedBatchId) ?? null,
    [batchBaseline, selectedBatchId],
  );
  const openBatchEditor = useCallback((mode: 'view' | 'edit') => setBatchEditorMode(mode), []);
  const closeBatchEditor = useCallback(() => setBatchEditorMode(null), []);
  const handleBatchSaved = useCallback(() => {
    setBatchEditorMode(null);
    void runSearch(appliedDetailValues);
    showSuccess('배치 수량을 저장했습니다.');
  }, [appliedDetailValues, runSearch, showSuccess]);
  const handleBatchDeleted = useCallback(() => {
    setSelectedBatchId(null);
    setBatchEditorMode(null);
    void runSearch(appliedDetailValues);
    showSuccess('배합계획을 삭제했습니다.');
  }, [appliedDetailValues, runSearch, showSuccess]);
  const batchMaterialRows = useMemo(
    () => (selectedBatch ? materialSummary.filter((row) => row.sourceNo === selectedBatch.batchNo) : []),
    [materialSummary, selectedBatch],
  );

  return {
    keyword, setKeyword,
    detailFields, detailValues, setDetailValues, appliedDetailValues,
    searchAreaDefaultValues: defaultValues ?? {},
    applySearch, resetSearch,
    defaultsInitialized: defaultsApplied,
    defaultsLoading,
    defaultsError,
    defaultsInitialLoad,
    retryDefaults,
    searched,
    tabIndex, setTabIndex,
    loading,
    validationMessages, warning, error, setError, clearMessages,

    packageGridRef, packageBaseline,
    selectedPackageId, selectedPackage, openPackageDetail, closePackageDetail,
    packageEditorMode, openPackageEditor, closePackageEditor, handlePackageSaved, handlePackageCanceled,
    packageMaterialRows,

    batchGridRef, batchBaseline,
    selectedBatchId, selectedBatch, openBatchDetail, closeBatchDetail,
    batchEditorMode, openBatchEditor, closeBatchEditor, handleBatchSaved, handleBatchDeleted,
    batchMaterialRows,

    materialSummary,
    filteredMaterialSummary,
  };
}

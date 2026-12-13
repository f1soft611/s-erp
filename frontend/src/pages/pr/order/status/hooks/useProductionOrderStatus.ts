import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import type { F1GridChanges, F1GridRef } from '../../../../../shared/components/f1-grid';
import { usePageMessages } from '../../../../../shared/hooks/usePageMessages';
import { usePageSearchDefaults } from '../../../../../shared/hooks/usePageSearchDefaults';
import { useNotification } from '../../../../../shared/context/notification';
import { toPageSearchFields } from '../../../../../shared/components/page-search/searchFields';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import type { BatchGenerateGroupDraft } from '../../create/components/BatchGenerateDialog';
import { createPackageColumns } from '../../create/data/productionOrderColumns';
import {
  cancelPackage,
  generateBatches,
  listBatches,
  listMaterialSummary,
  listPackages,
  previewBatches,
  updateBatchQty,
  updatePackage,
} from '../../create/services/productionOrder.service';
import type {
  ProductionBatchItem,
  ProductionMaterialSummary,
  ProductionPackageItem,
} from '../../create/types/productionOrder.types';

type RowId = string | number;
type SearchValues = Record<string, PageSearchFieldValue>;

const SEARCH_COLUMNS = createPackageColumns(false);

function toDateRange(values: SearchValues): { from: string; to: string } {
  const raw = values.productionDt;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return { from: raw.from ?? '', to: raw.to ?? '' };
  }
  return { from: '', to: '' };
}

export function useProductionOrderStatus() {
  const { validationMessages, warning, error, setError, clearMessages } = usePageMessages();
  const { showSuccess } = useNotification();

  const detailFields = useMemo(() => toPageSearchFields(SEARCH_COLUMNS), []);
  const {
    values: defaultValues, loading: defaultsLoading, error: defaultsError, retry: retryDefaults, initialLoad: defaultsInitialLoad,
  } = usePageSearchDefaults(detailFields, true);

  const [keyword, setKeyword] = useState('');
  const [detailValues, setDetailValues] = useState<SearchValues>({});
  const [appliedDetailValues, setAppliedDetailValues] = useState<SearchValues>({});
  const [defaultsApplied, setDefaultsApplied] = useState(false);

  const [tabIndex, setTabIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);

  const [packageBaseline, setPackageBaseline] = useState<ProductionPackageItem[]>([]);
  const [packageActive, setPackageActive] = useState<ProductionPackageItem[]>([]);
  const [packageDirty, setPackageDirty] = useState(false);
  const [selectedPackageIds, setSelectedPackageIds] = useState<RowId[]>([]);
  const packageGridRef = useRef<F1GridRef<ProductionPackageItem>>(null);

  const [batchBaseline, setBatchBaseline] = useState<ProductionBatchItem[]>([]);
  const [batchActive, setBatchActive] = useState<ProductionBatchItem[]>([]);
  const [batchDirty, setBatchDirty] = useState(false);
  const batchGridRef = useRef<F1GridRef<ProductionBatchItem>>(null);

  const [materialSummary, setMaterialSummary] = useState<ProductionMaterialSummary[]>([]);
  const [openedSourceNo, setOpenedSourceNo] = useState<string | null>(null);

  const [batchGenerateOpen, setBatchGenerateOpen] = useState(false);
  const [batchGenerateGroups, setBatchGenerateGroups] = useState<BatchGenerateGroupDraft[]>([]);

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
      setPackageActive(packages);
      setPackageDirty(false);
      setSelectedPackageIds([]);
      setBatchBaseline(batches);
      setBatchActive(batches);
      setBatchDirty(false);
      setMaterialSummary(materials);
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '생산지시 내역을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [clearMessages, keyword, setError]);

  // 기본 조회기간(최근 1개월~오늘)이 서버 시간 기준으로 계산되면 바로 한 번 조회한다.
  useEffect(() => {
    if (!defaultValues || defaultsApplied) return;
    setDetailValues(defaultValues);
    setAppliedDetailValues(defaultValues);
    setDefaultsApplied(true);
    void runSearch(defaultValues);
  }, [defaultValues, defaultsApplied, runSearch]);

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

  const runBusy = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    clearMessages();
    try {
      await work();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '처리 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  }, [clearMessages, setError]);

  const handlePackageSelectionChange = useCallback((nextIds: RowId[]) => {
    setSelectedPackageIds(nextIds);
  }, []);

  const handlePackageChangesChange = useCallback((changes: F1GridChanges<ProductionPackageItem>) => {
    const updated = new Map(changes.updatedRows.map((row) => [row.productionPackageId, row]));
    if (updated.size > 0) setPackageDirty(true);
    setPackageActive(packageBaseline.map((row) => updated.get(row.productionPackageId) ?? row));
  }, [packageBaseline]);

  const savePackageChanges = useCallback(() => {
    const current = packageGridRef.current?.getRows() ?? packageActive;
    const baselineById = new Map(packageBaseline.map((row) => [row.productionPackageId, row]));
    const changed = current.filter((row) => {
      const base = baselineById.get(row.productionPackageId);
      return base && (base.qtyEa !== row.qtyEa || base.deliveryDt !== row.deliveryDt || base.remark !== row.remark
        || base.cancelAt !== row.cancelAt || base.outsourcedAt !== row.outsourcedAt);
    });
    if (changed.length === 0) return;
    void runBusy(async () => {
      await Promise.all(changed.map((row) => updatePackage(row.productionPackageId, {
        qtyEa: row.qtyEa,
        deliveryDt: row.deliveryDt,
        remark: row.remark,
        cancelAt: row.cancelAt,
        outsourcedAt: row.outsourcedAt,
      })));
      await runSearch(appliedDetailValues);
      showSuccess(`포장계획 ${changed.length}건을 저장했습니다.`);
    });
  }, [appliedDetailValues, packageActive, packageBaseline, runBusy, runSearch, showSuccess]);

  const removeSelectedPackages = useCallback(() => {
    if (selectedPackageIds.length === 0) return;
    void runBusy(async () => {
      const ids = selectedPackageIds.map((id) => Number(id));
      const failed: string[] = [];
      await Promise.all(ids.map(async (id) => {
        try {
          await cancelPackage(id);
        } catch (cause) {
          const row = packageActive.find((item) => item.productionPackageId === id);
          failed.push(`${row?.packageNo ?? id}: ${cause instanceof Error ? cause.message : '삭제 실패'}`);
        }
      }));
      await runSearch(appliedDetailValues);
      if (failed.length > 0) setError(`일부 행을 뺄 수 없습니다(연결된 배치가 있으면 배합계획을 먼저 취소하세요).\n${failed.join('\n')}`);
      else showSuccess('선택한 포장계획을 취소했습니다.');
    });
  }, [appliedDetailValues, packageActive, runBusy, runSearch, selectedPackageIds, setError, showSuccess]);

  const openBatchGenerateDialog = useCallback(() => {
    clearMessages();
    const selected = new Set(selectedPackageIds.map((id) => Number(id)));
    const rows = packageActive.filter((row) => selected.has(row.productionPackageId));
    if (rows.length === 0) return;
    void runBusy(async () => {
      const preview = await previewBatches({ rows: rows.map((row) => ({ materialId: row.materialId, qtyEa: row.qtyEa })) });
      if (preview.groups.length === 0) {
        setError('같은 품군(반제품)으로 묶을 수 있는 포장계획 행을 체크해 주세요.');
        return;
      }
      const groups: BatchGenerateGroupDraft[] = preview.groups.map((group) => ({
        groupMaterialId: group.groupMaterialId,
        groupMaterialName: group.groupMaterialName ?? '',
        packageCount: group.packageCount,
        totalQty: group.totalQty,
        qtyBasis: group.qtyBasis,
        qtyUnit: group.qtyUnit,
        blocked: group.blocked,
        blockedReason: group.blockedReason,
        hasExistingBatch: rows.some((row) => row.groupMaterialId === group.groupMaterialId && row.batchCount > 0),
        existingBatchCount: rows.find((row) => row.groupMaterialId === group.groupMaterialId)?.batchCount ?? 0,
      }));
      setBatchGenerateGroups(groups);
      setBatchGenerateOpen(true);
    });
  }, [clearMessages, packageActive, runBusy, selectedPackageIds, setError]);

  const confirmBatchGenerate = useCallback((batchCounts: Record<number, number>) => {
    setBatchGenerateOpen(false);
    const selected = new Set(selectedPackageIds.map((id) => Number(id)));
    const groups = Array.from(new Set(packageActive
      .filter((row) => selected.has(row.productionPackageId) && row.groupMaterialId !== null)
      .map((row) => row.groupMaterialId as number)))
      .map((groupMaterialId) => ({
        groupMaterialId,
        packageIds: packageActive
          .filter((row) => selected.has(row.productionPackageId) && row.groupMaterialId === groupMaterialId)
          .map((row) => row.productionPackageId),
        batchCount: batchCounts[groupMaterialId] ?? 1,
      }));
    if (groups.length === 0) return;
    void runBusy(async () => {
      const created = await generateBatches({ groups });
      await runSearch(appliedDetailValues);
      showSuccess(`배합계획 ${created.length}건을 생성했습니다.`);
      setTabIndex(1);
    });
  }, [appliedDetailValues, packageActive, runBusy, runSearch, selectedPackageIds, showSuccess]);

  const handleBatchChangesChange = useCallback((changes: F1GridChanges<ProductionBatchItem>) => {
    const updated = new Map(changes.updatedRows.map((row) => [row.productionBatchId, row]));
    if (updated.size > 0) setBatchDirty(true);
    setBatchActive(batchBaseline.map((row) => updated.get(row.productionBatchId) ?? row));
  }, [batchBaseline]);

  const saveBatchChanges = useCallback(() => {
    const current = batchGridRef.current?.getRows() ?? batchActive;
    const baselineById = new Map(batchBaseline.map((row) => [row.productionBatchId, row]));
    const changed = current.filter((row) => {
      const base = baselineById.get(row.productionBatchId);
      return base && (base.batchQty !== row.batchQty || base.cancelAt !== row.cancelAt);
    });
    if (changed.length === 0) return;
    void runBusy(async () => {
      await Promise.all(changed.map((row) => updateBatchQty(row.productionBatchId, {
        batchQty: row.batchQty,
        cancelAt: row.cancelAt,
      })));
      await runSearch(appliedDetailValues);
      showSuccess(`배치 ${changed.length}건의 수량을 저장했습니다.`);
    });
  }, [appliedDetailValues, batchActive, batchBaseline, runBusy, runSearch, showSuccess]);

  const openSourcePackage = useCallback((row: ProductionPackageItem) => {
    setOpenedSourceNo(row.packageNo);
  }, []);
  const openSourceBatch = useCallback((row: ProductionBatchItem) => {
    setOpenedSourceNo(row.batchNo);
  }, []);
  const closeSourceMaterial = useCallback(() => setOpenedSourceNo(null), []);
  const sourceMaterialRows = useMemo(
    () => (openedSourceNo ? materialSummary.filter((row) => row.sourceNo === openedSourceNo) : []),
    [materialSummary, openedSourceNo],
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
    loading, busy,
    validationMessages, warning, error, setError, clearMessages,

    packageGridRef, packageBaseline, selectedPackageIds, packageDirty,
    handlePackageSelectionChange, handlePackageChangesChange, savePackageChanges, removeSelectedPackages,

    batchGridRef, batchBaseline, batchActive, batchDirty,
    handleBatchChangesChange, saveBatchChanges,

    materialSummary,
    openedSourceNo, sourceMaterialRows, openSourcePackage, openSourceBatch, closeSourceMaterial,

    batchGenerateOpen, setBatchGenerateOpen, batchGenerateGroups, openBatchGenerateDialog, confirmBatchGenerate,
  };
}

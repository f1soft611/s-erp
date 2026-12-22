import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import type { F1GridChanges, F1GridRef } from '@f1soft/f1-grid';
import { usePageMessages } from '../../../../../shared/hooks/usePageMessages';
import { useNotification } from '../../../../../shared/context/notification';
import { useServerDateDefault } from '../../../../../shared/hooks/useServerDateDefault';
import type { BatchGenerateGroupDraft } from '../components/BatchGenerateDialog';
import {
  cancelPackage,
  createPackages,
  generateBatches,
  listBatches,
  listMaterialSummary,
  listPackages,
  previewBatches,
  updateBatchQty,
  updatePackage,
} from '../services/productionOrder.service';
import type {
  ProductionBatchItem,
  ProductionBatchPreviewGroup,
  ProductionMaterialSummary,
  ProductionPackageItem,
  ProductionPackageSaveRow,
  ProductionSalesOrderCandidate,
  ProductionWorkStandardCandidate,
} from '../types/productionOrder.types';

type BatchPreviewState = {
  groups: ProductionBatchPreviewGroup[];
  materialSummary: ProductionMaterialSummary[];
};

const EMPTY_BATCH_PREVIEW: BatchPreviewState = { groups: [], materialSummary: [] };

type RowId = string | number;

const DRAFT_PACKAGE_NO_PLACEHOLDER = '저장 시 자동 채번';

export function useProductionOrderCreate() {
  const { validationMessages, warning, setWarning, error, setError, clearMessages } = usePageMessages();
  const { showSuccess } = useNotification();

  const [productionDt, setProductionDt] = useState('');
  const [tabIndex, setTabIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // 서버에서 실제로 조회된(이미 저장된) 포장계획 목록. 저장 시 비교 기준(baseline)으로 쓴다.
  const [packageBaseline, setPackageBaseline] = useState<ProductionPackageItem[]>([]);
  // 수주참조·품목직접추가로 화면에만 담아둔, 아직 저장하지 않은 행(음수 id). "저장"을 눌러야 번호를 받고 DB에 반영된다.
  const [draftPackages, setDraftPackages] = useState<ProductionPackageItem[]>([]);
  // 이미 저장된 행 중 '선택 행 삭제'로 화면에서만 뺀 행의 id. "저장"을 눌러야 실제로 취소된다.
  const [removedPackageIds, setRemovedPackageIds] = useState<Set<number>>(new Set());
  const [packageFieldsDirty, setPackageFieldsDirty] = useState(false);
  const [packageActive, setPackageActive] = useState<ProductionPackageItem[]>([]);
  const [selectedPackageIds, setSelectedPackageIds] = useState<RowId[]>([]);
  const prevSelectedPackageRef = useRef<Set<RowId>>(new Set());
  const packageGridRef = useRef<F1GridRef<ProductionPackageItem>>(null);
  const draftSeqRef = useRef(0);

  // "이번 방문(세션)에서 내가 만든 것만 보인다" — 서버에 이미 저장된 과거 내역은 걸러낸다.
  const [sessionPackageIds, setSessionPackageIds] = useState<Set<number>>(new Set());
  const [sessionBatchIds, setSessionBatchIds] = useState<Set<number>>(new Set());
  const [sessionPackageNos, setSessionPackageNos] = useState<Set<string>>(new Set());
  const [sessionBatchNos, setSessionBatchNos] = useState<Set<string>>(new Set());

  // 화면에 실제로 보여줄 목록: 저장된 행(삭제 예정 제외, 이번 세션에서 만든 것만) + 아직 저장하지 않은 담긴 행.
  const displayedPackages = useMemo(
    () => [
      ...packageBaseline.filter((row) => !removedPackageIds.has(row.productionPackageId)
        && sessionPackageIds.has(row.productionPackageId)),
      ...draftPackages,
    ],
    [packageBaseline, draftPackages, removedPackageIds, sessionPackageIds],
  );
  const packageDirty = packageFieldsDirty || draftPackages.length > 0 || removedPackageIds.size > 0;

  const [batchBaseline, setBatchBaseline] = useState<ProductionBatchItem[]>([]);
  const [batchActive, setBatchActive] = useState<ProductionBatchItem[]>([]);
  const [batchDirty, setBatchDirty] = useState(false);
  const batchGridRef = useRef<F1GridRef<ProductionBatchItem>>(null);

  // 포장계획에서 체크한 행만으로 "저장 전" 배합계획·계량계획을 화면에서 미리 계산해 보여준다(저장은 안 됨).
  const [batchPreview, setBatchPreview] = useState<BatchPreviewState>(EMPTY_BATCH_PREVIEW);

  const [materialSummary, setMaterialSummary] = useState<ProductionMaterialSummary[]>([]);

  const [salesOrderPickerOpen, setSalesOrderPickerOpen] = useState(false);
  const [workStandardPickerOpen, setWorkStandardPickerOpen] = useState(false);
  const [batchGenerateOpen, setBatchGenerateOpen] = useState(false);
  const [batchGenerateGroups, setBatchGenerateGroups] = useState<BatchGenerateGroupDraft[]>([]);

  const { markTouched: markDateTouched, reload: reloadServerDate } = useServerDateDefault({
    enabled: true,
    onDate: setProductionDt,
    onError: setError,
  });

  const loadAll = useCallback(async (dt: string) => {
    if (!dt) return;
    setLoading(true);
    try {
      const [packages, batches, materials] = await Promise.all([
        listPackages(dt),
        listBatches(dt),
        listMaterialSummary(dt),
      ]);
      setPackageBaseline(packages);
      setPackageActive(packages);
      setDraftPackages([]);
      setRemovedPackageIds(new Set());
      setPackageFieldsDirty(false);
      // 저장·재조회로 행 데이터가 바뀌어도(수량 수정 등) 같은 행이 남아 있으면 체크 상태를 그대로 이어간다.
      // F1Grid는 체크 상태를 내부에서도 들고 있어, React 상태만 비우면 화면 체크박스와 어긋난다.
      const validIds = new Set(packages.map((p) => p.productionPackageId));
      const preservedSelection = Array.from(prevSelectedPackageRef.current).filter((id) => validIds.has(Number(id)));
      prevSelectedPackageRef.current = new Set(preservedSelection);
      setSelectedPackageIds(preservedSelection);
      packageGridRef.current?.setSelectedRowIds(preservedSelection);
      setBatchBaseline(batches);
      setBatchActive(batches);
      setBatchDirty(false);
      setMaterialSummary(materials.filter((row) => (
        row.category === '원자재' ? sessionBatchNos.has(row.sourceNo) : sessionPackageNos.has(row.sourceNo)
      )));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '생산지시 내역을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [setError, sessionBatchNos, sessionPackageNos]);

  useEffect(() => {
    if (productionDt) void loadAll(productionDt);
  }, [productionDt, loadAll]);

  const changeProductionDt = useCallback((value: string) => {
    markDateTouched();
    setProductionDt(value);
    setSessionPackageIds(new Set());
    setSessionBatchIds(new Set());
    setSessionPackageNos(new Set());
    setSessionBatchNos(new Set());
    clearMessages();
  }, [clearMessages, markDateTouched]);

  /** 체크하면 같은 품군(반제품)의 다른 포장계획 행도 함께 체크된다. 해제는 그대로 둔다. */
  const handlePackageSelectionChange = useCallback((nextIds: RowId[]) => {
    const prev = prevSelectedPackageRef.current;
    const nextSet = new Set(nextIds);
    nextIds.filter((id) => !prev.has(id)).forEach((id) => {
      const row = displayedPackages.find((item) => item.productionPackageId === Number(id));
      if (!row || row.groupMaterialId === null) return;
      displayedPackages
        .filter((item) => item.groupMaterialId === row.groupMaterialId)
        .forEach((item) => nextSet.add(item.productionPackageId));
    });
    prevSelectedPackageRef.current = nextSet;
    setSelectedPackageIds(Array.from(nextSet));
    if (nextSet.size !== nextIds.length) {
      packageGridRef.current?.setSelectedRowIds(Array.from(nextSet));
    }
  }, [displayedPackages]);

  // 체크한 행이 바뀔 때마다 배합계획·계량계획을 화면에서만 미리 계산한다(DB에는 아무것도 반영 안 됨).
  // isRowSelectable이 이미 배치 연결된 행은 선택 자체를 막아 주므로, 여기 넘어오는 행은 전부 "아직 배치 없음" 상태다.
  useEffect(() => {
    const selected = new Set(selectedPackageIds.map((id) => Number(id)));
    const rows = packageActive
      .filter((row) => selected.has(row.productionPackageId))
      .map((row) => ({ materialId: row.materialId, qtyEa: row.qtyEa }));
    if (rows.length === 0) {
      setBatchPreview(EMPTY_BATCH_PREVIEW);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void previewBatches({ rows })
        .then((result) => {
          if (cancelled) return;
          setBatchPreview({
            groups: result.groups,
            materialSummary: result.materialSummary.map((row, index) => ({
              ...row,
              rowId: `preview-${row.category}-${row.materialId}-${index}`,
            })),
          });
        })
        .catch(() => {
          if (!cancelled) setBatchPreview(EMPTY_BATCH_PREVIEW);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedPackageIds, packageActive]);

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

  const nextDraftId = useCallback(() => {
    draftSeqRef.current -= 1;
    return draftSeqRef.current;
  }, []);

  /**
   * 수주참조·품목직접추가는 화면(메모리)에만 행을 담는다. 발주등록과 같은 방식으로, 포장계획번호 채번과
   * DB 반영은 "저장"을 눌렀을 때만 일어난다. 그래야 최종 저장 전에는 번호도, 행도 실제로 쓰이지 않는다.
   */
  const addFromSalesOrder = useCallback((candidates: ProductionSalesOrderCandidate[]) => {
    setSalesOrderPickerOpen(false);
    if (candidates.length === 0) return;
    clearMessages();
    const rows: ProductionPackageItem[] = candidates.map((candidate) => ({
      productionPackageId: nextDraftId(),
      packageNo: DRAFT_PACKAGE_NO_PLACEHOLDER,
      productionDt,
      materialId: candidate.materialId,
      materialCode: candidate.materialCode,
      materialName: candidate.materialName,
      materialSpec: candidate.materialSpec,
      unit: candidate.unit,
      plateQty: null,
      groupMaterialId: candidate.groupMaterialId,
      groupMaterialCode: null,
      groupMaterialName: candidate.groupMaterialName,
      sourceType: 'SALES_ORDER',
      salesOrderId: candidate.salesOrderId,
      orderNo: candidate.orderNo,
      salesOrderDetailId: candidate.salesOrderDetailId,
      customerId: candidate.customerId,
      customerName: candidate.customerName,
      qtyEa: candidate.remainQty,
      deliveryDt: candidate.deliveryDt,
      remark: '',
      useAt: 'Y',
      cancelAt: 'N',
      outsourcedAt: 'N',
      equipmentId: null,
      equipmentCode: null,
      equipmentName: null,
      orderType: candidate.orderType,
      orderTypeName: candidate.orderTypeName,
      workStandardId: null,
      workStandardNo: null,
      batchCount: 0,
      createdBy: null,
      createdAt: null,
      updatedBy: null,
      updatedAt: null,
    }));
    setDraftPackages((current) => [...current, ...rows]);
    setPackageActive((current) => [...current, ...rows]);
    showSuccess(`포장계획 ${rows.length}건을 목록에 담았습니다. "저장"을 눌러야 반영됩니다.`);
  }, [clearMessages, nextDraftId, productionDt, showSuccess]);

  const addFromWorkStandard = useCallback((candidates: ProductionWorkStandardCandidate[]) => {
    setWorkStandardPickerOpen(false);
    if (candidates.length === 0) return;
    clearMessages();
    const rows: ProductionPackageItem[] = candidates.map((candidate) => ({
      productionPackageId: nextDraftId(),
      packageNo: DRAFT_PACKAGE_NO_PLACEHOLDER,
      productionDt,
      materialId: candidate.materialId,
      materialCode: candidate.materialCode,
      materialName: candidate.materialName,
      materialSpec: candidate.materialSpec,
      unit: candidate.unit,
      plateQty: null,
      groupMaterialId: candidate.groupMaterialId,
      groupMaterialCode: candidate.groupMaterialCode,
      groupMaterialName: candidate.groupMaterialName,
      sourceType: 'DIRECT',
      salesOrderId: null,
      orderNo: null,
      salesOrderDetailId: null,
      customerId: null,
      customerName: null,
      qtyEa: 1,
      deliveryDt: productionDt,
      remark: '',
      useAt: 'Y',
      cancelAt: 'N',
      outsourcedAt: 'N',
      equipmentId: null,
      equipmentCode: null,
      equipmentName: null,
      orderType: null,
      orderTypeName: null,
      workStandardId: null,
      workStandardNo: null,
      batchCount: 0,
      createdBy: null,
      createdAt: null,
      updatedBy: null,
      updatedAt: null,
    }));
    setDraftPackages((current) => [...current, ...rows]);
    setPackageActive((current) => [...current, ...rows]);
    showSuccess(`포장계획 ${rows.length}건을 목록에 담았습니다. 생산량을 확인하고 "저장"을 눌러주세요.`);
  }, [clearMessages, nextDraftId, productionDt, showSuccess]);

  /** 담긴(미저장) 행은 그냥 빼고, 이미 저장된 행은 화면에서만 뺐다가 "저장" 시 취소를 반영한다. */
  const removeSelectedPackages = useCallback(() => {
    if (selectedPackageIds.length === 0) return;
    const ids = selectedPackageIds.map((id) => Number(id));
    const rows = packageActive.filter((row) => ids.includes(row.productionPackageId));
    const locked = rows.filter((row) => row.batchCount > 0);
    const removable = rows.filter((row) => row.batchCount === 0);
    clearMessages();
    if (locked.length > 0) setError('연결된 배치가 있는 행은 뺄 수 없습니다. 배합계획을 먼저 취소해 주세요.');
    if (removable.length === 0) return;
    const draftIds = new Set(removable.filter((row) => row.productionPackageId < 0).map((row) => row.productionPackageId));
    const savedIds = removable.filter((row) => row.productionPackageId > 0).map((row) => row.productionPackageId);
    if (draftIds.size > 0) {
      setDraftPackages((current) => current.filter((row) => !draftIds.has(row.productionPackageId)));
      setPackageActive((current) => current.filter((row) => !draftIds.has(row.productionPackageId)));
    }
    if (savedIds.length > 0) {
      setRemovedPackageIds((current) => new Set([...current, ...savedIds]));
    }
    setSelectedPackageIds([]);
    prevSelectedPackageRef.current = new Set();
    packageGridRef.current?.clearSelection();
  }, [clearMessages, packageActive, selectedPackageIds, setError]);

  const handlePackageChangesChange = useCallback((changes: F1GridChanges<ProductionPackageItem>) => {
    const updated = new Map(changes.updatedRows.map((row) => [row.productionPackageId, row]));
    if (updated.size > 0) setPackageFieldsDirty(true);
    setPackageActive((current) => current.map((row) => updated.get(row.productionPackageId) ?? row));
  }, []);

  /**
   * 담긴 신규 행은 생성, 값이 바뀐 저장 행은 수정, 화면에서 뺀 저장 행은 취소 — 세 가지를 한 번에 반영한다.
   * 발주등록과 같은 "담기는 화면에만, 저장해야 번호 채번+DB 반영" 방식을 따른다.
   */
  const savePackageChanges = useCallback(() => {
    const current = packageGridRef.current?.getRows() ?? packageActive;
    const baselineById = new Map(packageBaseline.map((row) => [row.productionPackageId, row]));
    const toCreate: ProductionPackageSaveRow[] = current
      .filter((row) => row.productionPackageId < 0)
      .map((row) => ({
        sourceType: row.sourceType,
        materialId: row.materialId,
        salesOrderId: row.salesOrderId,
        salesOrderDetailId: row.salesOrderDetailId,
        productionDt,
        qtyEa: row.qtyEa,
        deliveryDt: row.deliveryDt,
        remark: row.remark,
      }));
    const toUpdate = current.filter((row) => {
      if (row.productionPackageId < 0) return false;
      const base = baselineById.get(row.productionPackageId);
      return base && (base.qtyEa !== row.qtyEa || base.deliveryDt !== row.deliveryDt || base.remark !== row.remark
        || base.cancelAt !== row.cancelAt || base.outsourcedAt !== row.outsourcedAt);
    });
    const toCancelIds = Array.from(removedPackageIds);
    if (toCreate.length === 0 && toUpdate.length === 0 && toCancelIds.length === 0) return;
    void runBusy(async () => {
      let createdCount = 0;
      let overProducedLineNos: number[] = [];
      if (toCreate.length > 0) {
        const result = await createPackages(toCreate);
        createdCount = result.items.length;
        overProducedLineNos = result.overProducedLineNos;
        setSessionPackageIds((prev) => {
          const next = new Set(prev);
          result.items.forEach((item) => next.add(item.productionPackageId));
          return next;
        });
        setSessionPackageNos((prev) => {
          const next = new Set(prev);
          result.items.forEach((item) => next.add(item.packageNo));
          return next;
        });
      }
      if (toUpdate.length > 0) {
        await Promise.all(toUpdate.map((row) => updatePackage(row.productionPackageId, {
          qtyEa: row.qtyEa,
          deliveryDt: row.deliveryDt,
          remark: row.remark,
          cancelAt: row.cancelAt,
          outsourcedAt: row.outsourcedAt,
        })));
      }
      const cancelFailed: string[] = [];
      if (toCancelIds.length > 0) {
        await Promise.all(toCancelIds.map(async (id) => {
          try {
            await cancelPackage(id);
          } catch (cause) {
            const row = baselineById.get(id);
            cancelFailed.push(`${row?.packageNo ?? id}: ${cause instanceof Error ? cause.message : '삭제 실패'}`);
          }
        }));
      }
      await loadAll(productionDt);
      const summary = [
        createdCount > 0 ? `신규 ${createdCount}건` : null,
        toUpdate.length > 0 ? `수정 ${toUpdate.length}건` : null,
        toCancelIds.length - cancelFailed.length > 0 ? `삭제 ${toCancelIds.length - cancelFailed.length}건` : null,
      ].filter(Boolean).join(', ');
      if (summary) showSuccess(`포장계획을 저장했습니다 (${summary}).`);
      if (overProducedLineNos.length > 0) {
        setWarning(`생산지시 잔량을 넘겨 담은 행이 있습니다(${overProducedLineNos.join(', ')}행). 확인해 주세요.`);
      }
      if (cancelFailed.length > 0) {
        setError(`일부 행을 뺄 수 없습니다(연결된 배치가 있으면 배합계획을 먼저 취소하세요).\n${cancelFailed.join('\n')}`);
      }
    });
  }, [loadAll, packageActive, packageBaseline, productionDt, removedPackageIds, runBusy, setError, setWarning, showSuccess]);

  const openBatchGenerateDialog = useCallback(() => {
    clearMessages();
    const selected = new Set(selectedPackageIds.map((id) => Number(id)));
    const rows = packageActive.filter((row) => selected.has(row.productionPackageId));
    if (rows.length === 0) return;
    if (rows.some((row) => row.productionPackageId < 0)) {
      setError('저장하지 않은 행이 섞여 있습니다. 먼저 저장한 뒤 배합계획을 생성해 주세요.');
      return;
    }
    const groupIds = new Set(rows.map((row) => row.groupMaterialId).filter((id): id is number => id !== null));
    const groups: BatchGenerateGroupDraft[] = batchPreview.groups
      .filter((group) => groupIds.has(group.groupMaterialId))
      .map((group) => ({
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
    if (groups.length === 0) {
      setError('같은 품군(반제품)으로 묶을 수 있는 포장계획 행을 체크해 주세요.');
      return;
    }
    setBatchGenerateGroups(groups);
    setBatchGenerateOpen(true);
  }, [batchPreview, clearMessages, packageActive, selectedPackageIds, setError]);

  const confirmBatchGenerate = useCallback((batchCounts: Record<number, number>) => {
    setBatchGenerateOpen(false);
    const selected = new Set(selectedPackageIds.map((id) => Number(id)));
    const groups = batchGenerateGroups
      .filter((group) => !group.blocked)
      .map((group) => ({
        groupMaterialId: group.groupMaterialId,
        packageIds: packageActive
          .filter((row) => selected.has(row.productionPackageId) && row.groupMaterialId === group.groupMaterialId)
          .map((row) => row.productionPackageId),
        batchCount: batchCounts[group.groupMaterialId] ?? 1,
      }));
    if (groups.length === 0) return;
    void runBusy(async () => {
      const created = await generateBatches({ groups });
      setSessionBatchIds((prev) => {
        const next = new Set(prev);
        created.forEach((item) => next.add(item.productionBatchId));
        return next;
      });
      setSessionBatchNos((prev) => {
        const next = new Set(prev);
        created.forEach((item) => next.add(item.batchNo));
        return next;
      });
      await loadAll(productionDt);
      showSuccess(`배합계획 ${created.length}건을 생성했습니다.`);
      setTabIndex(1);
    });
  }, [batchGenerateGroups, loadAll, packageActive, productionDt, runBusy, selectedPackageIds, showSuccess]);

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
      await loadAll(productionDt);
      showSuccess(`배치 ${changed.length}건의 수량을 저장했습니다.`);
    });
  }, [batchActive, batchBaseline, loadAll, productionDt, runBusy, showSuccess]);

  // 배치는 품군 자동체크 로직이 없어, 표시(F1Grid에 넘기는 값) 자체를 이번 세션에서 만든 것만으로 교체한다.
  const displayedBatches = useMemo(
    () => batchActive.filter((row) => sessionBatchIds.has(row.productionBatchId)),
    [batchActive, sessionBatchIds],
  );
  const displayedBatchBaseline = useMemo(
    () => batchBaseline.filter((row) => sessionBatchIds.has(row.productionBatchId)),
    [batchBaseline, sessionBatchIds],
  );

  return {
    productionDt,
    changeProductionDt,
    reloadServerDate,
    tabIndex,
    setTabIndex,
    loading,
    busy,
    validationMessages,
    warning,
    error,
    setError,
    clearMessages,

    packageGridRef,
    displayedPackages,
    selectedPackageIds,
    packageDirty,
    handlePackageSelectionChange,
    handlePackageChangesChange,
    savePackageChanges,
    removeSelectedPackages,

    batchGridRef,
    batchBaseline: displayedBatchBaseline,
    batchActive: displayedBatches,
    batchDirty,
    batchPreview,
    handleBatchChangesChange,
    saveBatchChanges,

    materialSummary,

    salesOrderPickerOpen,
    setSalesOrderPickerOpen,
    workStandardPickerOpen,
    setWorkStandardPickerOpen,
    addFromSalesOrder,
    addFromWorkStandard,

    batchGenerateOpen,
    setBatchGenerateOpen,
    batchGenerateGroups,
    openBatchGenerateDialog,
    confirmBatchGenerate,
  };
}

export type ProductionOrderCreateState = ReturnType<typeof useProductionOrderCreate>;

import { COMMON_DIALOG_BODY_PADDING } from '../../../../../shared/components/commonDialogLayout';
import { useNotification } from '../../../../../shared/context/notification';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { Alert, Box, Button, IconButton, InputAdornment, MenuItem, Paper, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import SaveIcon from '@mui/icons-material/Save';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import type { PermissionActionGroupDefinition } from '../../../../../shared/components/PermissionGroup';
import { PageHeader } from '../../../../../shared/components/PageHeader';
import { toPageLoadError, type PageLoadError } from '../../../../../shared/hooks/useInitialLoadState';
import { isApiNetworkError } from '../../../../../shared/services/apiErrors';
import { resetGridDecimalPolicyCache } from '../../../../../shared/services/gridDecimalPolicy.service';
import { PageLoadBoundary } from '../../../../../shared/components/PageLoadBoundary';
import { UnsavedChangesConfirmDialog } from '../../../../../shared/components/UnsavedChangesConfirmDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { DateEditor } from '../../../../../shared/components/f1-grid/editing/DateEditor';
import { normalizeDateInput } from '../../../../../shared/components/f1-grid/editing/dateInput';
import { getSystemDate } from '../../../../../shared/services/systemDateService';
import { CustomerPicker, MaterialPickerDialog } from '../../../../../shared/components/master-picker/MasterPickers';
import type { F1GridChanges, F1GridRef } from '../../../../../shared/components/f1-grid';
import { StockLotAssignDialog, StockPendingBanner, StockWarehouseField, type StockAllocation, useStockDecimalRule } from '../../../../../shared/components/stock-pick';
import { formatStockQty, isPositiveStockQty } from '../../../../../shared/components/stock-pick/stockDecimal';
import { searchOrderCustomers, searchOrderMaterials } from '../../../order/create/services/salesOrderMaster.service';
import { formatSalesOrderAmount, sumExactSalesAmounts } from '../../../order/create/data/salesOrderAmounts';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../shared/services/decimalColumnContract';
import { usePolicyDecimalStatus } from '../../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { useSalesOrderCommonCodes } from '../../../order/hooks/useSalesOrderCommonCodes';
import { SalesDecimalPolicyError } from '../../../shared/SalesDecimalPolicyError';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { DeliveryDetailGrid, type DeliveryStockColumns } from './components/DeliveryDetailGrid';
import { DeliveryStockShortageMessage } from './components/DeliveryStockShortageMessage';
import { DeliveryOtherWarehouseStock } from './components/DeliveryOtherWarehouseStock';
import { useOtherWarehouseStock } from './hooks/useOtherWarehouseStock';
import { activeDeliveryRows } from './data/deliveryDetailRows';
import {
  isFullyAllocated, isLegacyStockDelivery, normalizeStockQty, reservationsByWarehouse, SALES_DELIVERY_STOCK_SOURCE, silentlyPendingDetails, stockQtyOf, toLotPayload,
} from './data/deliveryStock';
import { useDeliveryStockAllocation } from './hooks/useDeliveryStockAllocation';
import { useDeliveryWarehouses } from './hooks/useDeliveryWarehouses';
import { SourceOrderPicker } from './components/SourceOrderPicker';
import {
  buildDeliveryPayload, setDeliveryDisplayRowNumbers, createDelivery, deleteDelivery, deliveryForm, emptyDelivery, getDelivery, newDeliveryRow,
  OverDeliveryConfirmationRequired, processDeliveryStock, sourceOrderForm, StockShortageConflict, updateDelivery, validateDelivery,
} from './services/salesDelivery.service';
import type { DeliveryForm, DeliveryItem, DeliveryPageProps, DeliveryPayload, DeliveryRow, SourceOrderRow } from './types/salesDelivery.types';

export type DeliveryEmbeddedActionState = {
  canSave: boolean; canDelete: boolean; saving: boolean; saveDisabled: boolean; deleteDisabled: boolean;
  save: () => void; remove: () => void;
};
type Props = DeliveryPageProps & {
  salesDeliveryId?: number;
  embedded?: boolean;
  mode?: 'view' | 'edit';
  onSaved?: (item: DeliveryItem) => void;
  onDeleted?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onEmbeddedActionsChange?: (actions: DeliveryEmbeddedActionState | null) => void;
};
const STOCK_CONFLICT_MESSAGE = '재고가 부족해 저장하지 못했습니다. 다른 사용자가 먼저 출고했을 수 있습니다. 가용재고를 다시 불러왔으니 확인한 뒤 다시 저장해 주세요.';
export function SalesDeliveryCreatePage({
  currentMenuName, content, breadcrumbItems, selectedMenuPermissions: permissions, salesDeliveryId,
  embedded = false, mode = 'edit', onSaved, onDeleted, onDirtyChange, onPendingChange, onEmbeddedActionsChange,
}: Props) {
  const { codes: commonCodes, loading: commonCodesLoading, error: commonCodesError } = useSalesOrderCommonCodes();
  const policyState = usePolicyDecimalStatus();
  const policy = policyState.rule;
  const amountRule = policy && ('places' in policy ? policy : policy.currency);
  const [form, setForm] = useState<DeliveryForm>(emptyDelivery);
  const [baseline, setBaseline] = useState(() => JSON.stringify(form));
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [gridKey, setGridKey] = useState(0);
  const [item, setItem] = useState<DeliveryItem | null>(null);
  const [savedId, setSavedId] = useState<number | undefined>(salesDeliveryId);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<PageLoadError | null>(null);
  const [dateRetry, setDateRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState('');
  const [dateError, setDateError] = useState('');
  const { showSuccess, showWarning } = useNotification();
  const [sourceOpen, setSourceOpen] = useState(false);
  const [materialOpen, setMaterialOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [confirm, setConfirm] = useState<'new' | 'delete' | null>(null);
  const [overDelivery, setOverDelivery] = useState<{ payload: DeliveryPayload; message: string } | null>(null);
  const [lotDialog, setLotDialog] = useState<DeliveryRow | null>(null);
  const [lotDialogError, setLotDialogError] = useState('');
  // LOT 창에서 다른 창고로 바꾼 직후인지. 새 창고의 FEFO 배정이 도착하면 창의 입력을 다시 채운다.
  const [lotSwitched, setLotSwitched] = useState(false);
  const { confirm: requestConfirmation, dialog } = useCommonConfirmDialog();
  const grid = useRef<F1GridRef<DeliveryRow>>(null);
  const busy = useRef(false);
  const materialPatch = useRef<((changes: Partial<DeliveryRow>) => void) | null>(null);
  const deliveryDateTouchedRef = useRef(false);
  const canRead = Boolean(permissions?.read);
  const canSave = canRead && mode !== 'view' && Boolean(savedId ? permissions?.update : permissions?.create);
  const canDelete = canRead && mode !== 'view' && Boolean(savedId && permissions?.delete);
  const policyReady = policyState.status === 'ready' || policyState.status === 'unmanaged';
  // 명세서가 발행되었거나 매출마감된 출하는 서버도 수정/삭제를 막는다(409). 화면도 미리 막고 이유를 보여 준다.
  const downstreamLocked = Boolean(item?.details?.some((detail) => detail.detailStatus === '명세서발행' || detail.detailStatus === '매출마감'));
  // 삭제는 자동 발행 명세서만 있으면 허용한다(서버가 명세서를 함께 삭제). 마감·수동 발행 명세서는 삭제도 막는다.
  const autoStatementNos = item?.autoStatementNos ?? [];
  const hasClosedDetail = Boolean(item?.details?.some((detail) => detail.detailStatus === '매출마감'));
  const cascadeDeletable = downstreamLocked && !hasClosedDetail && !item?.statementBlocksDelete && autoStatementNos.length > 0;
  const deleteLockedByDownstream = downstreamLocked && !cascadeDeletable;
  const editable = canSave && !pending && !loading && !locked && !downstreamLocked && !overDelivery && policyReady;
  // 재고 연동 이전 납품(상세가 모두 NA)은 재고 UI·경고를 보이지 않고 창고·LOT도 보내지 않는다. 신규 납품은 항상 연동한다.
  const stockLinked = !isLegacyStockDelivery(item);
  // 재고 미처리 행의 재고 처리는 명세서·매출마감이 있어도 수정 화면에서 할 수 있다(수량·단가는 그대로 잠김).
  const stockProcessAllowed = stockLinked && mode === 'edit' && canSave && Boolean(savedId) && !pending && !loading
    && !locked && !overDelivery && policyReady;
  const warehouses = useDeliveryWarehouses(canRead && mode !== 'view');
  // 출하수량은 영업 정책(GRID_DECIMAL_SALES)을, 재고 연계 수량(가용·LOT 배정·부족)은 재고관리 정책(GRID_DECIMAL_STOCK)을 따른다.
  // 두 정책 자릿수가 달라도 배정 합계 일치 판정은 정확한 십진 문자열로 한다.
  const stockDecimalRule = useStockDecimalRule();
  const headerWarehouseRef = useRef(warehouses.headerWarehouseId);
  useEffect(() => { headerWarehouseRef.current = warehouses.headerWarehouseId; }, [warehouses.headerWarehouseId]);
  // 출하 LOT 수량은 서버가 출하수량(deliveryQty, 영업 정책) 규칙으로 검증하므로 입력 자릿수는 그 자릿수를 넘지 않는다.
  const deliveryQtyPlaces = policy ? resolveDecimalColumn(getDecimalColumnContract('sales.delivery').deliveryQty, policy).places : undefined;
  // LOT 자동 배정 자릿수 p = min(재고 수량 자릿수, 출하수량 자릿수). 각 LOT 배정을 p 자리로 내리고 남은 수량은 다음 LOT로 넘긴다.
  const stockQtyPlaces = Math.min(stockDecimalRule.places, deliveryQtyPlaces ?? stockDecimalRule.places);
  const stock = useDeliveryStockAllocation({
    enabled: stockLinked,
    excludeSource: savedId ? { sourceType: SALES_DELIVERY_STOCK_SOURCE, sourceId: savedId } : undefined,
    qtyPlaces: stockQtyPlaces,
    onError: setError,
  });
  const resetStock = stock.reset;
  const dirty = JSON.stringify(form) !== baseline || stock.dirty;
  useUnsavedChangesBeforeUnload(dirty);
  const blocker = useBlocker(!embedded && (dirty || pending));
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useEffect(() => onPendingChange?.(pending), [pending, onPendingChange]);
  const policyRef = useRef(policy);
  const amountRuleRef = useRef(amountRule);
  policyRef.current = policy; amountRuleRef.current = amountRule;
  const applyForm = useCallback((next: DeliveryForm, linked = true, deliveryId?: number) => {
    if (next.deliveryDt) deliveryDateTouchedRef.current = true;
    setForm(next); setRows(next.details); setGridKey((value) => value + 1);
    setBaseline(JSON.stringify(next)); setSelectedIds([]); setDateError('');
    setLotDialog(null);
    resetStock(next.details, linked, mode !== 'view',
      deliveryId ? { sourceType: SALES_DELIVERY_STOCK_SOURCE, sourceId: deliveryId } : undefined);
  }, [resetStock, mode]);
  const applyItem = useCallback((next: DeliveryItem) => {
    setItem(next); setSavedId(next.salesDeliveryId); setLocked(false);
    applyForm(deliveryForm(next, amountRuleRef.current, policyRef.current), !isLegacyStockDelivery(next), next.salesDeliveryId);
  }, [applyForm]);
  const load = useCallback(async (id: number) => {
    setLoading(true); setLoadError(null); setError('');
    try { applyItem(await getDelivery(id)); }
    catch (cause) {
      setLoadError(toPageLoadError(cause));
    } finally { setLoading(false); }
  }, [applyItem]);
  useEffect(() => {
    if (salesDeliveryId != null) return;
    let active = true;
    void getSystemDate()
      .then((date) => {
        if (active) setLoadError(null);
        if (!active || deliveryDateTouchedRef.current) return;
        deliveryDateTouchedRef.current = true;
        setForm((current) => ({ ...current, deliveryDt: date }));
        setBaseline((current) => JSON.stringify({
          ...(JSON.parse(current) as DeliveryForm),
          deliveryDt: date,
        }));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (isApiNetworkError(cause)) { setLoadError('network'); return; }
        setError(cause instanceof Error
          ? `서버 기준일을 불러오지 못했습니다. ${cause.message}`
          : '서버 기준일을 불러오지 못했습니다.');
      });
    return () => { active = false; };
  }, [salesDeliveryId, dateRetry]);
  useEffect(() => {
    if (salesDeliveryId != null && canRead) void load(salesDeliveryId);
  }, [salesDeliveryId, canRead, load]);
  const change = <K extends keyof DeliveryForm>(key: K, value: DeliveryForm[K]) => {
    if (key === 'deliveryDt') deliveryDateTouchedRef.current = true;
    setForm((current) => ({ ...current, [key]: value })); setError('');
  };
  const syncStock = stock.sync;
  const handleChanges = useCallback((changes: F1GridChanges<DeliveryRow>) => {
    const active = activeDeliveryRows(rows, changes);
    setForm((current) => ({ ...current, details: active }));
    // 품목·창고·수량이 바뀐 행은 FEFO로 다시 배정한다(직접 지정 LOT는 차이만 조정).
    syncStock(active);
  }, [rows, syncStock]);
  /** 새 행은 헤더 출고창고(입력 편의 기본값)를 물려받는다. */
  const createRow = useCallback((): DeliveryRow => ({
    ...newDeliveryRow(), warehouseId: stockLinked ? headerWarehouseRef.current : '',
  }), [stockLinked]);
  /** 헤더 출고창고를 바꾸면 이 행만 창고를 바꾼 행을 빼고 모든 행에 다시 적용한다. */
  const changeHeaderWarehouse = (value: string) => {
    warehouses.setHeaderWarehouseId(value);
    const current = grid.current?.getActiveRows() ?? form.details;
    if (!current.some((row) => !row.warehouseManual && row.warehouseId !== value)) return;
    const next = current.map((row) => (row.warehouseManual ? row
      : { ...row, warehouseId: value, warehouseName: warehouses.labelOf(value) || null }));
    setRows(next); setForm((value2) => ({ ...value2, details: next })); setGridKey((key) => key + 1);
    syncStock(next);
  };
  const openMaterial = useCallback((patch: (changes: Partial<DeliveryRow>) => void) => {
    materialPatch.current = patch; setMaterialOpen(true);
  }, []);
  const reset = async () => {
    setItem(null); setSavedId(undefined); setLocked(false); setLoadError(null);
    setError(''); setConfirm(null); setOverDelivery(null);
    setPending(true);
    deliveryDateTouchedRef.current = false;
    try {
      applyForm(emptyDelivery(await getSystemDate()));
    } catch (cause) {
      applyForm(emptyDelivery());
      setError(cause instanceof Error
        ? `서버 기준일을 불러오지 못했습니다. ${cause.message}`
        : '서버 기준일을 불러오지 못했습니다.');
    } finally {
      setPending(false);
    }
  };
  const refreshAllStock = stock.refreshAll;
  const rememberWarehouse = warehouses.remember;
  const savePayload = useCallback(async (payload: DeliveryPayload) => {
    if (busy.current || !canSave || !policyReady) return;
    busy.current = true; setPending(true); setError('');
    try {
      const saved = savedId
        ? await updateDelivery(savedId, payload)
        : await createDelivery(payload);
      setSavedId(saved.salesDeliveryId);
      setItem(saved);
      setLocked(true);
      if (payload.allowStockPending !== undefined) rememberWarehouse(headerWarehouseRef.current);
      try {
        const detail = await getDelivery(saved.salesDeliveryId);
        applyItem(detail);
        // LOT를 배정해 보낸 행이 서버에서 재고 미처리로 저장되면(그 사이 재고 부족) 성공으로 넘기지 않고 알린다.
        const silent = payload.allowStockPending ? silentlyPendingDetails(payload, detail) : [];
        if (silent.length > 0) {
          const names = silent.map((row) => `${row.materialCode ?? ''} ${row.materialName ?? ''}`.trim() || `${row.lineNo}행`).join(', ');
          showWarning(`출하가 저장되었습니다. 출하번호: ${detail.deliveryNo}. 다음 품목은 저장 중 재고가 부족해 재고 미처리로 저장되었습니다: ${names}`);
        } else {
          showSuccess(`출하가 저장되었습니다. 출하번호: ${detail.deliveryNo}`);
        }
        onSaved?.(detail);
      } catch {
        setError(`출하는 저장되었지만 다시 불러오지 못했습니다. 출하번호: ${saved.deliveryNo}. 재조회를 눌러 주세요.`);
      }
    } catch (cause) {
      if (cause instanceof OverDeliveryConfirmationRequired) {
        setOverDelivery({ payload, message: cause.message });
      } else if (cause instanceof StockShortageConflict) {
        // 입력은 그대로 두고 가용재고·제안을 다시 받아 부족 행을 다시 보여 준다.
        setError(`${STOCK_CONFLICT_MESSAGE} ${cause.message}`.trim());
        refreshAllStock(grid.current?.getActiveRows() ?? []);
      } else {
        setError(cause instanceof Error ? cause.message : '출하 저장에 실패했습니다.');
      }
    }
    finally { busy.current = false; setPending(false); }
  }, [showSuccess, showWarning, canSave, policyReady, savedId, applyItem, onSaved, refreshAllStock, rememberWarehouse]);
  const settleStock = stock.settle;
  const mergeStock = stock.merge;
  const save = useCallback(async () => {
    if (!editable || (savedId !== undefined && !dirty) || busy.current) return;
    const deliveryDt = normalizeDateInput(form.deliveryDt);
    setDateError(deliveryDt ? '' : form.deliveryDt.trim()
      ? '올바른 출하일자를 입력해 주세요.' : '출하일자를 입력해 주세요.');
    if (!deliveryDt) return;
    const current = { ...form, deliveryDt, details: grid.current?.getActiveRows() ?? form.details };
    const message = validateDelivery(current, policy);
    const gridValid = grid.current?.validate() ?? true;
    if (message || !gridValid) { if (message) setError(message); return; }
    let allowPending = false;
    if (stockLinked) {
      // 마지막 셀 변경의 배정 조회까지 끝난 값으로 판단한다.
      syncStock(current.details);
      await settleStock();
      current.details = mergeStock(current.details);
      const shortages = current.details.filter((row) => row.stockStatus !== 'PENDING' && !isFullyAllocated(row));
      if (shortages.length > 0) {
        const confirmed = await requestConfirmation({
          title: '⚠ 재고가 부족한 품목이 있습니다',
          description: <DeliveryStockShortageMessage rows={shortages} decimalRule={stockDecimalRule} places={stockQtyPlaces} />,
          confirmLabel: '경고 확인, 재고 미처리로 저장',
          cancelLabel: '돌아가서 수정',
        });
        if (!confirmed) return;
        allowPending = true;
      }
    }
    const payload = buildDeliveryPayload(current, policy, { linked: stockLinked, allowPending });
    if (current.deliveryType === 'ORDER') {
      setDeliveryDisplayRowNumbers(payload, current.details, grid.current?.getRows() ?? current.details);
    }
    await savePayload(payload);
  }, [editable, form, savePayload, policy, savedId, dirty, stockLinked, syncStock, settleStock, mergeStock, requestConfirmation, stockDecimalRule, stockQtyPlaces]);
  /** 재고 처리 수량은 서버가 저장된 상세 수량을 쓰므로 편집 중인 값이 아니라 저장된 수량을 기준으로 한다. */
  const savedQtyOf = useCallback((row: DeliveryRow) => item?.details?.find(
    (detail) => detail.salesDeliveryDetailId === row.salesDeliveryDetailId)?.deliveryQty, [item]);
  /** 재고 미처리 행에 배정한 LOT로 바로 재고 처리(오늘 날짜 출고)한다. 일반 저장과 별도 경로다. */
  const processPendingRow = useCallback(async (row: DeliveryRow, allocations: StockAllocation[]) => {
    if (!stockProcessAllowed || !savedId || busy.current) return;
    if (!row.salesDeliveryDetailId || !row.warehouseId) {
      setLotDialogError('출고창고를 선택하고 LOT를 배정해 주세요.');
      return;
    }
    const label = `${row.materialCode ?? ''} ${row.materialName ?? ''}`.trim();
    const confirmed = await requestConfirmation({
      title: '재고 처리',
      description: `${label} ${formatStockQty(stockQtyOf(savedQtyOf(row) ?? row.deliveryQty), stockDecimalRule)}을(를) 오늘 날짜로 재고에서 출고합니다.`
        + (dirty ? ' 저장하지 않은 다른 변경 내용은 반영되지 않고 다시 불러옵니다.' : '') + ' 재고 처리하시겠습니까?',
      confirmLabel: '재고 처리하기',
    });
    if (!confirmed) return;
    busy.current = true; setPending(true); setError(''); setLotDialogError('');
    try {
      const processed = await processDeliveryStock(savedId, { details: [{
        salesDeliveryDetailId: row.salesDeliveryDetailId, warehouseId: Number(row.warehouseId), lots: toLotPayload(allocations),
      }] });
      let detail = processed;
      try { detail = await getDelivery(savedId); } catch { /* 처리 응답의 납품으로 보여 준다. */ }
      applyItem(detail);
      showSuccess(`재고 처리되었습니다. 출하번호: ${detail.deliveryNo}`);
      onSaved?.(detail);
    } catch (cause) {
      if (cause instanceof StockShortageConflict) {
        setLotDialogError(`${STOCK_CONFLICT_MESSAGE} ${cause.message}`.trim());
        refreshAllStock([row]);
      } else {
        setLotDialogError(cause instanceof Error ? cause.message : '재고 처리에 실패했습니다.');
      }
    } finally { busy.current = false; setPending(false); }
  }, [stockProcessAllowed, savedId, requestConfirmation, dirty, applyItem, showSuccess, onSaved, refreshAllStock, stockDecimalRule, savedQtyOf]);
  const requestDelete = useCallback(() => setConfirm('delete'), []);
  const deleteDisabled = pending || loading || locked || deleteLockedByDownstream || Boolean(overDelivery);
  useEffect(() => {
    if (embedded) onEmbeddedActionsChange?.({
      canSave, canDelete, saving: pending, saveDisabled: !editable || (savedId !== undefined && !dirty), deleteDisabled,
      save: () => void save(), remove: requestDelete,
    });
  }, [embedded, onEmbeddedActionsChange, canSave, canDelete, pending, editable, savedId, dirty, deleteDisabled, save, requestDelete]);
  useEffect(() => () => onEmbeddedActionsChange?.(null), [onEmbeddedActionsChange]);
  const remove = async () => {
    setConfirm(null);
    if (!canDelete || !savedId || busy.current) return;
    busy.current = true; setPending(true); setError('');
    try { await deleteDelivery(savedId); await reset(); showSuccess('출하가 삭제되었습니다.'); onDeleted?.(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '출하 삭제에 실패했습니다.'); }
    finally { busy.current = false; setPending(false); }
  };
  const selectSource = useCallback((source: SourceOrderRow[]) => {
    try {
      const next = sourceOrderForm(source, form.deliveryDt, amountRule, policy);
      const header = headerWarehouseRef.current;
      const withWarehouse = { ...next, details: next.details.map((row) => ({ ...row, warehouseId: header })) };
      setForm(withWarehouse); setRows(withWarehouse.details); setGridKey((value) => value + 1);
      setSelectedIds([]); setSourceOpen(false); setError('');
      syncStock(withWarehouse.details);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '출하 금액을 계산할 수 없습니다.');
    }
  }, [amountRule, policy, form.deliveryDt, syncStock]);
  const handleCalculationError = useCallback((cause: Error) => setError(cause.message), []);
  const lotEditable = useCallback((row: DeliveryRow) => editable || (stockProcessAllowed && row.stockStatus === 'PENDING'),
    [editable, stockProcessAllowed]);
  const ensureLots = stock.ensureLots;
  const openLot = useCallback((row: DeliveryRow) => {
    setLotDialogError('');
    setLotDialog(row); setLotSwitched(false);
    if (mode !== 'view' && lotEditable(row)) ensureLots(row);
  }, [mode, lotEditable, ensureLots]);
  const stockColumns = useMemo<DeliveryStockColumns | undefined>(() => (stockLinked ? {
    entries: stock.entries,
    warehouseOptions: warehouses.options,
    showAvailable: mode !== 'view',
    canEditWarehouse: lotEditable,
    chipReadOnly: (row) => mode === 'view' || !lotEditable(row),
    onOpenLot: openLot,
    decimalRule: stockDecimalRule,
  } : undefined), [stockLinked, stock.entries, warehouses.options, mode, lotEditable, openLot, stockDecimalRule]);
  const pendingRows = stockLinked ? form.details.filter((row) => row.stockStatus === 'PENDING') : [];
  const actions: PermissionActionGroupDefinition[] = [
    { key: 'write', actions: [
      { label: '신규', icon: NoteAddOutlinedIcon, visible: Boolean(permissions?.create) && mode !== 'view',
        disabled: pending || loading || Boolean(overDelivery), onClick: () => dirty ? setConfirm('new') : reset() },
      { label: '저장', icon: SaveIcon, visible: canSave, saving: pending,
        disabled: !editable || (savedId !== undefined && !dirty), onClick: () => void save() },
    ] },
    { key: 'delete', actions: [
      { label: '삭제', icon: DeleteForeverOutlinedIcon, visible: Boolean(permissions?.delete) && mode !== 'view', disabled: !canDelete || deleteDisabled, onClick: requestDelete },
    ] },
  ];
  let totals: ReturnType<typeof sumExactSalesAmounts> | null;
  const contract = getDecimalColumnContract('sales.delivery');
  const summaryRules = policy && {
    supplyAmount: resolveDecimalColumn(contract.supplyAmt, policy),
    vatAmount: resolveDecimalColumn(contract.vatAmt, policy),
    totalAmount: resolveDecimalColumn(contract.deliveryTotal, policy),
  };
  try {
    const lines = form.details.map((row) => ({
      supplyAmount: row.supplyAmt, vatAmount: row.vatAmt, totalAmount: row.totalAmt,
    }));
    totals = amountRule ? sumExactSalesAmounts(lines, amountRule, summaryRules) : null;
  } catch {
    totals = null;
  }
  const lotRow = lotDialog;
  const lotEntry = lotRow ? stock.entries[lotRow.rowId] : undefined;
  const lotReadOnly = !lotRow || mode === 'view' || !lotEditable(lotRow);
  // 재고 미처리 행의 재고 처리는 저장된 수량 기준이다. 편집 중 수량이 다르면 알려 준다.
  const lotSavedQty = lotRow?.stockStatus === 'PENDING' ? savedQtyOf(lotRow) : undefined;
  const lotRequiredQty = normalizeStockQty(stockQtyOf(lotSavedQty ?? lotRow?.deliveryQty));
  const lotQtyEdited = lotSavedQty !== undefined && lotRequiredQty !== normalizeStockQty(stockQtyOf(lotRow?.deliveryQty));
  // 재고가 부족한 행이면 다른 창고별 가용재고를 보여 주고 눌러서 그 행의 출고창고를 바꿀 수 있게 한다(설계 5.3).
  const otherWarehouses = useOtherWarehouseStock({
    enabled: Boolean(stockLinked && mode !== 'view' && lotRow?.warehouseId && lotEntry && !lotEntry.loading
      && isPositiveStockQty(lotEntry.shortageQty)),
    materialId: lotRow?.materialId,
    warehouseId: lotRow?.warehouseId ?? '',
    warehouseOptions: warehouses.options,
    reservations: lotRow ? reservationsByWarehouse(form.details, stock.entries, lotRow.rowId, lotRow.materialId, lotRow.stockStatus) : undefined,
    // 미처리 행은 재고 처리 API가 제외 원천 없이 판단하므로 이 납품의 출고분을 되돌려 보여 주지 않는다.
    excludeSource: savedId && lotRow?.stockStatus !== 'PENDING'
      ? { sourceType: SALES_DELIVERY_STOCK_SOURCE, sourceId: savedId } : undefined,
  });
  /** 다른 창고 안내에서 고른 창고로 이 행만 바꾸고(헤더 기본값을 따라가지 않게) FEFO를 다시 받는다. 창은 열어 둔 채 새 배정을 보여 준다. */
  const selectLotWarehouse = (row: DeliveryRow, warehouseId: string) => {
    if (mode === 'view' || !lotEditable(row)) return;
    const current = grid.current?.getActiveRows() ?? form.details;
    const next = current.map((item) => (item.rowId === row.rowId
      ? { ...item, warehouseId, warehouseManual: true, warehouseName: warehouses.labelOf(warehouseId) || null } : item));
    setRows(next); setForm((value) => ({ ...value, details: next })); setGridKey((key) => key + 1);
    setLotDialog(next.find((item) => item.rowId === row.rowId) ?? null); setLotDialogError(''); setLotSwitched(true);
    syncStock(next);
  };
  if (!canRead) return <Alert severity="warning">출하등록 조회 권한이 없습니다.</Alert>;
  return <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
    {!embedded ? <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]} description={content.description} actionGroups={actions} /> : null}
    <Box role="region" aria-label="출하 입력 내용" aria-busy={pending || loading}
      sx={{ ...(embedded ? COMMON_DIALOG_BODY_PADDING : { px: 2, pt: 2, pb: 2 }),
        display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1, overflowX: 'hidden', overflowY: 'auto', gap: 2 }}>
      <PageLoadBoundary loading={loading} error={loadError ?? (policyState.network ? 'network' : null)} label="출하등록"
        onRetry={() => { if (policyState.network) resetGridDecimalPolicyCache(); if (savedId) void load(savedId); else setDateRetry((value) => value + 1); }}>
      {/* 상단 메시지는 우선순위대로 하나만: 소수점 정책 → 처리 오류 */}
      <PageMessageSlot>
        {policyState.status === 'error' && !policyState.network
          ? <SalesDecimalPolicyError status={policyState.status} network={policyState.network} /> : null}
        {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
      </PageMessageSlot>
      {downstreamLocked ? <Alert severity="info">{cascadeDeletable
          ? `거래명세서가 발행된 출하는 수정할 수 없습니다. 삭제하면 자동 발행된 거래명세서(${autoStatementNos.join(', ')})도 함께 삭제됩니다.`
          : '거래명세서가 발행되었거나 매출마감된 출하는 수정/삭제할 수 없습니다. 명세서(또는 마감)를 먼저 취소해 주세요.'}
        {pendingRows.length > 0 && stockProcessAllowed ? ' 재고 미처리 품목의 재고 처리는 할 수 있습니다.' : ''}</Alert> : null}
      {pendingRows.length > 0 ? <StockPendingBanner count={pendingRows.length}
        onProcess={stockProcessAllowed ? () => {
          const target = (grid.current?.getActiveRows() ?? form.details).find((row) => row.stockStatus === 'PENDING');
          if (target) openLot(target);
        } : undefined} /> : null}
      {locked && savedId ? <Button startIcon={<SearchIcon />} disabled={pending || loading} onClick={() => void load(savedId)}>재조회</Button> : null}
      {loading ? <Typography role="status">출하를 불러오는 중입니다.</Typography> : null}
        <Paper variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>출하 기본정보</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, columnGap: 2, rowGap: 1,
            '& > .MuiFormControl-root': { m: 0 }, '& > .MuiStack-root': { mt: 0 } }}>
            <TextField size="small" label="출하번호" value={item?.deliveryNo ?? '저장 시 자동 채번'} slotProps={{ input: { readOnly: true } }}
              sx={{ '& .MuiInputBase-input': { fontSize: { xs: '0.75rem', sm: '1rem' } } }} />
            <DateEditor label="출하일자" variant="outlined" autoFocus={false} required
              value={form.deliveryDt} disabled={!editable} error={Boolean(dateError)} helperText={dateError}
              onChange={(value) => { change('deliveryDt', value); setDateError(''); }}
              onBlur={() => {
                const normalized = normalizeDateInput(form.deliveryDt);
                if (normalized) change('deliveryDt', normalized);
                setDateError(normalized ? '' : form.deliveryDt.trim()
                  ? '올바른 출하일자를 입력해 주세요.' : '출하일자를 입력해 주세요.');
              }} />
            <CustomerPicker required disabled={!editable || Boolean(savedId) || form.deliveryType === 'ORDER'} triggerMode="icon"
              value={form.customerId ? { id: form.customerId, code: form.customerCode, name: form.customerName } : null}
              search={searchOrderCustomers} onChange={(customer) => {
                setForm((current) => ({ ...current, customerId: customer.id, customerCode: customer.code, customerName: customer.name }));
              }} />
            <TextField select size="small" label="출하구분" value={form.deliveryType} disabled={!editable || Boolean(savedId)}
              onChange={async (event) => {
                const deliveryType = event.target.value as DeliveryForm['deliveryType'];
                if (
                  form.details.length &&
                  !(await requestConfirmation({
                    description: '출하구분을 변경하면 거래처와 상세가 초기화됩니다. 계속하시겠습니까?',
                  }))
                ) {
                  return;
                }
                const next = { ...emptyDelivery(form.deliveryDt), deliveryType };
                setForm(next); setRows([]); setGridKey((value) => value + 1);
              }}>
              <MenuItem value="DIRECT">직출하</MenuItem><MenuItem value="ORDER">수주출하</MenuItem>
            </TextField>
            <TextField fullWidth size="small" label="연결 수주번호" value={form.orderNo}
              slotProps={{ input: { readOnly: true, endAdornment: form.deliveryType === 'ORDER' ? <InputAdornment position="end">
                <Tooltip title="수주 선택"><span><IconButton size="small" aria-label="수주 선택" disabled={!editable || Boolean(savedId)}
                  onClick={() => setSourceOpen(true)}><SearchIcon fontSize="small" /></IconButton></span></Tooltip>
              </InputAdornment> : null } }} />
            {stockLinked && mode !== 'view' ? <StockWarehouseField value={warehouses.headerWarehouseId} options={warehouses.options}
              onChange={changeHeaderWarehouse} disabled={!editable} error={Boolean(warehouses.error)}
              helperText={warehouses.error || '전체 행 기본값(저장 안 함)'} /> : null}
            <TextField size="small" label="출하장소" value={form.deliveryPlace} disabled={!editable} onChange={(event) => change('deliveryPlace', event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
            <TextField select size="small" label="배송방법" value={form.deliveryMethod}
              error={Boolean(commonCodesError)} helperText={commonCodesError || undefined}
              disabled={!editable || commonCodesLoading || Boolean(commonCodesError)}
              onChange={(event) => change('deliveryMethod', event.target.value)}>
              <MenuItem value="">선택 안 함</MenuItem>
              {form.deliveryMethod && !commonCodes.deliveryMethodOptions.some(({ value }) => value === form.deliveryMethod)
                ? <MenuItem value={form.deliveryMethod}>{form.deliveryMethod}</MenuItem> : null}
              {commonCodes.deliveryMethodOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </TextField>
            <TextField size="small" label="비고" multiline minRows={2} sx={{ gridColumn: '1 / -1' }} value={form.remark} disabled={!editable} onChange={(event) => change('remark', event.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
          </Box>
        </Paper>
        <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: '1 0 auto', minHeight: 320, minWidth: 0, borderRadius: 1, overflow: 'hidden' }}>
        <Box data-testid="sales-delivery-detail-toolbar" sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1, alignItems: 'center', p: 2, pb: 1 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>출하 상세</Typography>
            <Typography variant="caption" color="text.secondary">{mode === 'view' ? '출하 품목 내역입니다.' : '행을 추가해 품목을 선택하세요. 마우스 오른쪽 버튼으로 행을 삭제할 수 있습니다.'}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {canSave && form.deliveryType === 'DIRECT' ? <>
            <Button size="small" variant="outlined" startIcon={<AddIcon />} disabled={!editable} onClick={() => grid.current?.addRow()}>상세 행 추가</Button>
            <Button size="small" variant="outlined" startIcon={<SearchIcon />} disabled={!editable || selectedIds.length !== 1} onClick={() => {
              const row = grid.current?.getSelectedRows()[0];
              if (!row) return;
              materialPatch.current = (patch) => {
                grid.current?.setCellValue(row.rowId, 'materialCode', {
                  id: patch.materialId, code: patch.materialCode, name: patch.materialName,
                });
              };
              setMaterialOpen(true);
            }}>품목 선택</Button>
          </> : null}
          </Box>
        </Box>
        <Box sx={{ flex: '1 0 260px', minHeight: 260, minWidth: 0, overflow: 'hidden', px: 2 }}>
          <DeliveryDetailGrid key={gridKey} gridRef={grid} rows={rows} disabled={!editable} source={form.deliveryType === 'ORDER'}
            onChanges={handleChanges} onSelection={setSelectedIds} onMaterial={openMaterial} onCalculationError={handleCalculationError}
            stock={stockColumns} createRow={createRow} />
        </Box>
        <Box aria-label="출하 금액 합계" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1, p: 2 }}>
          {([['공급가 합계', totals?.supplyAmount, summaryRules?.supplyAmount], ['부가세 합계', totals?.vatAmount, summaryRules?.vatAmount], ['총 합계', totals?.totalAmount, summaryRules?.totalAmount]] as const).map(([label, amount, displayRule]) => (
            <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1 }}>
              <Typography variant="body2" color="text.secondary">{label}</Typography>
              <Typography variant="body1" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{amount === undefined ? (amountRule ? '계산 범위 초과' : '-') : formatSalesOrderAmount(amount, displayRule ?? amountRule)}</Typography>
            </Box>
          ))}
        </Box>
        </Paper>
      </PageLoadBoundary>
    </Box>
    {sourceOpen ? <SourceOrderPicker open onClose={() => setSourceOpen(false)} onSelect={selectSource} /> : null}
    <MaterialPickerDialog open={materialOpen} search={searchOrderMaterials} onClose={() => setMaterialOpen(false)}
      onChange={(material) => {
        materialPatch.current?.({ materialId: material.id, materialCode: material.code, materialName: material.name });
        setMaterialOpen(false); materialPatch.current = null;
      }} />
    {lotRow ? <StockLotAssignDialog open onClose={() => { setLotDialog(null); setLotSwitched(false); }}
      inputPlaces={deliveryQtyPlaces}
      resetKey={lotSwitched ? `${lotRow.warehouseId}|${lotEntry?.loading ? 'loading' : 'ready'}` : lotRow.rowId}
      materialLabel={`${lotRow.materialCode ?? ''} ${lotRow.materialName ?? ''}`.trim()}
      warehouseName={warehouses.labelOf(lotRow.warehouseId) || lotRow.warehouseName || ''}
      requiredQty={lotRequiredQty}
      lots={lotReadOnly ? (lotRow.savedLots ?? []) : lotEntry?.lots ?? []}
      value={lotEntry?.allocations ?? lotRow.allocations}
      readOnly={lotReadOnly} loading={Boolean(lotEntry?.loading)} decimalRule={stockDecimalRule}
      notice={(
        <>
          {lotQtyEdited ? (
            <Alert severity="info" sx={{ mb: 1 }}>
              저장된 수량 {formatStockQty(lotRequiredQty, stockDecimalRule)} 기준으로 재고 처리합니다. 수량 변경은 저장 후 반영됩니다.
            </Alert>
          ) : null}
          {!lotReadOnly && lotEntry?.reservedQty && isPositiveStockQty(lotEntry.reservedQty) ? (
            <Alert severity="info" sx={{ mb: 1 }}>
              같은 출하의 다른 행 배정 {formatStockQty(lotEntry.reservedQty, stockDecimalRule)} 제외
            </Alert>
          ) : null}
          <DeliveryOtherWarehouseStock {...otherWarehouses} readOnly={lotReadOnly} decimalRule={stockDecimalRule}
            onSelect={(warehouseId) => selectLotWarehouse(lotRow, warehouseId)} />
        </>
      )}
      error={lotDialogError || (!lotReadOnly && !lotRow.warehouseId ? '출고창고를 먼저 선택해 주세요.' : '')}
      onApply={(allocations) => {
        if (lotRow.stockStatus === 'PENDING') { void processPendingRow(lotRow, allocations); return; }
        stock.applyManual(lotRow.rowId, allocations); setLotDialog(null);
      }} /> : null}
    <UnsavedChangesConfirmDialog open={confirm !== null} title={confirm === 'delete' ? '출하 삭제' : '저장하지 않은 변경사항'}
      description={confirm === 'delete'
        ? (autoStatementNos.length > 0 ? `이 출하와 거래명세서(${autoStatementNos.join(', ')})를 함께 삭제하시겠습니까?` : '이 출하를 삭제하시겠습니까?') : '입력 내용을 버리고 신규 문서를 작성하시겠습니까?'}
      onCancel={() => setConfirm(null)} onContinue={() => confirm === 'delete' ? void remove() : reset()} />
    <UnsavedChangesConfirmDialog open={overDelivery !== null} title="초과출하 확인"
      dialogTitleId="over-delivery-confirm-title"
      description={`${overDelivery?.message ?? ''} 수주·계획수량은 변경하지 않고 실제 출하수량으로 저장합니다. 초과출하로 저장하시겠습니까?`}
      continueLabel="초과출하 저장" confirmButtonColor="warning" disableContinue={pending}
      onCancel={() => setOverDelivery(null)}
      onContinue={() => {
        if (!overDelivery || busy.current) return;
        const payload = { ...overDelivery.payload, overDeliveryConfirmed: true };
        setOverDelivery(null);
        void savePayload(payload);
      }} />
    <UnsavedChangesConfirmDialog open={blocker.state === 'blocked'} disableContinue={pending}
      onCancel={() => blocker.state === 'blocked' && blocker.reset()}
      onContinue={() => blocker.state === 'blocked' && blocker.proceed()} />
    {dialog}
  </Box>;
}

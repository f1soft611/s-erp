import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import PlaylistRemoveIcon from '@mui/icons-material/PlaylistRemove';
import SaveIcon from '@mui/icons-material/Save';
import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import { COMMON_DIALOG_BODY_PADDING } from '../../../../shared/components/commonDialogLayout';
import { useNotification } from '../../../../shared/context/notification';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { usePolicyDecimalStatus } from '../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { resetGridDecimalPolicyCache } from '../../../../shared/services/gridDecimalPolicy.service';
import { useInitialLoadTracker } from '../../../../shared/hooks/useInitialLoadTracker';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../shared/components/f1-grid';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import {
  LocationSelectDialog,
  UNASSIGNED_LOCATION_NAME,
  fetchLocationDefaults,
} from '../../../../shared/components/location-picker';
import { usePageMessages } from '../../../../shared/hooks/usePageMessages';
import { useServerDateDefault } from '../../../../shared/hooks/useServerDateDefault';
import { FormDateField } from '../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../shared/components/formDateUtils';
import { fetchMyProfile } from '../../../dashboard/services/profileSettings.service';
import type { PurchaseOutboundSelectOption } from '../request/types/purchaseOutboundRequest.types';
import { PurchaseOutboundLotPicker } from './components/PurchaseOutboundLotPicker';
import { PurchaseOutboundRequestPicker } from './components/PurchaseOutboundRequestPicker';
import {
  CLEARED_LOT_PATCH,
  createPurchaseOutboundColumns,
  type PurchaseOutboundRow,
} from './data/purchaseOutboundColumns';
import {
  buildOutboundPayload,
  cancelPurchaseOutbound,
  candidateToRow,
  createPurchaseOutbound,
  detailsToRows,
  fetchOutboundLotSuggestion,
  fetchWarehouseOptions,
  getPurchaseOutbound,
  suggestionToRows,
  updatePurchaseOutbound,
  validateOutboundInput,
  withStoredStockQty,
} from './services/purchaseOutbound.service';
import type { PurchaseOutboundCandidate, PurchaseOutboundItem } from './types/purchaseOutbound.types';

export type PurchaseOutboundPageMode = 'create' | 'edit' | 'view';

export type PurchaseOutboundEmbeddedActionState = {
  canSave: boolean;
  saveDisabled: boolean;
  canCancel: boolean;
  cancelDisabled: boolean;
  saving: boolean;
  save: () => void;
  cancelOutbound: () => void;
};

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
  /** 'view'는 읽기 전용, 'edit'는 저장된 출고 수정, 'create'는 신규 등록 */
  mode?: PurchaseOutboundPageMode;
  /** 지정 시 마운트 후 해당 출고를 불러온다 */
  purchaseOutboundId?: number;
  /** 현황 화면의 다이얼로그 안에서 쓸 때 페이지 헤더·신규 버튼·라우트 이탈 가드를 숨긴다 */
  embedded?: boolean;
  onSaved?: (item: PurchaseOutboundItem) => void;
  onCanceled?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onEmbeddedActionsChange?: (state: PurchaseOutboundEmbeddedActionState | null) => void;
};

function formatQty(value: number): string {
  return value.toLocaleString('ko-KR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** 선택 도움창(LOT·Location)을 연 행과 그 행에 값을 반영하는 함수. */
type PickerTarget = {
  row: PurchaseOutboundRow;
  applyPatch: (patch: Partial<PurchaseOutboundRow>) => void;
};

/** FEFO 제안에서 재고가 모자란 의뢰 품목(의뢰 상세 ID별). */
type ShortageNotice = { label: string; qty: number; unit: string };

type ResuggestReason = 'warehouse' | 'qty';

const LOCATION_SETTING_ERROR = 'Location 사용 여부를 불러오지 못했습니다. 화면을 다시 열어 주세요.';
const RESUGGEST_CONFIRM = '직접 선택한 LOT가 있는 품목입니다. 출고수량을 바꾸면 FEFO 기준으로 LOT를 다시 제안하고 직접 고른 LOT가 바뀝니다. 다시 제안하시겠습니까? 취소하면 LOT와 입력한 수량을 그대로 둡니다.';
const LEGACY_NOTICE = '재고 연결 이전에 저장된 행은 LOT번호가 비어 있습니다. 수정하지 않으면 그대로 저장되고, 수량·출고창고를 바꾸려면 LOT번호를 선택해야 합니다.';

function sumQty(rows: PurchaseOutboundRow[]): number {
  return rows.reduce((sum, row) => sum + (Number(row.outboundQty) > 0 ? Number(row.outboundQty) : 0), 0);
}

export function PurchaseOutboundCreatePage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  mode = 'create',
  purchaseOutboundId,
  embedded = false,
  onSaved,
  onCanceled,
  onDirtyChange,
  onEmbeddedActionsChange,
}: Props) {
  const { confirm, dialog } = useCommonConfirmDialog();
  const gridRef = useRef<F1GridRef<PurchaseOutboundRow>>(null);
  const busyRef = useRef(false);
  const gridValidationActiveRef = useRef(false);

  const [baselineRows, setBaselineRows] = useState<PurchaseOutboundRow[]>([]);
  const [activeRows, setActiveRows] = useState<PurchaseOutboundRow[]>([]);
  const [selectedRowIds, setSelectedRowIds] = useState<(string | number)[]>([]);
  const [gridKey, setGridKey] = useState(0);
  const [outboundDt, setOutboundDt] = useState('');
  const [remark, setRemark] = useState('');
  const [loginUserName, setLoginUserName] = useState('');
  const [warehouseOptions, setWarehouseOptions] = useState<PurchaseOutboundSelectOption[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [wmsEnabled, setWmsEnabled] = useState(false);
  const [lotTarget, setLotTarget] = useState<PickerTarget | null>(null);
  const [locationTarget, setLocationTarget] = useState<PickerTarget | null>(null);
  const [shortages, setShortages] = useState<Record<number, ShortageNotice>>({});
  /** 마지막으로 반영한 행별 (창고, 수량). 창고·수량이 바뀐 품목만 FEFO를 다시 제안하기 위한 기준이다. */
  const lastKeyRef = useRef(new Map<string, { warehouseId: string; qty: number | null }>());
  const [busy, setBusy] = useState(false);
  const {
    validationMessages, setValidationMessages, error, setError, clearMessages,
  } = usePageMessages();
  const { showSuccess } = useNotification();
  /** 열린 저장 출고. null이면 신규 등록 */
  const [loaded, setLoaded] = useState<PurchaseOutboundItem | null>(null);
  const [isLoading, setIsLoading] = useState(purchaseOutboundId != null);
  const [dirty, setDirty] = useState(false);

  const canCreate = Boolean(selectedMenuPermissions?.create);
  const canUpdate = Boolean(selectedMenuPermissions?.update);
  const canDelete = Boolean(selectedMenuPermissions?.delete);
  const isEditing = loaded !== null;
  const isReadOnly = mode === 'view' || loaded?.useAt === 'N';
  const hasPermissionForMode = isEditing ? canUpdate : canCreate;
  const editable = hasPermissionForMode && !busy && !isLoading && !isReadOnly;
  const hasRows = baselineRows.length > 0;
  const hasUnsavedChanges = isEditing ? dirty : hasRows || remark.trim() !== '';
  const hasClosedRows = activeRows.some((row) => row.closeAt === 'Y');
  const hasLegacyRows = activeRows.some((row) => row.legacy !== null);
  const excludeOutboundId = loaded?.purchaseOutboundId ?? null;
  useUnsavedChangesBeforeUnload(hasUnsavedChanges);

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  const totalQty = useMemo(
    () => activeRows.reduce((sum, row) => sum + Number(row.outboundQty || 0), 0),
    [activeRows],
  );

  const policyState = usePolicyDecimalStatus();
  const initialLoad = useInitialLoadTracker();
  const { track: trackLoad, version: loadVersion } = initialLoad;

  useEffect(() => {
    let active = true;
    trackLoad(fetchWarehouseOptions())
      .then((options) => { if (active) setWarehouseOptions(options); })
      .catch(() => { if (active) setError('창고 목록을 불러오지 못했습니다.'); });
    fetchMyProfile()
      .then((profile) => { if (active) setLoginUserName(profile.name?.trim() ?? ''); })
      .catch(() => undefined);
    // WMS(Location 관리) 사용 여부. 꺼져 있으면 Location 칸을 보이지 않고 서버가 ''로 고정한다.
    fetchLocationDefaults([])
      .then((result) => { if (active) setWmsEnabled(result.wmsEnabled); })
      .catch(() => { if (active) setError(LOCATION_SETTING_ERROR); });
    return () => { active = false; };
  }, [setError, trackLoad, loadVersion]);

  const resetGrid = useCallback((rows: PurchaseOutboundRow[]) => {
    setBaselineRows(rows);
    setActiveRows(rows);
    lastKeyRef.current = new Map(rows.map((row) => [row.rowId, { warehouseId: row.warehouseId, qty: row.outboundQty }]));
    setSelectedRowIds([]);
    setValidationMessages([]);
    gridValidationActiveRef.current = false;
    setGridKey((key) => key + 1);
  }, [setValidationMessages]);

  /** 그리드에 입력 중인 값을 포함한 현재 행. */
  const currentRows = useCallback(() => gridRef.current?.getRows() ?? activeRows, [activeRows]);

  /** 저장된 출고를 화면 상태로 옮긴다(조회·수정·저장 후 다시 채우기). */
  const applyLoaded = useCallback((item: PurchaseOutboundItem, rows: PurchaseOutboundRow[] = detailsToRows(item.details ?? [])) => {
    setLoaded(item);
    setOutboundDt(item.outboundDt);
    setRemark(item.remark ?? '');
    setDirty(false);
    setShortages({});
    resetGrid(rows);
  }, [resetGrid]);

  const [loadedRequestId, setLoadedRequestId] = useState<typeof purchaseOutboundId | undefined>(undefined);
  if (loadedRequestId !== purchaseOutboundId) {
    setLoadedRequestId(purchaseOutboundId);
    if (purchaseOutboundId != null) setIsLoading(true);
  }

  useEffect(() => {
    if (purchaseOutboundId == null) return undefined;
    let active = true;
    const controller = new AbortController();
    trackLoad(getPurchaseOutbound(purchaseOutboundId))
      .then(async (item) => {
        // 재고수량은 보조 정보다. 그리드를 한 번만 만들도록 조회가 끝난 뒤(실패하면 빈 칸으로) 함께 반영한다.
        const rows = await withStoredStockQty(detailsToRows(item.details ?? []), item.purchaseOutboundId, controller.signal);
        if (active) applyLoaded(item, rows);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : '자재출고를 불러오지 못했습니다.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [applyLoaded, purchaseOutboundId, setError, trackLoad, loadVersion]);

  const { markTouched: markDateTouched, reload: reloadServerDate } = useServerDateDefault({
    tracker: initialLoad,
    enabled: purchaseOutboundId == null,
    onDate: setOutboundDt,
    onError: setError,
  });

  const resetToNew = useCallback(() => {
    setLoaded(null);
    setDirty(false);
    setOutboundDt('');
    void reloadServerDate();
    setRemark('');
    setShortages({});
    resetGrid([]);
  }, [resetGrid, reloadServerDate]);

  const runBusy = useCallback(async (work: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    clearMessages();
    try {
      await work();
    } catch (workError) {
      setError(workError instanceof Error ? workError.message : '처리 중 오류가 발생했습니다.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [clearMessages, setError]);

  const handleNew = useCallback(async () => {
    if (busyRef.current) return;
    if (hasUnsavedChanges && !(await confirm({
      description: '저장하지 않은 내용이 있습니다. 신규로 초기화하면 입력 내용이 사라집니다. 계속하시겠습니까?',
    }))) {
      return;
    }
    resetToNew();
    clearMessages();
  }, [clearMessages, confirm, hasUnsavedChanges, resetToNew]);

  /** 한 의뢰 품목의 FEFO 제안을 받아 행(여러 LOT면 분할)과 부족 수량을 만든다. */
  const buildSuggestedRows = useCallback(async (
    base: PurchaseOutboundRow,
    qty: number | null,
    detailIds: Array<number | null>,
  ) => {
    const suggestion = await fetchOutboundLotSuggestion({
      requestDetailId: base.purchaseOutboundRequestDetailId,
      warehouseId: Number(base.warehouseId),
      qty,
      excludeOutboundId,
    });
    return {
      rows: suggestionToRows(base, suggestion, qty ?? Number(base.outboundQty), detailIds),
      shortageQty: Number(suggestion.shortageQty) || 0,
    };
  }, [excludeOutboundId]);

  const applyShortages = useCallback((entries: Array<{ base: PurchaseOutboundRow; shortageQty: number }>) => {
    setShortages((previous) => {
      const next = { ...previous };
      for (const { base, shortageQty } of entries) {
        if (shortageQty > 0) {
          next[base.purchaseOutboundRequestDetailId] = {
            label: `${base.materialCode} ${base.materialName}`.trim(), qty: shortageQty, unit: base.unit,
          };
        } else {
          delete next[base.purchaseOutboundRequestDetailId];
        }
      }
      return next;
    });
  }, []);

  /** 의뢰 품목을 담는다. 이미 담은 의뢰 품목은 건너뛰고, 출고창고가 정해진 품목은 FEFO 제안으로 LOT 행을 채운다. */
  const loadRequestRows = useCallback((candidates: PurchaseOutboundCandidate[]) => {
    setPickerOpen(false);
    void runBusy(async () => {
      const existing = currentRows();
      const existingIds = new Set(existing.map((row) => row.purchaseOutboundRequestDetailId));
      const added = candidates
        .filter((candidate) => !existingIds.has(candidate.purchaseOutboundRequestDetailId))
        .map(candidateToRow);
      if (added.length === 0) {
        setError('선택한 의뢰 품목은 이미 담겨 있습니다.');
        return;
      }
      let failure = '';
      const built = await Promise.all(added.map(async (base) => {
        if (!base.warehouseId) return { rows: [base], shortageQty: 0, base };
        try {
          return { ...(await buildSuggestedRows(base, null, [])), base };
        } catch (cause) {
          failure = cause instanceof Error ? cause.message : 'LOT 제안을 불러오지 못했습니다.';
          return { rows: [base], shortageQty: 0, base };
        }
      }));
      resetGrid([...existing, ...built.flatMap((entry) => entry.rows)]);
      applyShortages(built);
      if (failure) setError(`${failure} LOT번호를 직접 선택해 주세요.`);
    });
  }, [applyShortages, buildSuggestedRows, currentRows, resetGrid, runBusy, setError]);

  /**
   * 창고·출고수량이 바뀐 의뢰 품목의 행을 FEFO로 다시 제안한다. 창고가 바뀌면 이전 LOT를 쓸 수 없어 바로 다시 제안하고,
   * 수량만 바뀌었을 때 직접 고른 LOT(manualLot)가 있으면 덮어쓰기 전에 확인한다.
   */
  const resuggestGroups = useCallback(async (rows: PurchaseOutboundRow[], reasons: Map<number, ResuggestReason>) => {
    const targets: Array<{ id: number; group: PurchaseOutboundRow[] }> = [];
    reasons.forEach((reason, id) => {
      const group = rows.filter((row) => row.purchaseOutboundRequestDetailId === id);
      const first = group[0];
      // 재고 연결 이전 행은 사용자가 LOT를 직접 지정한다. 마감·창고 미선택·잘못된 수량은 입력 검증이 안내한다.
      if (!first || !first.warehouseId || first.closeAt === 'Y' || group.some((row) => row.legacy !== null)) return;
      const total = sumQty(group);
      if (reason === 'qty' && !(total > 0 && total <= Number(first.remainQty))) return;
      targets.push({ id, group });
    });
    const confirmTargets = targets.filter(({ id, group }) => reasons.get(id) === 'qty' && group.some((row) => row.manualLot));
    const declined = new Set<number>();
    if (confirmTargets.length > 0 && !(await confirm({ description: RESUGGEST_CONFIRM }))) {
      confirmTargets.forEach(({ id }) => declined.add(id));
    }
    const accepted = targets.filter(({ id }) => !declined.has(id));
    if (accepted.length === 0) return;
    await runBusy(async () => {
      const replaced = new Map<number, PurchaseOutboundRow[]>();
      const entries: Array<{ base: PurchaseOutboundRow; shortageQty: number }> = [];
      for (const { id, group } of accepted) {
        const total = sumQty(group);
        const qty = total > 0 && total <= Number(group[0].remainQty) ? total : null;
        const base = { ...group[0], splitIndex: 0 };
        const built = await buildSuggestedRows(base, qty, group.map((row) => row.purchaseOutboundDetailId));
        replaced.set(id, built.rows);
        entries.push({ base, shortageQty: built.shortageQty });
      }
      // 품목의 첫 행 자리에 새 행들을 넣고 나머지 기존 행은 뺀다.
      const placed = new Set<number>();
      const next: PurchaseOutboundRow[] = [];
      for (const row of rows) {
        const id = row.purchaseOutboundRequestDetailId;
        const rebuilt = replaced.get(id);
        if (!rebuilt) {
          next.push(row);
        } else if (!placed.has(id)) {
          placed.add(id);
          next.push(...rebuilt);
        }
      }
      setDirty(true);
      resetGrid(next);
      applyShortages(entries);
    });
  }, [applyShortages, buildSuggestedRows, confirm, resetGrid, runBusy]);

  /** 체크한 품목 행만 뺀다. 입력한 값은 남은 행에 그대로 유지한다. */
  const removeSelectedRows = useCallback(() => {
    clearMessages();
    const selected = new Set(selectedRowIds.map(String));
    if (selected.size === 0) return;
    const rows = currentRows();
    setDirty(true);
    const remaining = rows.filter((row) => !selected.has(row.rowId));
    const remainingIds = new Set(remaining.map((row) => row.purchaseOutboundRequestDetailId));
    setShortages((previous) => Object.fromEntries(
      Object.entries(previous).filter(([id]) => remainingIds.has(Number(id))),
    ));
    resetGrid(remaining);
  }, [clearMessages, currentRows, resetGrid, selectedRowIds]);

  const handleChangesChange = useCallback((changes: F1GridChanges<PurchaseOutboundRow>) => {
    const updated = new Map(changes.updatedRows.map((row) => [row.rowId, row]));
    if (updated.size > 0) setDirty(true);
    const nextRows = baselineRows.map((row) => updated.get(row.rowId) ?? row);
    setActiveRows(nextRows);
    // 창고·출고수량이 바뀐 의뢰 품목은 FEFO를 다시 제안한다(창고 변경이 우선).
    const reasons = new Map<number, ResuggestReason>();
    for (const row of changes.updatedRows) {
      const previous = lastKeyRef.current.get(row.rowId);
      if (!previous) continue;
      const warehouseChanged = previous.warehouseId !== row.warehouseId;
      if (!warehouseChanged && previous.qty === row.outboundQty) continue;
      lastKeyRef.current.set(row.rowId, { warehouseId: row.warehouseId, qty: row.outboundQty });
      const id = row.purchaseOutboundRequestDetailId;
      if (warehouseChanged || !reasons.has(id)) reasons.set(id, warehouseChanged ? 'warehouse' : 'qty');
    }
    if (reasons.size > 0) void resuggestGroups(nextRows, reasons);
    // 실제로 값을 고쳤을 때만 이전 메시지를 모두 비운다(그리드 재구성 직후의 빈 변경 콜백은 성공 안내를 지우지 않는다).
    if (updated.size > 0) clearMessages();
    else setValidationMessages([]);
    if (gridValidationActiveRef.current) {
      gridValidationActiveRef.current = !(gridRef.current?.validate() ?? true);
    }
  }, [baselineRows, clearMessages, resuggestGroups, setValidationMessages]);

  const handleSave = useCallback(async () => {
    if (!editable) return;
    const rows = currentRows();
    const dateCheck = normalizeFormDate(outboundDt);
    if (dateCheck.date && dateCheck.date !== outboundDt) setOutboundDt(dateCheck.date);
    const messages = dateCheck.invalid
      ? ['올바른 출고일을 입력해 주세요.']
      : loaded && rows.length === 0
        ? ['모든 행을 뺄 수 없습니다. 출고 취소를 사용해 주세요.']
        : validateOutboundInput({ outboundDt: dateCheck.date }, rows);
    const isGridValid = gridRef.current?.validate() ?? true;
    gridValidationActiveRef.current = !isGridValid;
    clearMessages();
    setValidationMessages(messages);
    if (messages.length > 0 || !isGridValid) return;
    const payload = buildOutboundPayload({ outboundDt: dateCheck.date, remark }, rows);
    void runBusy(async () => {
      if (loaded) {
        const saved = await updatePurchaseOutbound(loaded.purchaseOutboundId, payload);
        applyLoaded(saved, await withStoredStockQty(detailsToRows(saved.details ?? []), saved.purchaseOutboundId));
        showSuccess(`자재출고를 수정했습니다. 출고번호: ${saved.outboundNo}`);
        onSaved?.(saved);
        return;
      }
      const saved = await createPurchaseOutbound(payload);
      resetToNew();
      showSuccess(`자재출고를 등록했습니다. 출고번호: ${saved.outboundNo}`);
      onSaved?.(saved);
    });
  }, [applyLoaded, clearMessages, currentRows, editable, loaded, onSaved, outboundDt, remark, resetToNew, runBusy,
    showSuccess, setValidationMessages]);

  /** 출고 전체를 취소한다. 취소하면 의뢰 잔량이 복원되어 다시 출고할 수 있다. */
  const handleCancelOutbound = useCallback(async () => {
    if (!loaded || !editable) return;
    if (!(await confirm({
      description: `출고번호 ${loaded.outboundNo}를 취소하시겠습니까? 이 출고에 담은 수량만큼 의뢰 잔량이 되살아나 다시 출고할 수 있습니다.`,
    }))) return;
    void runBusy(async () => {
      await cancelPurchaseOutbound(loaded.purchaseOutboundId);
      setDirty(false);
      showSuccess(`자재출고를 취소했습니다. 출고번호: ${loaded.outboundNo}`);
      onCanceled?.();
    });
  }, [confirm, editable, loaded, onCanceled, runBusy, showSuccess]);

  const saveDisabled = !editable || (isEditing ? !dirty : !hasRows);
  const cancelDisabled = !editable || !isEditing || !canDelete || hasClosedRows;

  const actions = useMemo<PermissionActionGroupDefinition[]>(() => [
    {
      key: 'load',
      actions: [
        { label: '신규', icon: NoteAddOutlinedIcon, visible: canCreate && !isEditing, disabled: busy, onClick: () => void handleNew() },
        {
          label: '의뢰 불러오기', icon: FactCheckOutlinedIcon, visible: canCreate && !isEditing,
          disabled: busy, onClick: () => setPickerOpen(true),
        },
      ],
    },
    {
      key: 'write',
      actions: [
        {
          label: '저장',
          icon: SaveIcon,
          saving: busy,
          visible: (canCreate || canUpdate) && !isReadOnly,
          disabled: saveDisabled,
          onClick: () => void handleSave(),
        },
      ],
    },
  ], [busy, canCreate, canUpdate, handleNew, handleSave, isEditing, isReadOnly, saveDisabled]);

  useEffect(() => {
    if (!embedded || !onEmbeddedActionsChange) return;
    onEmbeddedActionsChange({
      canSave: canUpdate && !isReadOnly,
      saveDisabled,
      canCancel: canDelete && !isReadOnly && isEditing,
      cancelDisabled,
      saving: busy,
      save: () => void handleSave(),
      cancelOutbound: () => void handleCancelOutbound(),
    });
  }, [busy, canDelete, canUpdate, cancelDisabled, embedded, handleCancelOutbound, handleSave, isEditing, isReadOnly,
    onEmbeddedActionsChange, saveDisabled]);

  useEffect(() => () => {
    onEmbeddedActionsChange?.(null);
  }, [onEmbeddedActionsChange]);

  const openLotPicker = useCallback((row: PurchaseOutboundRow, applyPatch: PickerTarget['applyPatch']) => {
    setLotTarget({ row, applyPatch });
  }, []);
  const openLocationPicker = useCallback((row: PurchaseOutboundRow, applyPatch: PickerTarget['applyPatch']) => {
    setLocationTarget({ row, applyPatch });
  }, []);
  const columns = useMemo(() => createPurchaseOutboundColumns({
    editable,
    warehouseOptions,
    wmsEnabled,
    onOpenLotPicker: openLotPicker,
    onOpenLocationPicker: openLocationPicker,
  }), [editable, openLocationPicker, openLotPicker, warehouseOptions, wmsEnabled]);
  const warehouseLabel = (warehouseId: string | undefined) => (
    warehouseOptions.find((option) => String(option.value) === warehouseId)?.label ?? '');
  const lotRow = lotTarget?.row;
  const locationRow = locationTarget?.row;
  const locationWarehouseId = locationRow ? Number(locationRow.warehouseId) : NaN;
  const shortageEntries = Object.entries(shortages);
  const readOnlyField = { input: { readOnly: true }, inputLabel: { shrink: true } };

  return (
    <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
      {embedded ? null : (
        <PageHeader
          breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
          description={content.description}
          actionGroups={actions}
        />
      )}
      <PageLoadBoundary error={initialLoad.error ?? (policyState.network ? 'network' : null)} loading={initialLoad.loading} label="출고 등록" onRetry={() => { clearMessages(); if (policyState.network) resetGridDecimalPolicyCache(); initialLoad.retry(); }}>
        <Box
          role="region"
          aria-label="자재출고 등록 내용"
          aria-busy={busy || isLoading}
          sx={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            gap: 2,
            minHeight: 0,
            minWidth: 0,
            overflowX: 'hidden',
            overflowY: 'auto',
            ...(embedded ? COMMON_DIALOG_BODY_PADDING : { px: 2, pt: 2, pb: 2 }),
          }}
        >
          <PageMessageSlot>
            {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
            {validationMessages.length > 0 ? (
              <Alert severity="error">
                <Box component="ul" sx={{ my: 0, pl: 2 }}>
                  {validationMessages.map((message) => <li key={message}>{message}</li>)}
                </Box>
              </Alert>
            ) : null}
            {!isEditing && !hasRows ? (
              <Alert severity="info">의뢰 불러오기로 출고할 의뢰 품목을 담으세요. 여러 의뢰의 품목을 한 출고에 담을 수 있습니다.</Alert>
            ) : null}
            {loaded?.useAt === 'N' ? (
              <Alert severity="info">취소된 출고입니다. 조회만 할 수 있습니다.</Alert>
            ) : null}
            {isEditing && loaded?.useAt !== 'N' && hasClosedRows ? (
              <Alert severity="info">의뢰마감된 품목이 있어 수정하거나 취소할 수 없습니다.</Alert>
            ) : null}
            {shortageEntries.length > 0 ? (
              <Alert severity="warning">
                <Box component="ul" sx={{ my: 0, pl: 2 }}>
                  {shortageEntries.map(([id, notice]) => (
                    <li key={id}>
                      {`${notice.label}: 출고창고 재고가 ${formatQty(notice.qty)}${notice.unit} 부족해 가능한 수량만 채웠습니다. 저장하면 재고 부족 여부를 서버가 다시 확인합니다.`}
                    </li>
                  ))}
                </Box>
              </Alert>
            ) : null}
            {isEditing && hasLegacyRows && loaded?.useAt !== 'N' ? <Alert severity="info">{LEGACY_NOTICE}</Alert> : null}
          </PageMessageSlot>
          <Paper variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 1 }}>
            <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 700 }}>출고 기본정보</Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  sm: 'repeat(2, minmax(0, 1fr))',
                  lg: 'repeat(4, minmax(0, 1fr))',
                },
                columnGap: 2,
                rowGap: 1,
                '& > .MuiFormControl-root': { m: 0 },
              }}
            >
              <TextField
                label="출고번호"
                size="small"
                value={loaded?.outboundNo ?? (hasRows ? '저장 시 자동 채번' : '')}
                slotProps={readOnlyField}
              />
              <FormDateField
                label="출고일"
                value={outboundDt}
                disabled={!editable}
                onChange={(value) => { markDateTouched(); setOutboundDt(value); setDirty(true); clearMessages(); }}
              />
              <TextField
                label="출고담당자"
                size="small"
                value={loaded?.outbounderName ?? loginUserName}
                slotProps={readOnlyField}
              />
              <TextField
                label="출고수량 합계"
                size="small"
                value={hasRows ? formatQty(totalQty) : ''}
                slotProps={{ ...readOnlyField, htmlInput: { style: { textAlign: 'right' } } }}
              />
              <TextField
                label="비고"
                size="small"
                multiline
                minRows={2}
                value={remark}
                onChange={(event) => { setRemark(event.target.value); setDirty(true); clearMessages(); }}
                disabled={!editable}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 500 } }}
                sx={{ gridColumn: { xs: 'auto', sm: '1 / -1' } }}
              />
            </Box>
          </Paper>
          <Paper
            variant="outlined"
            sx={{
              display: 'flex',
              flex: '1 0 auto',
              flexDirection: 'column',
              minHeight: 320,
              minWidth: 0,
              overflow: 'hidden',
              borderRadius: 1,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1,
                p: 2,
                pb: 1,
              }}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>출고 상세</Typography>
                <Typography variant="caption" color="text.secondary">
                  {isEditing
                    ? (editable
                      ? '수량·창고·LOT를 고치거나 잘못 담긴 행을 체크해 뺀 뒤 저장하세요. 모든 행을 빼려면 출고 취소를 쓰세요.'
                      : '출고 품목 내역입니다.')
                    : hasRows
                      ? '출고수량은 잔량을 넘을 수 없습니다. 기본값은 잔량이고 출고창고는 의뢰 창고이며, LOT는 소비기한이 빠른 순(FEFO)으로 제안됩니다. 여러 LOT면 행이 나뉘고(흐린 행은 위 행과 같은 의뢰 품목) LOT는 도움창에서 바꿀 수 있습니다.'
                      : '출고할 품목이 없습니다.'}
                </Typography>
              </Box>
              {editable && hasRows ? (
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<PlaylistRemoveIcon fontSize="small" />}
                  disabled={selectedRowIds.length === 0}
                  onClick={removeSelectedRows}
                >
                  선택 행 빼기
                </Button>
              ) : null}
            </Box>
            <Box sx={{ flex: '1 0 260px', minHeight: 260, minWidth: 0, overflow: 'hidden', px: 2, pb: 1 }}>
              <F1Grid
                key={gridKey}
                ref={gridRef}
                ariaLabel="자재출고 상세 목록"
                storageKey={purchaseOutboundId == null ? 'materials-purchase-outbound-create-grid-v2' : 'materials-purchase-outbound-detail-grid-v2'}
                rows={baselineRows}
                columns={columns}
                rowKey="rowId"
                onChangesChange={handleChangesChange}
                onSelectionChange={setSelectedRowIds}
                showCheckbox={editable && hasRows}
                multiSelect
                height="100%"
                minHeight={260}
                allowAddRowInContextMenu={false}
                allowDuplicateRowInContextMenu={false}
                allowDeleteRowInContextMenu={false}
                canExportExcel={false}
              />
            </Box>
          </Paper>
        </Box>
      </PageLoadBoundary>
      <PurchaseOutboundRequestPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={loadRequestRows}
      />
      <PurchaseOutboundLotPicker
        open={lotTarget !== null && editable}
        onClose={() => setLotTarget(null)}
        materialId={lotRow?.materialId ?? null}
        materialLabel={lotRow ? `${lotRow.materialCode} ${lotRow.materialName}`.trim() : ''}
        warehouseId={lotRow && Number(lotRow.warehouseId) > 0 ? Number(lotRow.warehouseId) : null}
        warehouseName={warehouseLabel(lotRow?.warehouseId)}
        locationCode={wmsEnabled && lotRow && lotRow.lotId === null ? lotRow.locationCode : ''}
        excludeOutboundId={excludeOutboundId}
        value={lotRow?.lotId ?? null}
        onSelect={(lot) => lotTarget?.applyPatch({
          lotId: lot.lotId,
          lotNo: lot.lotNo,
          locationCode: lot.locationCode,
          locationName: lot.locationCode ? '' : UNASSIGNED_LOCATION_NAME,
          stockQty: Number(lot.stockQty),
          manualLot: true,
        })}
      />
      <LocationSelectDialog
        open={locationTarget !== null && editable}
        onClose={() => setLocationTarget(null)}
        warehouseId={Number.isSafeInteger(locationWarehouseId) && locationWarehouseId > 0 ? locationWarehouseId : null}
        warehouseName={warehouseLabel(locationRow?.warehouseId)}
        materialId={locationRow?.materialId ?? null}
        materialLabel={locationRow ? `${locationRow.materialCode} ${locationRow.materialName}`.trim() : ''}
        title="출고 Location 선택"
        value={locationRow?.locationCode ?? ''}
        // Location을 바꾸면 이전 LOT는 쓸 수 없으므로 비운다. LOT는 선택한 Location의 재고에서 다시 고른다.
        onChange={(option) => {
          if (option.locationCode !== locationRow?.locationCode) {
            locationTarget?.applyPatch({ locationCode: option.locationCode, locationName: option.locationName, ...CLEARED_LOT_PATCH });
          }
        }}
        onClear={() => {
          if (locationRow?.locationCode) {
            locationTarget?.applyPatch({ locationCode: '', locationName: UNASSIGNED_LOCATION_NAME, ...CLEARED_LOT_PATCH });
          }
        }}
      />
      {embedded ? null : <OutboundRouteLeaveGuard when={hasUnsavedChanges} />}
      {dialog}
    </Box>
  );
}

function OutboundRouteLeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  return (
    <UnsavedChangesConfirmDialog
      open={blocker.state === 'blocked'}
      description="저장하지 않은 출고 입력 내용이 있습니다. 이동하면 입력 내용이 사라집니다. 이동하시겠습니까?"
      cancelLabel="계속 작성"
      continueLabel="변경사항 버리고 이동"
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset();
      }}
      onContinue={() => {
        if (blocker.state === 'blocked') blocker.proceed();
      }}
    />
  );
}

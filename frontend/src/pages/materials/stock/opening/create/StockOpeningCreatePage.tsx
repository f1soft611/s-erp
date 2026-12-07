import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import PlaylistRemoveIcon from '@mui/icons-material/PlaylistRemove';
import SaveIcon from '@mui/icons-material/Save';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material';
import { PageHeader } from '../../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { COMMON_DIALOG_BODY_PADDING } from '../../../../../shared/components/commonDialogLayout';
import { useNotification } from '../../../../../shared/context/notification';
import { PageLoadBoundary } from '../../../../../shared/components/PageLoadBoundary';
import { useInitialLoadTracker } from '../../../../../shared/hooks/useInitialLoadTracker';
import { resetGridDecimalPolicyCache } from '../../../../../shared/services/gridDecimalPolicy.service';
import { UnsavedChangesConfirmDialog } from '../../../../../shared/components/UnsavedChangesConfirmDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../../shared/components/f1-grid';
import type { PermissionActionGroupDefinition } from '../../../../../shared/components/PermissionGroup';
import { usePolicyDecimalStatus } from '../../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { MaterialSelectDialog, type MaterialPickerOption } from '../../../../../shared/components/material-picker';
import { usePageMessages } from '../../../../../shared/hooks/usePageMessages';
import { useServerDateDefault } from '../../../../../shared/hooks/useServerDateDefault';
import { getSystemDate } from '../../../../../shared/services/systemDateService';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../../shared/components/formDateUtils';
import {
  LocationSelectDialog,
  UNASSIGNED_LOCATION_NAME,
  fetchLocationDefaults,
  findDefaultLocation,
  type LocationDefault,
  type LocationDefaultsResult,
} from '../../../../../shared/components/location-picker';
import type { MenuPermission, ModuleItem, PageContent } from '../../../../dashboard/types/dashboard';
import type { PurchaseOrderSelectOption } from '../../../order/create/types/purchaseOrder.types';
import { StockOpeningImportDialog } from './components/StockOpeningImportDialog';
import {
  createStockOpeningColumns,
  createStockOpeningRow,
  materialPatch,
  type StockOpeningRow,
} from './data/stockOpeningColumns';
import {
  STOCK_OPENING_DUPLICATE_NOTICE,
  buildOpeningPayload,
  cancelStockOpening,
  createStockOpening,
  detailToRow,
  fetchWarehouseOptions,
  getStockOpening,
  updateStockOpening,
  validateOpeningInput,
} from './services/stockOpening.service';
import { downloadStockOpeningTemplate } from './services/stockOpeningExcel.service';
import type { StockOpeningItem } from './types/stockOpening.types';

export type StockOpeningPageMode = 'create' | 'edit' | 'view';

export type StockOpeningEmbeddedActionState = {
  canSave: boolean;
  saveDisabled: boolean;
  canCancel: boolean;
  cancelDisabled: boolean;
  saving: boolean;
  save: () => void;
  cancelOpening: () => void;
};

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
  /** 'view'는 읽기 전용, 'edit'는 저장된 기초재고 수정, 'create'는 신규 등록 */
  mode?: StockOpeningPageMode;
  /** 지정 시 마운트 후 해당 기초재고를 불러온다 */
  stockOpeningId?: number;
  /** 현황 화면의 다이얼로그 안에서 쓸 때 페이지 헤더와 라우트 이탈 가드를 숨긴다 */
  embedded?: boolean;
  onSaved?: (item: StockOpeningItem) => void;
  onCanceled?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onEmbeddedActionsChange?: (state: StockOpeningEmbeddedActionState | null) => void;
};

/** WMS 사용 여부(null이면 아직 모르거나 조회 실패)와 품목+창고별 기본 위치. */
type LocationSetting = { wmsEnabled: boolean | null; defaults: LocationDefault[] };

/** 선택 도움창(품목·위치)을 연 행과 그 행에 값을 반영하는 함수. */
type PickerTarget = {
  row: StockOpeningRow;
  applyPatch: (patch: Partial<StockOpeningRow>) => void;
};

const LOCATION_DEFAULTS_ERROR = '기본 보관위치(Location)를 불러오지 못했습니다. 위치를 확인한 뒤 저장해 주세요.';

export function StockOpeningCreatePage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  mode = 'create',
  stockOpeningId,
  embedded = false,
  onSaved,
  onCanceled,
  onDirtyChange,
  onEmbeddedActionsChange,
}: Props) {
  const { confirm, dialog } = useCommonConfirmDialog();
  const gridRef = useRef<F1GridRef<StockOpeningRow>>(null);
  const busyRef = useRef(false);
  const gridValidationActiveRef = useRef(false);

  const [baselineRows, setBaselineRows] = useState<StockOpeningRow[]>([]);
  const [activeRows, setActiveRows] = useState<StockOpeningRow[]>([]);
  const [selectedRowIds, setSelectedRowIds] = useState<(string | number)[]>([]);
  const [gridKey, setGridKey] = useState(0);
  const [openingDt, setOpeningDt] = useState('');
  const [serverToday, setServerToday] = useState('');
  const [remark, setRemark] = useState('');
  const [warehouseOptions, setWarehouseOptions] = useState<PurchaseOrderSelectOption[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [locationSetting, setLocationSetting] = useState<LocationSetting>({ wmsEnabled: null, defaults: [] });
  const [materialTarget, setMaterialTarget] = useState<PickerTarget | null>(null);
  const [locationTarget, setLocationTarget] = useState<PickerTarget | null>(null);
  const locationRequestRef = useRef(0);
  const [busy, setBusy] = useState(false);
  const {
    validationMessages, setValidationMessages, error, setError, clearMessages,
  } = usePageMessages();
  const { showSuccess } = useNotification();
  /** 열린 저장 기초재고. null이면 신규 등록 */
  const [loaded, setLoaded] = useState<StockOpeningItem | null>(null);
  const [isLoading, setIsLoading] = useState(stockOpeningId != null);
  const [dirty, setDirty] = useState(false);

  const canCreate = Boolean(selectedMenuPermissions?.create);
  const canUpdate = Boolean(selectedMenuPermissions?.update);
  const canDelete = Boolean(selectedMenuPermissions?.delete);
  const canWrite = loaded ? canUpdate : canCreate;
  const isReadOnly = mode === 'view' || loaded?.useAt === 'N';
  const editable = canWrite && !busy && !isLoading && !isReadOnly;
  /** WMS 사용 여부. 조회 전·조회 실패면 undefined(저장 시 행 값을 그대로 보낸다). */
  const wmsEnabled = locationSetting.wmsEnabled ?? undefined;
  const hasRows = baselineRows.length > 0;
  const isEditing = loaded !== null;
  const hasUnsavedChanges = isEditing ? dirty : (hasRows || remark.trim() !== '');
  useUnsavedChangesBeforeUnload(hasUnsavedChanges);

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  const policyState = usePolicyDecimalStatus();
  const initialLoad = useInitialLoadTracker();
  const { track: trackLoad, version: loadVersion } = initialLoad;

  useEffect(() => {
    let active = true;
    trackLoad(fetchWarehouseOptions())
      .then((options) => { if (active) setWarehouseOptions(options); })
      .catch(() => { if (active) setError('창고 목록을 불러오지 못했습니다.'); });
    return () => { active = false; };
  }, [setError, trackLoad, loadVersion]);

  const resetGrid = useCallback((rows: StockOpeningRow[]) => {
    setBaselineRows(rows);
    setActiveRows(rows);
    setSelectedRowIds([]);
    setValidationMessages([]);
    gridValidationActiveRef.current = false;
    setGridKey((key) => key + 1);
  }, [setValidationMessages]);

  /** 그리드에 입력 중인 값을 포함한 현재 행. */
  const currentRows = useCallback(
    () => gridRef.current?.getRows() ?? activeRows,
    [activeRows],
  );

  /** 저장된 기초재고를 화면 상태로 옮긴다(조회·수정·저장 후 다시 채우기). */
  const applyLoaded = useCallback((item: StockOpeningItem) => {
    setLoaded(item);
    setOpeningDt(item.openingDt);
    setRemark(item.remark ?? '');
    setDirty(false);
    resetGrid((item.details ?? []).map(detailToRow));
  }, [resetGrid]);

  const [loadedRequestId, setLoadedRequestId] = useState<typeof stockOpeningId | undefined>(undefined);
  if (loadedRequestId !== stockOpeningId) {
    setLoadedRequestId(stockOpeningId);
    if (stockOpeningId != null) setIsLoading(true);
  }

  useEffect(() => {
    if (stockOpeningId == null) return undefined;
    let active = true;
    trackLoad(getStockOpening(stockOpeningId))
      .then((item) => { if (active) applyLoaded(item); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : '기초재고를 불러오지 못했습니다.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [applyLoaded, stockOpeningId, setError, trackLoad, loadVersion]);

  /** WMS 사용 여부와 품목+창고별 기본 위치를 조회한다. 마지막 요청 결과만 반영하고, 실패하면 null을 돌려준다. */
  const loadLocationDefaults = useCallback(async (materialIds: Array<number | null>): Promise<LocationDefaultsResult | null> => {
    const request = ++locationRequestRef.current;
    try {
      const result = await fetchLocationDefaults(materialIds);
      if (request === locationRequestRef.current) setLocationSetting(result);
      return result;
    } catch {
      return null;
    }
  }, []);

  // 화면을 처음 열 때(신규) 또는 저장된 기초재고를 불러왔을 때 그 품목들로 기본 위치를 조회한다.
  const loadedMaterialKey = (loaded?.details ?? []).map((detail) => detail.materialId).join(',');
  const waitingForLoaded = stockOpeningId != null && loaded === null;
  useEffect(() => {
    if (waitingForLoaded) return undefined;
    const ids = loadedMaterialKey ? loadedMaterialKey.split(',').map(Number) : [];
    const request = ++locationRequestRef.current;
    let active = true;
    fetchLocationDefaults(ids)
      .then((result) => {
        if (active && request === locationRequestRef.current) setLocationSetting(result);
      })
      .catch(() => {
        if (active) setError(LOCATION_DEFAULTS_ERROR);
      });
    return () => { active = false; };
  }, [loadedMaterialKey, setError, waitingForLoaded]);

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

  const handleServerDate = useCallback((date: string) => {
    setServerToday(date);
    setOpeningDt(date);
  }, []);
  const { markTouched: markDateTouched, reload: reloadServerDate } = useServerDateDefault({
    tracker: initialLoad,
    enabled: stockOpeningId == null,
    onDate: handleServerDate,
    onError: setError,
  });

  const resetToNew = useCallback(() => {
    setLoaded(null);
    setDirty(false);
    setOpeningDt('');
    void reloadServerDate();
    setRemark('');
    resetGrid([]);
  }, [resetGrid, reloadServerDate]);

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

  const addBlankRow = useCallback(() => {
    clearMessages();
    setDirty(true);
    resetGrid([...currentRows(), createStockOpeningRow()]);
  }, [clearMessages, currentRows, resetGrid]);

  /** 엑셀 검증을 통과한 행을 현재 행 뒤에 신규 행으로 붙인다. */
  const addImportedRows = useCallback((rows: StockOpeningRow[]) => {
    setImportOpen(false);
    clearMessages();
    setDirty(true);
    resetGrid([...currentRows(), ...rows]);
  }, [clearMessages, currentRows, resetGrid]);

  /** 체크한 행만 뺀다. 입력한 값은 남은 행에 그대로 유지한다. */
  const removeSelectedRows = useCallback(() => {
    clearMessages();
    const selected = new Set(selectedRowIds.map(String));
    if (selected.size === 0) return;
    setDirty(true);
    resetGrid(currentRows().filter((row) => !selected.has(row.rowId)));
  }, [clearMessages, currentRows, resetGrid, selectedRowIds]);

  const handleChangesChange = useCallback((changes: F1GridChanges<StockOpeningRow>) => {
    const updated = new Map(changes.updatedRows.map((row) => [row.rowId, row]));
    if (updated.size > 0) setDirty(true);
    setActiveRows(baselineRows.map((row) => updated.get(row.rowId) ?? row));
    // 실제로 값을 고쳤을 때만 이전 메시지를 모두 비운다(그리드 재구성 직후의 빈 변경 콜백은 성공 안내를 지우지 않는다).
    if (updated.size > 0) clearMessages();
    else setValidationMessages([]);
    if (gridValidationActiveRef.current) {
      gridValidationActiveRef.current = !(gridRef.current?.validate() ?? true);
    }
  }, [baselineRows, clearMessages, setValidationMessages]);

  const openMaterialPicker = useCallback((row: StockOpeningRow, applyPatch: PickerTarget['applyPatch']) => {
    setMaterialTarget({ row, applyPatch });
  }, []);
  const openLocationPicker = useCallback((row: StockOpeningRow, applyPatch: PickerTarget['applyPatch']) => {
    setLocationTarget({ row, applyPatch });
  }, []);

  /** 고른 품목을 행에 채우고, WMS를 쓰면 (행 창고, 품목)의 기본 위치를 다시 채운다. */
  const selectMaterial = useCallback(async (option: MaterialPickerOption) => {
    const target = materialTarget;
    setMaterialTarget(null);
    if (!target) return;
    clearMessages();
    target.applyPatch(materialPatch(option));
    const result = await loadLocationDefaults([...currentRows().map((row) => row.materialId), option.materialId]);
    if (!result) {
      setError(LOCATION_DEFAULTS_ERROR);
      return;
    }
    if (result.wmsEnabled && target.row.warehouseId) {
      target.applyPatch(findDefaultLocation(result.defaults, target.row.warehouseId, option.materialId));
    }
  }, [clearMessages, currentRows, loadLocationDefaults, materialTarget, setError]);

  const handleSave = useCallback(async () => {
    if (!editable) return;
    const rows = currentRows();
    const dateCheck = normalizeFormDate(openingDt);
    if (dateCheck.date && dateCheck.date !== openingDt) setOpeningDt(dateCheck.date);
    // 기준일은 오늘 이후일 수 없다. 서버 기준일을 알 수 없으면 서버가 최종 판정한다.
    const today = serverToday || await getSystemDate().catch(() => '');
    const messages = dateCheck.invalid
      ? ['올바른 기준일을 입력해 주세요.']
      : validateOpeningInput({ openingDt: dateCheck.date, remark, today }, rows, loaded === null);
    const isGridValid = gridRef.current?.validate() ?? true;
    gridValidationActiveRef.current = !isGridValid;
    clearMessages();
    setValidationMessages(messages);
    if (messages.length > 0 || !isGridValid) return;
    const payload = buildOpeningPayload({ openingDt: dateCheck.date, remark, wmsEnabled }, rows);
    if (!loaded) {
      void runBusy(async () => {
        const created = await createStockOpening(payload);
        // 초기화하지 않고 저장된 기초재고(문서번호·발급된 LOT번호)를 그대로 보여준다. 새 입력은 [신규]로 시작한다.
        applyLoaded(created);
        showSuccess(`기초재고를 등록했습니다. 문서번호: ${created.openingNo}`);
        onSaved?.(created);
      });
      return;
    }
    void runBusy(async () => {
      const saved = await updateStockOpening(loaded.stockOpeningId, payload);
      applyLoaded(saved);
      showSuccess(`기초재고를 수정했습니다. 문서번호: ${saved.openingNo}`);
      onSaved?.(saved);
    });
  }, [applyLoaded, clearMessages, currentRows, editable, loaded, onSaved, openingDt, remark, runBusy, serverToday,
    setValidationMessages, showSuccess, wmsEnabled]);

  /** 기초재고 전체를 취소한다. 재고는 반대분개로 되돌아가며 이미 출고되어 부족하면 서버가 거부한다. */
  const handleCancelOpening = useCallback(async () => {
    if (!loaded || !canDelete || isReadOnly || busyRef.current) return;
    if (!(await confirm({
      description: `문서번호 ${loaded.openingNo}를 취소하시겠습니까? 입력한 재고는 반대분개로 되돌아갑니다.`,
    }))) return;
    void runBusy(async () => {
      await cancelStockOpening(loaded.stockOpeningId);
      setDirty(false);
      showSuccess(`기초재고를 취소했습니다. 문서번호: ${loaded.openingNo}`);
      onCanceled?.();
    });
  }, [canDelete, confirm, isReadOnly, loaded, onCanceled, runBusy, showSuccess]);

  const saveDisabled = !editable || (isEditing ? !dirty : !hasRows);
  const cancelDisabled = !canDelete || busy || isLoading || isReadOnly || !isEditing;

  const actions = useMemo<PermissionActionGroupDefinition[]>(() => [
    {
      key: 'load',
      actions: [
        // 메뉴에서 연 등록 화면은 저장 후에도 [신규]로 새 기초재고를 시작할 수 있다. 현황의 수정 창(stockOpeningId 지정)에서는 숨긴다.
        { label: '신규', icon: NoteAddOutlinedIcon, visible: canCreate && stockOpeningId == null, disabled: busy, onClick: () => void handleNew() },
      ],
    },
    {
      key: 'write',
      actions: [
        {
          label: '저장',
          icon: SaveIcon,
          saving: busy,
          visible: canWrite && !isReadOnly,
          disabled: saveDisabled,
          onClick: () => void handleSave(),
        },
      ],
    },
  ], [busy, canCreate, canWrite, handleNew, handleSave, isReadOnly, saveDisabled, stockOpeningId]);

  useEffect(() => {
    if (!embedded || !onEmbeddedActionsChange) return;
    onEmbeddedActionsChange({
      canSave: canWrite && !isReadOnly,
      saveDisabled,
      canCancel: canDelete && !isReadOnly && isEditing,
      cancelDisabled,
      saving: busy,
      save: () => void handleSave(),
      cancelOpening: () => void handleCancelOpening(),
    });
  }, [busy, canDelete, canWrite, cancelDisabled, embedded, handleCancelOpening, handleSave, isEditing, isReadOnly,
    onEmbeddedActionsChange, saveDisabled]);

  useEffect(() => () => {
    onEmbeddedActionsChange?.(null);
  }, [onEmbeddedActionsChange]);

  const columns = useMemo(() => createStockOpeningColumns({
    editable,
    warehouseOptions,
    wmsEnabled: wmsEnabled === true,
    locationDefaults: locationSetting.defaults,
    // 저장된 문서를 조회만 할 때는 위치 이름만 보여 준다.
    locationNameOnly: isReadOnly || !canWrite,
    onOpenMaterialPicker: openMaterialPicker,
    onOpenLocationPicker: openLocationPicker,
  }), [canWrite, editable, isReadOnly, locationSetting.defaults, openLocationPicker, openMaterialPicker,
    warehouseOptions, wmsEnabled]);
  const locationTargetWarehouseId = locationTarget ? Number(locationTarget.row.warehouseId) : NaN;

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
      <PageLoadBoundary error={initialLoad.error ?? (policyState.network ? 'network' : null)} loading={initialLoad.loading} label="기초재고 등록" onRetry={() => { clearMessages(); if (policyState.network) resetGridDecimalPolicyCache(); initialLoad.retry(); }}>
        <Box
          role="region"
          aria-label="기초재고 등록 내용"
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
            {loaded?.useAt === 'N' ? (
              <Alert severity="info">취소된 기초재고입니다. 조회만 할 수 있습니다.</Alert>
            ) : null}
            {!isEditing ? <Alert severity="info">{STOCK_OPENING_DUPLICATE_NOTICE}</Alert> : null}
          </PageMessageSlot>
          <Paper variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 1 }}>
            <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 700 }}>기초재고 기본정보</Typography>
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
              <TextField label="문서번호" size="small" value={loaded?.openingNo ?? ''} slotProps={readOnlyField} />
              <FormDateField
                label="기준일"
                value={openingDt}
                disabled={!editable}
                onChange={(value) => { markDateTouched(); setOpeningDt(value); setDirty(true); clearMessages(); }}
              />
              <TextField
                label="비고"
                size="small"
                value={remark}
                onChange={(event) => { setRemark(event.target.value); setDirty(true); clearMessages(); }}
                disabled={!editable}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 500 } }}
                sx={{ gridColumn: { lg: 'span 2' } }}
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
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>기초재고 상세</Typography>
                <Typography variant="caption" color="text.secondary">
                  {editable
                    ? (isEditing
                      ? '수량·창고·Location·비고를 고치거나 행을 추가·삭제한 뒤 저장하세요. 저장된 행의 품목·제조일은 바꿀 수 없습니다(바꾸려면 행을 빼고 새로 추가). 모든 행을 빼려면 기초재고 취소를 쓰세요.'
                      : '행 추가 또는 엑셀 업로드로 기초재고를 입력하세요. LOT번호는 저장 후 표시됩니다.')
                    : '기초재고 품목 내역입니다.'}
                </Typography>
              </Box>
              {editable ? (
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Button size="small" variant="outlined" startIcon={<AddIcon fontSize="small" />} onClick={addBlankRow}>
                    행 추가
                  </Button>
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
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<FileDownloadOutlinedIcon fontSize="small" />}
                    onClick={() => {
                      void downloadStockOpeningTemplate().catch(() => setError('엑셀 양식을 만들지 못했습니다.'));
                    }}
                  >
                    엑셀 양식
                  </Button>
                  {canCreate ? (
                    <Button size="small" variant="outlined" startIcon={<UploadFileOutlined fontSize="small" />} onClick={() => setImportOpen(true)}>
                      엑셀 업로드
                    </Button>
                  ) : null}
                </Box>
              ) : null}
            </Box>
            <Box sx={{ flex: '1 0 260px', minHeight: 260, minWidth: 0, overflow: 'hidden', px: 2, pb: 1 }}>
              <F1Grid
                key={gridKey}
                ref={gridRef}
                ariaLabel="기초재고 상세 목록"
                storageKey="materials-stock-opening-create-v1"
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
      <MaterialSelectDialog
        open={materialTarget !== null && editable}
        onClose={() => setMaterialTarget(null)}
        onChange={(option) => { void selectMaterial(option); }}
      />
      <StockOpeningImportDialog open={importOpen} onClose={() => setImportOpen(false)} onStage={addImportedRows} />
      <LocationSelectDialog
        open={locationTarget !== null}
        onClose={() => setLocationTarget(null)}
        warehouseId={Number.isSafeInteger(locationTargetWarehouseId) && locationTargetWarehouseId > 0 ? locationTargetWarehouseId : null}
        warehouseName={warehouseOptions.find((option) => String(option.value) === locationTarget?.row.warehouseId)?.label ?? ''}
        materialId={locationTarget?.row.materialId ?? null}
        materialLabel={locationTarget ? `${locationTarget.row.materialCode} ${locationTarget.row.materialName}`.trim() : ''}
        value={locationTarget?.row.locationCode ?? ''}
        onChange={(option) => locationTarget?.applyPatch({ locationCode: option.locationCode, locationName: option.locationName })}
        onClear={() => locationTarget?.applyPatch({ locationCode: '', locationName: UNASSIGNED_LOCATION_NAME })}
      />
      {embedded ? null : <StockOpeningRouteLeaveGuard when={hasUnsavedChanges} />}
      {dialog}
    </Box>
  );
}

function StockOpeningRouteLeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  return (
    <UnsavedChangesConfirmDialog
      open={blocker.state === 'blocked'}
      description="저장하지 않은 기초재고 입력 내용이 있습니다. 이동하면 입력 내용이 사라집니다. 이동하시겠습니까?"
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

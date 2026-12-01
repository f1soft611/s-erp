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
import { usePageMessages } from '../../../../shared/hooks/usePageMessages';
import { useServerDateDefault } from '../../../../shared/hooks/useServerDateDefault';
import { FormDateField } from '../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../shared/components/formDateUtils';
import { fetchMyProfile } from '../../../dashboard/services/profileSettings.service';
import type { PurchaseOutboundSelectOption } from '../request/types/purchaseOutboundRequest.types';
import { PurchaseOutboundRequestPicker } from './components/PurchaseOutboundRequestPicker';
import { createPurchaseOutboundColumns, type PurchaseOutboundRow } from './data/purchaseOutboundColumns';
import {
  buildOutboundPayload,
  cancelPurchaseOutbound,
  candidateToRow,
  createPurchaseOutbound,
  detailToRow,
  fetchWarehouseOptions,
  getPurchaseOutbound,
  updatePurchaseOutbound,
  validateOutboundInput,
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
    return () => { active = false; };
  }, [setError, trackLoad, loadVersion]);

  const resetGrid = useCallback((rows: PurchaseOutboundRow[]) => {
    setBaselineRows(rows);
    setActiveRows(rows);
    setSelectedRowIds([]);
    setValidationMessages([]);
    gridValidationActiveRef.current = false;
    setGridKey((key) => key + 1);
  }, [setValidationMessages]);

  /** 그리드에 입력 중인 값을 포함한 현재 행. */
  const currentRows = useCallback(() => gridRef.current?.getRows() ?? activeRows, [activeRows]);

  /** 저장된 출고를 화면 상태로 옮긴다(조회·수정·저장 후 다시 채우기). */
  const applyLoaded = useCallback((item: PurchaseOutboundItem) => {
    setLoaded(item);
    setOutboundDt(item.outboundDt);
    setRemark(item.remark ?? '');
    setDirty(false);
    resetGrid((item.details ?? []).map(detailToRow));
  }, [resetGrid]);

  const [loadedRequestId, setLoadedRequestId] = useState<typeof purchaseOutboundId | undefined>(undefined);
  if (loadedRequestId !== purchaseOutboundId) {
    setLoadedRequestId(purchaseOutboundId);
    if (purchaseOutboundId != null) setIsLoading(true);
  }

  useEffect(() => {
    if (purchaseOutboundId == null) return undefined;
    let active = true;
    trackLoad(getPurchaseOutbound(purchaseOutboundId))
      .then((item) => { if (active) applyLoaded(item); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : '자재출고를 불러오지 못했습니다.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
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

  /** 의뢰 품목을 담는다. 이미 담은 의뢰 품목은 건너뛴다. */
  const loadRequestRows = useCallback((candidates: PurchaseOutboundCandidate[]) => {
    clearMessages();
    setPickerOpen(false);
    const existing = currentRows();
    const existingIds = new Set(existing.map((row) => row.purchaseOutboundRequestDetailId));
    const added = candidates
      .filter((candidate) => !existingIds.has(candidate.purchaseOutboundRequestDetailId))
      .map(candidateToRow);
    if (added.length === 0) {
      setError('선택한 의뢰 품목은 이미 담겨 있습니다.');
      return;
    }
    resetGrid([...existing, ...added]);
  }, [clearMessages, currentRows, resetGrid, setError]);

  /** 체크한 품목 행만 뺀다. 입력한 값은 남은 행에 그대로 유지한다. */
  const removeSelectedRows = useCallback(() => {
    clearMessages();
    const selected = new Set(selectedRowIds.map(String));
    if (selected.size === 0) return;
    const rows = currentRows();
    setDirty(true);
    resetGrid(rows.filter((row) => !selected.has(row.rowId)));
  }, [clearMessages, currentRows, resetGrid, selectedRowIds]);

  const handleChangesChange = useCallback((changes: F1GridChanges<PurchaseOutboundRow>) => {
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
        applyLoaded(saved);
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

  const columns = useMemo(() => createPurchaseOutboundColumns({ editable, warehouseOptions }), [editable, warehouseOptions]);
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
                      ? '수량·창고를 고치거나 잘못 담긴 행을 체크해 뺀 뒤 저장하세요. 모든 행을 빼려면 출고 취소를 쓰세요.'
                      : '출고 품목 내역입니다.')
                    : hasRows
                      ? '출고수량은 잔량을 넘을 수 없습니다. 기본값은 잔량이고 출고창고는 의뢰 창고입니다.'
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
                storageKey={purchaseOutboundId == null ? 'materials-purchase-outbound-create-grid-v1' : 'materials-purchase-outbound-detail-grid-v1'}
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

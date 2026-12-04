import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import PlaylistRemoveIcon from '@mui/icons-material/PlaylistRemove';
import ClearIcon from '@mui/icons-material/Clear';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import HistoryIcon from '@mui/icons-material/History';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import { Box, Card, CardContent, FormControl, IconButton, MenuItem, Select, TextField, Typography } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import Splitter from '../../../../shared/components/Splitter';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { ChangeHistoryDialog } from '../../../../shared/components/change-history/ChangeHistoryDialog';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import type {
  F1GridChanges,
  F1GridRef,
  F1GridRowId,
  F1GridValidationError,
} from '../../../../shared/components/f1-grid';
import { MaterialSelectDialog, type MaterialPickerOption } from '../../../../shared/components/material-picker';
import { isPageSearchValues, type PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import { useNotification } from '../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { usePageSessionState } from '../../../../shared/hooks/usePageSessionState';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { LocationGrid } from './components/LocationGrid';
import { LocationMaterialPanel } from './components/LocationMaterialPanel';
import {
  SYSTEM_LOCATION_CHANGE_MESSAGE,
  createLocationColumns,
  isNewLocation,
  isSystemLocation,
  locationSaveMessage,
} from './data/locationGridData';
import {
  hasGridChanges,
  materialAssignBlockReason,
  pickNewMaterials,
} from './data/locationMaterialGridData';
import {
  DEFAULT_LOCATION_SEARCH,
  LOCATION_USE_FILTER_FIELD,
  toLocationFilters,
  type LocationSearchSession,
} from './data/locationSearch';
import { useLocationManagement } from './hooks/useLocationManagement';
import { useLocationMaterials } from './hooks/useLocationMaterials';
import type { LocationMaterialRow, LocationRow } from './types/location.types';

const LOCATION_SEARCH_SESSION_KEY = 's-erp:page:location-management';
const LOCATION_SEARCH_SESSION_VERSION = 1;

function isLocationSearchSession(value: unknown): value is LocationSearchSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<LocationSearchSession>;
  return (candidate.warehouseId === null || typeof candidate.warehouseId === 'number')
    && typeof candidate.keyword === 'string'
    && isPageSearchValues(candidate.detailValues);
}

type SelectedLocation = { id: string; snapshot: LocationRow };

type LocationManagementPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems?: string[];
  selectedMenuPermissions?: MenuPermission;
  isTenantAdmin?: boolean;
};

// 카드·머리글·분리기 값은 납품처관리·공통코드관리(기준 화면)와 같다.
const cardSx = {
  borderRadius: 1,
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  height: '100%',
  overflow: 'hidden',
} as const;

const cardContentSx = {
  pt: 1,
  px: 2,
  pb: 2,
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  height: '100%',
  overflow: 'hidden',
  '&:last-child': { pb: 2 },
} as const;

const cardHeaderSx = {
  py: 1.2,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: { xs: 'flex-start', sm: 'center' },
  flexWrap: 'wrap',
  gap: 1,
} as const;

const cardAsideSx = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  maxWidth: '60%',
  textAlign: 'right',
} as const;

export function LocationManagementPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  isTenantAdmin = false,
}: LocationManagementPageProps) {
  const { showSuccess, showWarning } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();
  const { state: searchSession, setState: setSearchSession } = usePageSessionState<LocationSearchSession>(
    LOCATION_SEARCH_SESSION_KEY,
    DEFAULT_LOCATION_SEARCH,
    { version: LOCATION_SEARCH_SESSION_VERSION, validate: isLocationSearchSession },
  );
  const management = useLocationManagement(searchSession);
  const gridRef = useRef<F1GridRef<LocationRow>>(null);
  const materialGridRef = useRef<F1GridRef<LocationMaterialRow>>(null);
  const [materialPickerOpen, setMaterialPickerOpen] = useState(false);
  const [materialSelectedIds, setMaterialSelectedIds] = useState<F1GridRowId[]>([]);
  const [savingAll, setSavingAll] = useState(false);
  const savingAllRef = useRef(false);
  const [warehouseInput, setWarehouseInput] = useState<number | null>(searchSession.warehouseId);
  const [searchQuery, setSearchQuery] = useState(searchSession.keyword);
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>(searchSession.detailValues);
  const [pendingSearch, setPendingSearch] = useState<LocationSearchSession | null>(null);
  const [selected, setSelected] = useState<SelectedLocation | null>(null);
  const selectedRef = useRef<SelectedLocation | null>(null);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const pagePermissions = {
    read: Boolean(selectedMenuPermissions?.read),
    create: Boolean(isTenantAdmin && selectedMenuPermissions?.create),
    update: Boolean(isTenantAdmin && selectedMenuPermissions?.update),
    delete: Boolean(isTenantAdmin && selectedMenuPermissions?.delete),
    excel: Boolean(selectedMenuPermissions?.excel),
  };
  const canWrite = pagePermissions.create || pagePermissions.update;
  const appliedWarehouseId = management.appliedFilters?.warehouseId ?? null;

  // 처음 열 때 훅이 고른 창고(세션 창고 또는 첫 창고)를 선택 칸에도 보여 준다(렌더 중 상태 정리 패턴).
  const [syncedWarehouseId, setSyncedWarehouseId] = useState<number | null>(null);
  if (appliedWarehouseId !== syncedWarehouseId) {
    setSyncedWarehouseId(appliedWarehouseId);
    if (appliedWarehouseId != null) setWarehouseInput(appliedWarehouseId);
  }
  // 그리드를 다시 만들면(조회·저장·변경 취소) 저장하지 않은 신규 행은 사라지므로 그 선택을 지운다.
  const [seenGridKey, setSeenGridKey] = useState(management.gridKey);
  if (seenGridKey !== management.gridKey) {
    setSeenGridKey(management.gridKey);
    if (selected && isNewLocation(selected.snapshot)) setSelected(null);
  }

  const selectedLocation: LocationRow | null = selected
    ? management.rows.find((row) => String(row.locationId) === selected.id)
      ?? (isNewLocation(selected.snapshot) ? selected.snapshot : null)
    : null;
  const materialLocationId = selectedLocation && typeof selectedLocation.locationId === 'number'
    && !isSystemLocation(selectedLocation) ? selectedLocation.locationId : null;

  const materials = useLocationMaterials(materialLocationId, { onError: management.setError });
  const materialsDirtyRef = useRef(false);
  useEffect(() => {
    materialsDirtyRef.current = materials.hasChanges;
  }, [materials.hasChanges]);
  const hasUnsavedChanges = management.hasChanges || materials.hasChanges;
  useUnsavedChangesBeforeUnload(hasUnsavedChanges);
  const busy = savingAll || management.saving || materials.saving;
  // 지정 품목: 저장된(숫자 ID) 일반 Location에서만 기본위치 체크·해제를 하고, 품목 추가는 사용 중 Location만 된다.
  const materialEditable = canWrite && materialLocationId !== null && !busy && !materials.loading;
  const canAddMaterial = materialEditable && materialAssignBlockReason(selectedLocation) === '';

  const columns = useMemo(
    () => createLocationColumns(canWrite && !management.saving),
    [canWrite, management.saving],
  );
  const initialSelectedRowIds = useMemo(() => (selected ? [selected.id] : undefined), [selected]);

  const applySearch = useCallback((session: LocationSearchSession) => {
    const filters = toLocationFilters(session);
    if (!filters) return;
    if (session.warehouseId !== appliedWarehouseId) setSelected(null);
    management.applyFilters(filters);
    setSearchSession(session);
    setDetailValues(session.detailValues);
    setWarehouseInput(session.warehouseId);
  }, [appliedWarehouseId, management, setSearchSession]);

  const requestSearch = useCallback((session: LocationSearchSession) => {
    if (busy) return;
    if (!toLocationFilters(session)) {
      management.setError('창고를 선택해 주세요.');
      return;
    }
    if (hasUnsavedChanges) {
      setPendingSearch(session);
      return;
    }
    applySearch(session);
  }, [applySearch, busy, hasUnsavedChanges, management]);

  const currentSession = (overrides: Partial<LocationSearchSession> = {}): LocationSearchSession => ({
    warehouseId: warehouseInput,
    keyword: searchQuery.trim(),
    detailValues: searchSession.detailValues,
    ...overrides,
  });

  const handleDefaultSearch = () => requestSearch(currentSession());
  const handleDetailSearch = (values: Record<string, PageSearchFieldValue>) =>
    requestSearch(currentSession({ detailValues: values }));
  const handleWarehouseChange = (warehouseId: number) => {
    setWarehouseInput(warehouseId);
    requestSearch(currentSession({ warehouseId }));
  };

  const cancelPendingSearch = () => {
    setPendingSearch(null);
    setWarehouseInput(appliedWarehouseId);
    setDetailValues(searchSession.detailValues);
  };

  const confirmPendingSearch = () => {
    const pending = pendingSearch;
    setPendingSearch(null);
    if (!pending) return;
    management.discardChanges();
    materials.discard();
    applySearch(pending);
  };

  const handleSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    const id = rowIds[0];
    // 행 삭제·그리드 재생성 때 오는 빈 선택은 무시하고 보던 Location을 유지한다.
    if (id === undefined) return;
    const key = String(id);
    const current = selectedRef.current;
    if (current?.id === key) return;
    const snapshot = gridRef.current?.getRows().find((row) => String(row.locationId) === key);
    if (!snapshot) return;
    if (!materialsDirtyRef.current) {
      setSelected({ id: key, snapshot });
      return;
    }
    void confirm({
      title: '저장하지 않은 변경사항',
      description: '지정 품목에 저장하지 않은 변경사항이 있습니다. 다른 Location을 선택하면 변경사항이 사라집니다. 계속하시겠습니까?',
      confirmLabel: '계속',
    }).then((accepted) => {
      if (accepted) {
        setSelected({ id: key, snapshot });
      } else if (current) {
        gridRef.current?.setSelectedRowIds([current.id]);
      }
    });
  }, [confirm]);

  const handleValidationErrors = (errors: F1GridValidationError[]) => {
    management.setError([...new Set(errors.map((error) => error.message))].join('\n'));
  };

  const handleDelete = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const rows = grid.getSelectedRows();
    if (rows.length === 0) return;
    if (rows.some(isSystemLocation)) {
      management.setError(SYSTEM_LOCATION_CHANGE_MESSAGE);
      return;
    }
    grid.deleteSelectedRows();
  };

  /** 품목 선택 도움창에서 고른 품목을 지정 품목 그리드에 추가한다. 이미 지정된 품목은 건너뛰고 알려 준다. */
  const applyMaterials = (options: MaterialPickerOption[]) => {
    const grid = materialGridRef.current;
    if (!grid) return;
    const deletedIds = new Set(grid.getChanges().deletedRows.map((row) => String(row.locationMaterialId)));
    const { added, skipped } = pickNewMaterials(options, grid.getRows(), deletedIds);
    added.forEach((row) => grid.addRow(row));
    if (skipped > 0) showWarning(`이미 지정된 품목 ${skipped}건은 추가하지 않았습니다.`);
  };

  /**
   * 저장 하나로 두 그리드를 저장한다(공통코드관리와 같은 흐름). Location 변경을 먼저 저장하고, 성공하면 지정 품목을 저장한다.
   * 처음 실패한 곳에서 멈추고 사유는 메시지 영역에 둔다. 모두 성공하면 안내 토스트를 한 번만 띄운다.
   */
  const handleSave = async () => {
    if (savingAllRef.current) return;
    const locationGrid = gridRef.current;
    const materialGrid = materialGridRef.current;
    const locationChanges: F1GridChanges<LocationRow> | null = locationGrid ? locationGrid.getChanges() : null;
    const materialChanges: F1GridChanges<LocationMaterialRow> | null = materialGrid ? materialGrid.getChanges() : null;
    const saveLocations = Boolean(locationChanges && hasGridChanges(locationChanges));
    const saveMaterials = Boolean(materialChanges && hasGridChanges(materialChanges));
    if (!saveLocations && !saveMaterials) return;
    if (saveLocations && !locationGrid?.validate()) return;
    if (saveMaterials && !materialGrid?.validate()) return;
    savingAllRef.current = true;
    setSavingAll(true);
    management.setError('');
    try {
      const locationOutcome = saveLocations && locationGrid && locationChanges
        ? await management.saveChanges(locationChanges, locationGrid.getRows())
        : null;
      if (saveLocations && !locationOutcome) return;
      if (saveMaterials && materialChanges) {
        const materialOutcome = await materials.save(materialChanges);
        if (!materialOutcome.ok) {
          management.setError(locationOutcome
            ? `Location은 저장했지만 지정 품목을 저장하지 못했습니다. ${materialOutcome.message}`
            : materialOutcome.message);
          return;
        }
        // 지정 품목 수를 갱신한다(Location 변경은 이미 저장되어 그리드에 남은 변경이 없다).
        management.reload();
      }
      showSuccess(locationOutcome
        ? locationSaveMessage(
          locationOutcome.result,
          locationOutcome.deleteRequested,
          saveMaterials ? 'Location과 지정 품목을 저장했습니다.' : undefined,
        )
        : '지정 품목을 저장했습니다.');
    } finally {
      savingAllRef.current = false;
      setSavingAll(false);
    }
  };

  // 변경 이력은 저장된 Location 한 곳을 골랐고 저장하지 않은 변경이 없을 때만 볼 수 있다.
  const historyDocId = selectedLocation && typeof selectedLocation.locationId === 'number'
    && !isSystemLocation(selectedLocation) ? selectedLocation.locationId : null;
  const appliedWarehouse = management.warehouses.find((option) => option.warehouseId === appliedWarehouseId);

  // 버튼은 모두 화면 머리글에 둔다(납품처관리처럼 상세 그리드의 추가·삭제·저장도 머리글에서 한다).
  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'write',
      actions: [
        {
          label: 'Location 추가',
          icon: AddIcon,
          visible: pagePermissions.create,
          disabled: management.loading || busy || appliedWarehouseId == null,
          onClick: () => gridRef.current?.addRow(),
        },
        {
          label: '품목 추가',
          icon: PlaylistAddIcon,
          visible: canWrite,
          disabled: !canAddMaterial,
          onClick: () => setMaterialPickerOpen(true),
        },
      ],
    },
    {
      key: 'delete',
      actions: [
        {
          label: 'Location 삭제',
          icon: DeleteOutlineIcon,
          visible: pagePermissions.delete,
          disabled: busy || management.loading || !selectedLocation || isSystemLocation(selectedLocation),
          onClick: handleDelete,
        },
        {
          label: '지정 해제',
          icon: PlaylistRemoveIcon,
          visible: canWrite,
          disabled: !materialEditable || materialSelectedIds.length === 0,
          onClick: () => materialGridRef.current?.deleteSelectedRows(),
        },
      ],
    },
    {
      key: 'read',
      actions: [
        {
          label: '조회',
          icon: SearchIcon,
          visible: pagePermissions.read,
          disabled: busy,
          onClick: handleDefaultSearch,
        },
        {
          label: '변경 이력',
          icon: HistoryIcon,
          visible: pagePermissions.read,
          disabled: historyDocId == null || hasUnsavedChanges || busy || management.loading,
          onClick: () => setHistoryOpen(true),
        },
      ],
    },
    {
      key: 'save',
      actions: [
        {
          label: '저장',
          icon: SaveIcon,
          saving: busy,
          savingAriaLabel: 'Location·지정 품목 저장 중',
          visible: canWrite || pagePermissions.delete,
          disabled: !hasUnsavedChanges || busy,
          onClick: () => { void handleSave(); },
        },
      ],
    },
  ];

  return (
    <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems?.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description}
        actionGroups={pageActionGroups}
      />
      <PageLoadBoundary {...management.initialLoad} label="Location 목록" onRetry={() => { void management.retry(); }}>
        <PageSearchArea
          searchField={(
            <TextField
              size="small"
              margin="none"
              placeholder="Location코드/Location명 검색"
              value={searchQuery}
              disabled={busy}
              onChange={(event) => setSearchQuery(event.target.value)}
              slotProps={{
                htmlInput: { 'aria-label': 'Location 검색' },
                input: {
                  endAdornment: searchQuery ? (
                    <IconButton
                      type="button"
                      size="small"
                      edge="end"
                      aria-label="Location 검색어 초기화"
                      onClick={() => setSearchQuery('')}
                      sx={{ p: 0.25 }}
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  ) : null,
                },
              }}
              sx={(theme) => ({
                width: '100%',
                height: 40,
                '& .MuiOutlinedInput-root': {
                  height: '100%',
                  borderRadius: '0 4px 4px 0',
                  backgroundColor: theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255,255,255,0.72)',
                },
              })}
            />
          )}
          onDefaultSearch={handleDefaultSearch}
          detailFields={[LOCATION_USE_FILTER_FIELD]}
          detailValues={detailValues}
          appliedDetailValues={searchSession.detailValues}
          onDetailValuesChange={setDetailValues}
          onDetailSearch={handleDetailSearch}
          detailLoading={management.loading}
        >
          <FormControl
            size="small"
            required
            sx={(theme) => ({
              width: { xs: '100%', md: 'auto' },
              minWidth: { md: 220 },
              maxWidth: '100%',
              flex: { xs: '1 1 100%', md: '0 1 280px' },
              height: 40,
              m: 0,
              '& .MuiOutlinedInput-root': {
                height: '100%',
                borderRadius: 1,
                backgroundColor: theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255,255,255,0.72)',
              },
            })}
          >
            <Select
              value={warehouseInput ?? ''}
              displayEmpty
              inputProps={{ 'aria-label': '창고 선택' }}
              disabled={busy || management.warehouses.length === 0}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isSafeInteger(next) && next > 0) handleWarehouseChange(next);
              }}
              renderValue={(value) => {
                const option = management.warehouses.find((item) => item.warehouseId === Number(value));
                return option ? `${option.warehouseName} (${option.warehouseCode})` : '창고 선택';
              }}
              sx={{ '& .MuiSelect-select': { display: 'flex', alignItems: 'center', minHeight: '40px', py: 1 } }}
            >
              {management.warehouses.map((option) => (
                <MenuItem key={option.warehouseId} value={option.warehouseId}>
                  {`${option.warehouseName} (${option.warehouseCode})`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </PageSearchArea>
        <PageMessageArea message={management.error} onClose={() => management.setError('')} pageSpacing="outer" />
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', p: 2 }}>
          <Splitter
            direction="horizontal"
            mobileMode="stacked"
            mobileBreakpoint={768}
            minSize={400}
            maxSize={1000}
            initialSize={430}
            ariaLabel="Location 목록과 지정 품목 분리기"
          >
            <Card variant="outlined" sx={cardSx}>
              <CardContent sx={cardContentSx}>
                <Box sx={cardHeaderSx}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Location 관리</Typography>
                  <Typography variant="subtitle2" color="text.secondary" sx={cardAsideSx}>
                    {appliedWarehouse ? `선택 창고: ${appliedWarehouse.warehouseName}` : '선택 창고가 없습니다'}
                  </Typography>
                </Box>
                <Box sx={{ flex: 1, height: '100%', minHeight: 280, minWidth: 0, overflow: 'hidden' }}>
                  <LocationGrid
                    rows={management.rows}
                    columns={columns}
                    warehouseId={appliedWarehouseId}
                    highlightKeyword={management.appliedFilters?.keyword}
                    canCreate={pagePermissions.create && !management.saving}
                    canUpdate={pagePermissions.update && !management.saving}
                    canExportExcel={pagePermissions.excel}
                    loading={management.loading}
                    gridKey={management.gridKey}
                    gridRef={gridRef}
                    initialSelectedRowIds={initialSelectedRowIds}
                    onChangesChange={management.handleChangesChange}
                    onSelectionChange={handleSelectionChange}
                    onValidationErrors={handleValidationErrors}
                  />
                </Box>
              </CardContent>
            </Card>
            <Card variant="outlined" sx={cardSx}>
              <CardContent sx={cardContentSx}>
                <LocationMaterialPanel
                  location={selectedLocation}
                  editable={materialEditable}
                  canExportExcel={pagePermissions.excel}
                  rows={materials.rows}
                  loading={materials.loading}
                  gridKey={materials.gridKey}
                  gridRef={materialGridRef}
                  onChangesChange={materials.handleChangesChange}
                  onSelectionChange={setMaterialSelectedIds}
                />
              </CardContent>
            </Card>
          </Splitter>
        </Box>
        {selectedLocation && historyDocId != null ? (
          <ChangeHistoryDialog
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            docType="WAREHOUSE_LOCATION"
            docId={historyDocId}
            description={`Location: ${appliedWarehouse?.warehouseCode ?? ''}/${selectedLocation.locationCode} ${selectedLocation.locationName}`.trim()}
          />
        ) : null}
        <MaterialSelectDialog
          open={materialPickerOpen && canAddMaterial}
          selectionMode="multiple"
          title="지정할 품목 선택"
          onClose={() => setMaterialPickerOpen(false)}
          onApply={applyMaterials}
        />
        <UnsavedChangesConfirmDialog
          open={pendingSearch !== null}
          title="저장하지 않은 변경사항"
          description="변경사항을 버리고 Location 목록을 다시 불러오시겠습니까?"
          cancelLabel="취소"
          continueLabel="계속"
          onCancel={cancelPendingSearch}
          onContinue={confirmPendingSearch}
        />
        {dialog}
      </PageLoadBoundary>
    </Box>
  );
}

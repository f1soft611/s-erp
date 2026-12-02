import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import CameraAltOutlinedIcon from '@mui/icons-material/CameraAltOutlined';
import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';
import ClearIcon from '@mui/icons-material/Clear';
import HistoryIcon from '@mui/icons-material/History';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import { alpha, Badge, Box, IconButton, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import { ChangeHistoryDialog } from '../../../../shared/components/change-history/ChangeHistoryDialog';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { usePageSessionState } from '../../../../shared/hooks/usePageSessionState';
import { usePolicyDecimalRule } from '../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { getDecimalColumnContract } from '../../../../shared/services/decimalColumnContract';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import type { F1GridRef, F1GridRowId, F1TreeRef } from '../../../../shared/components/f1-grid';
import {
  isPageSearchValues,
  toPageSearchFields,
  type PageSearchFieldValue,
} from '../../../../shared/components/page-search/searchFields';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { ClassificationSettingsDialog } from '../classification/components/ClassificationSettingsDialog';
import { ClassificationPickerDialog } from '../classification/components/ClassificationPickerDialog';
import { CustomerPickerDialog } from '../../../../shared/components/customer-picker';
import { MaterialGrid } from './components/MaterialGrid';
import { MaterialImagePreviewPanel } from './image/MaterialImagePreviewPanel';
import { useMaterialImages } from './image/useMaterialImages';
import { createMaterialColumns } from './data/materialGridData';
import { ADD_CHILD_ITEM_LABEL, buildChildMaterialDraft, canAddChildMaterial } from './data/materialHierarchy';
import { resolvePackagingRules } from './data/materialPackaging';
import { useMaterialManagement } from './hooks/useMaterialManagement';
import {
  materialSearchFields, materialViewModes,
  type MaterialFilters, type MaterialRow, type MaterialViewMode,
} from './types/materialManagement.types';

const MATERIAL_SEARCH_SESSION_KEY = 's-erp:page:material-management';
const MATERIAL_SEARCH_SESSION_VERSION = 1;

type MaterialSearchSession = {
  keyword: string;
  detailValues: Record<string, PageSearchFieldValue>;
  /** 보기 방식. 없으면 트리. */
  viewMode?: MaterialViewMode;
  /** 이미지 미리보기 패널이 열려 있는지. 없으면 닫힘. */
  previewOpen?: boolean;
};

const DEFAULT_MATERIAL_SEARCH_SESSION: MaterialSearchSession = { keyword: '', detailValues: {} };

type PendingMaterialSearch = {
  filters: MaterialFilters;
  session: MaterialSearchSession;
};

function isMaterialSearchSession(value: unknown): value is MaterialSearchSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<MaterialSearchSession>;
  return typeof candidate.keyword === 'string' && isPageSearchValues(candidate.detailValues)
    && (candidate.viewMode === undefined || materialViewModes.includes(candidate.viewMode))
    && (candidate.previewOpen === undefined || typeof candidate.previewOpen === 'boolean');
}

function toMaterialSearchFilters(
  session: MaterialSearchSession,
): MaterialFilters {
  const filters: MaterialFilters = {
    keyword: session.keyword.trim() || undefined,
  };
  materialSearchFields.forEach((field) => {
    const value = session.detailValues[field];
    if (typeof value === 'string' && value.trim()) {
      filters[field] = value.trim();
    }
  });
  // 트리 보기는 조건에 맞는 품목의 상위 품목도 함께 받는다. 목록 보기는 조건에 맞는 품목만 받는다.
  if ((session.viewMode ?? 'TREE') === 'TREE') filters.includeAncestors = 'true';
  return filters;
}

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems?: string[];
  selectedMenuPermissions?: MenuPermission;
  isTenantAdmin?: boolean;
};

export function MaterialManagementPage({ selectedModule, currentMenuName, content,
  breadcrumbItems, selectedMenuPermissions, isTenantAdmin = false }: Props) {
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<MaterialSearchSession | null>(
      MATERIAL_SEARCH_SESSION_KEY,
      null,
      {
        version: MATERIAL_SEARCH_SESSION_VERSION,
        validate: (value): value is MaterialSearchSession | null =>
          value === null || isMaterialSearchSession(value),
      },
    );
  const management = useMaterialManagement(
    toMaterialSearchFilters(searchSession ?? DEFAULT_MATERIAL_SEARCH_SESSION),
  );
  const viewMode: MaterialViewMode = management.appliedFilters.includeAncestors ? 'TREE' : 'LIST';
  useUnsavedChangesBeforeUnload(management.hasChanges);
  const treeRef = useRef<F1TreeRef<MaterialRow>>(null);
  const listRef = useRef<F1GridRef<MaterialRow>>(null);
  const gridApi = useCallback(() => (viewMode === 'TREE' ? treeRef.current : listRef.current), [viewMode]);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [keyword, setKeyword] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>(
    searchSession?.detailValues ?? {},
  );
  const [pendingSearch, setPendingSearch] = useState<PendingMaterialSearch | null>(null);
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [classificationPicker, setClassificationPicker] = useState<{
    apply: (patch: Partial<MaterialRow>) => void;
  } | null>(null);
  const [customerPicker, setCustomerPicker] = useState<{
    apply: (patch: Partial<MaterialRow>) => void;
  } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const canCreateClassification = Boolean(selectedMenuPermissions?.create);
  const canUpdateClassification = Boolean(selectedMenuPermissions?.update);
  const canCreate = Boolean(isTenantAdmin && selectedMenuPermissions?.create);
  const canUpdate = Boolean(isTenantAdmin && selectedMenuPermissions?.update);
  const canWrite = canCreate || canUpdate;
  const decimalRule = usePolicyDecimalRule();
  const packagingRules = useMemo(
    () => resolvePackagingRules(getDecimalColumnContract('co.material'), decimalRule),
    [decimalRule],
  );
  // 이미지를 방금 추가·삭제한 품목의 장수. 목록 응답의 imageCount보다 우선해 그리드 아이콘을 바로 맞춘다.
  const [imageCounts, setImageCounts] = useState<Record<number, number>>({});
  const handleImageCount = useCallback((id: number, count: number) => {
    setImageCounts((current) => (current[id] === count ? current : { ...current, [id]: count }));
  }, []);
  const columns = useMemo(() => createMaterialColumns(
    (row) => !management.saving && !row.contextOnly
      && (String(row.materialId).startsWith('new-material-') ? canCreate : canUpdate),
    management.options, management.rows,
    (_row, apply) => { setClassificationPicker({ apply }); return undefined; },
    viewMode === 'LIST',
    (_row, apply) => { setCustomerPicker({ apply }); return undefined; },
    packagingRules, imageCounts,
  ), [canCreate, canUpdate, management.saving, management.options, management.rows, viewMode, packagingRules, imageCounts]);
  // 품목계정은 입력 필수라 조회조건에서 '선택 안 함'(빈 값)은 의미가 없어 뺀다. 컬럼·폼의 선택지는 그대로 둔다.
  const detailFields = useMemo(() => toPageSearchFields(columns).map((field) => (
    field.field === 'materialTypeCode' && 'options' in field && field.options
      ? { ...field, options: field.options.filter((option) => option.value !== '') }
      : field
  )), [columns]);
  const findMaterial = useCallback(
    (rowId?: F1GridRowId) => management.rows.find((row) => row.materialId === rowId),
    [management.rows],
  );
  const isAddChildDisabled = useCallback(
    (rowId?: F1GridRowId) => !canAddChildMaterial(findMaterial(rowId)),
    [findMaterial],
  );
  const addChild = useCallback((rowId?: F1GridRowId) => {
    const parent = findMaterial(rowId);
    if (!parent || !canAddChildMaterial(parent)) return;
    const draft = buildChildMaterialDraft(parent);
    // 트리는 상위 행 아래로 펼쳐 새 행을 만들고, 목록은 맨 아래에 새 행을 붙인다(상위 품목 ID는 초안에 있다).
    if (viewMode === 'TREE') treeRef.current?.addChildRow(parent.materialId, draft);
    else listRef.current?.addRow(draft);
  }, [findMaterial, viewMode]);
  const addRoot = useCallback(() => gridApi()?.addRow(), [gridApi]);
  // 변경 이력은 저장된 품목 하나를 골랐고 저장하지 않은 변경이 없을 때만 볼 수 있다.
  const historyTarget = selectedRowIds.length === 1 ? findMaterial(selectedRowIds[0]) : undefined;
  const historyDocId = historyTarget && !String(historyTarget.materialId).startsWith('new-material-')
    ? Number(historyTarget.materialId) : NaN;
  const canViewHistory = Number.isFinite(historyDocId);
  // 이미지 미리보기: 저장된 품목 하나를 골랐을 때만 이미지가 있다. 장수 배지는 패널이 닫혀 있어도 보이고, 내용은 패널이 열릴 때만 받는다.
  const previewOpen = searchSession?.previewOpen === true;
  const imageMaterialId = canViewHistory ? historyDocId : null;
  const imageState = useMaterialImages(imageMaterialId, previewOpen, handleImageCount);
  const imageCount = imageMaterialId === null ? 0 : imageState.count;
  const unsavedNewSelected = Boolean(historyTarget) && !canViewHistory;
  // 그리드는 선택이 같아도 새 배열을 넘기므로, 값이 같으면 상태를 바꾸지 않아 다시 그리기 반복을 막는다.
  const handleSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    setSelectedRowIds((current) => (
      current.length === rowIds.length && current.every((id, index) => id === rowIds[index]) ? current : rowIds
    ));
  }, []);
  const search = (filters: MaterialFilters, session: MaterialSearchSession) => {
    if (management.saving) return;
    if (management.hasChanges) { setPendingSearch({ filters, session }); return; }
    management.applyFilters(filters);
    setSearchSession(session);
    setDetailValues(session.detailValues);
  };
  const searchDefault = () => {
    const session = {
      keyword: keyword.trim(),
      detailValues: searchSession?.detailValues ?? {},
      viewMode,
      previewOpen,
    };
    search(toMaterialSearchFilters(session), session);
  };
  const searchDetails = (values: Record<string, PageSearchFieldValue>) => {
    const session = { keyword: keyword.trim(), detailValues: values, viewMode, previewOpen };
    search(toMaterialSearchFilters(session), session);
  };
  const previewPanelRef = useRef<HTMLDivElement>(null);
  const scrollPanelIntoView = useRef(false);
  // 좁은 화면에서는 패널이 그리드 아래에 쌓이므로, 버튼으로 열었을 때 보이는 곳까지 내려 준다.
  useEffect(() => {
    if (!previewOpen || !scrollPanelIntoView.current) return;
    scrollPanelIntoView.current = false;
    if (window.matchMedia?.('(max-width: 899.95px)').matches) {
      previewPanelRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }
  }, [previewOpen]);
  const togglePreview = () => {
    const session: MaterialSearchSession = {
      keyword: searchSession?.keyword ?? '',
      detailValues: searchSession?.detailValues ?? {},
      viewMode,
      previewOpen: !previewOpen,
    };
    setSearchSession(session);
    scrollPanelIntoView.current = !previewOpen;
  };
  const changeViewMode = (next: MaterialViewMode) => {
    if (next === viewMode) return;
    const session = { keyword: keyword.trim(), detailValues: searchSession?.detailValues ?? {}, viewMode: next, previewOpen };
    search(toMaterialSearchFilters(session), session);
  };
  const actions: PermissionActionGroupDefinition[] = [
    { key: 'write', actions: [{ label: '품목분류 설정', icon: SettingsIcon,
      visible: canCreateClassification || canUpdateClassification,
      disabled: management.saving, onClick: () => setClassificationOpen(true) }] },
    { key: 'write', actions: [{ label: '품목 추가', icon: AddIcon, visible: canCreate,
      disabled: management.loading || management.saving, onClick: addRoot }] },
    { key: 'write', actions: [{ label: ADD_CHILD_ITEM_LABEL, icon: SubdirectoryArrowRightIcon, visible: canCreate,
      disabled: management.loading || management.saving
        || selectedRowIds.length !== 1 || isAddChildDisabled(selectedRowIds[0]),
      onClick: () => addChild(selectedRowIds[0]) }] },
    { key: 'read', actions: [{ label: '조회', icon: SearchIcon, visible: Boolean(selectedMenuPermissions?.read),
      disabled: management.saving, onClick: searchDefault },
      { label: '변경 이력', icon: HistoryIcon, visible: Boolean(selectedMenuPermissions?.read),
        disabled: !canViewHistory || management.hasChanges || management.saving || management.loading,
        onClick: () => setHistoryOpen(true) }] },
    { key: 'write', actions: [{ label: '저장', icon: SaveIcon,
      saving: management.saving, savingAriaLabel: '품목 저장 중',
      visible: canWrite, disabled: !management.hasChanges || management.saving || management.loading,
      onClick: () => {
        const grid = gridApi();
        if (!grid) return;
        if (!grid.validate()) { management.setError('필수 입력 항목을 확인해 주세요.'); return; }
        void management.saveChanges(grid.getChanges(), (savedRows) => grid.acceptSavedRows(savedRows));
      } }] },
  ];
  return <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0, height: '100%' }}>
    <PageHeader breadcrumbItems={breadcrumbItems?.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
      description={content.description} actionGroups={actions} />
    <PageLoadBoundary {...management.initialLoad} label="품목 목록"
      onRetry={() => management.applyFilters(management.appliedFilters)}>
    <PageSearchArea
      searchField={<TextField size="small" margin="none"
        placeholder="품목코드/품목명 검색" value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': '품목 검색' }, input: {
          endAdornment: keyword ? <IconButton size="small" aria-label="품목 검색어 초기화"
            onClick={() => setKeyword('')}><ClearIcon fontSize="small" /></IconButton> : null,
        } }}
        sx={(theme) => ({ width: '100%', height: 40, '& .MuiOutlinedInput-root': {
          height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper,
        } })}
      />}
      onDefaultSearch={searchDefault} detailFields={detailFields} detailValues={detailValues}
      appliedDetailValues={searchSession?.detailValues ?? {}}
      onDetailValuesChange={setDetailValues} onDetailSearch={searchDetails} detailLoading={management.loading}
    >
      {/* 검색창 폭을 줄이지 않도록 검색창 옆 자리(children)에 둔다. Enter가 조회로 가로채이지 않게 키 입력을 막는다. */}
      <Box sx={{ display: 'flex', alignItems: 'center' }} onKeyDown={(event) => event.stopPropagation()}>
        <ToggleButtonGroup exclusive size="small" value={viewMode} aria-label="품목 보기 방식"
          disabled={management.saving || management.loading}
          onChange={(_event, next: MaterialViewMode | null) => { if (next) changeViewMode(next); }}
          sx={{ height: 40 }}>
          <ToggleButton value="TREE" aria-label="트리 보기" sx={{ gap: 0.5, px: 1.5 }}>
            <AccountTreeOutlinedIcon fontSize="small" />트리
          </ToggleButton>
          <ToggleButton value="LIST" aria-label="목록 보기" sx={{ gap: 0.5, px: 1.5 }}>
            <ViewListOutlinedIcon fontSize="small" />목록
          </ToggleButton>
        </ToggleButtonGroup>
        <Badge badgeContent={imageCount} color="primary" invisible={imageCount === 0} overlap="rectangular"
          sx={{ ml: 1, '& .MuiBadge-badge': { minWidth: 16, height: 16, fontSize: 10, px: 0.5 } }}>
          <ToggleButton value="preview" size="small" selected={previewOpen} onChange={togglePreview}
            aria-label={imageCount > 0 ? `이미지 미리보기, ${imageCount}장` : '이미지 등록'}
            sx={(theme) => ({
              height: 40, gap: 0.5, px: 1.5,
              ...(imageCount > 0 ? {
                color: theme.palette.primary.main, borderColor: theme.palette.primary.main,
                backgroundColor: alpha(theme.palette.primary.main, previewOpen ? 0.16 : 0.08),
                '&:hover, &.Mui-selected:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.2) },
                '&.Mui-selected': { color: theme.palette.primary.main, backgroundColor: alpha(theme.palette.primary.main, 0.16) },
              } : {}),
            })}>
            <CameraAltOutlinedIcon fontSize="small" />{imageCount > 0 ? '미리보기' : '등록'}
          </ToggleButton>
        </Badge>
      </Box>
    </PageSearchArea>
    <PageMessageArea message={management.error} onClose={() => management.setError('')} pageSpacing="outer" />
    <Box sx={previewOpen ? {
      flex: 1, minHeight: 280, minWidth: 0, p: 2, display: 'grid', gap: 1.5,
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 360px' },
      gridTemplateRows: { xs: 'minmax(420px, 60vh) minmax(360px, 55vh)', md: 'minmax(0, 1fr)' },
      overflowY: { xs: 'auto', md: 'hidden' },
    } : { flex: 1, minHeight: 280, minWidth: 0, p: 2 }}>
      <Box sx={{ minWidth: 0, minHeight: 0, height: '100%' }}>
      <MaterialGrid rows={management.rows} columns={columns} viewMode={viewMode}
        highlightKeyword={management.appliedFilters.keyword}
        canCreate={canCreate && !management.loading && !management.saving}
        canUpdate={canUpdate && !management.loading && !management.saving}
        canExportExcel={Boolean(selectedMenuPermissions?.excel)}
        loading={management.loading} gridKey={management.gridKey}
        treeRef={treeRef} listRef={listRef} onChangesChange={management.handleChangesChange}
        onSelectionChange={handleSelectionChange} onAddRoot={addRoot} onAddChild={addChild}
        isAddChildDisabled={isAddChildDisabled} />
      </Box>
      {previewOpen ? <Box ref={previewPanelRef} sx={{ minWidth: 0, minHeight: 0, display: 'flex', alignItems: 'flex-start' }}>
        <MaterialImagePreviewPanel state={imageState} canEdit={canUpdate} onClose={togglePreview}
          unsavedNew={unsavedNewSelected}
          target={imageMaterialId !== null && historyTarget
            ? { materialId: imageMaterialId, label: `${historyTarget.materialCode} ${historyTarget.materialName}` } : null} />
      </Box> : null}
    </Box>
    {historyTarget && canViewHistory ? <ChangeHistoryDialog open={historyOpen}
      onClose={() => setHistoryOpen(false)} docType="MATERIAL" docId={historyDocId}
      description={`품목: ${historyTarget.materialCode} ${historyTarget.materialName}`} /> : null}
    <ClassificationSettingsDialog open={classificationOpen} kind="item"
      canCreate={canCreateClassification} canUpdate={canUpdateClassification}
      onClose={() => setClassificationOpen(false)} />
    <ClassificationPickerDialog open={classificationPicker !== null} kind="item"
      onClose={() => setClassificationPicker(null)}
      onSelect={(selection) => {
        classificationPicker?.apply({
          itemClsId: selection?.row.id ?? null, itemClsPath: selection?.path ?? '',
        });
        setClassificationPicker(null);
      }} />
    <CustomerPickerDialog open={customerPicker !== null} title="제조사 선택"
      onClose={() => setCustomerPicker(null)}
      onChange={(customer) => {
        customerPicker?.apply({ customerCode: customer.customerCode, customerName: customer.customerName });
        setCustomerPicker(null);
      }}
      onClear={() => {
        customerPicker?.apply({ customerCode: '', customerName: '' });
        setCustomerPicker(null);
      }} />
    <UnsavedChangesConfirmDialog open={pendingSearch !== null} title="저장하지 않은 변경사항"
      description="변경사항을 버리고 품목 목록을 다시 불러오시겠습니까?" cancelLabel="취소" continueLabel="계속"
      onCancel={() => {
        setPendingSearch(null);
        setDetailValues(searchSession?.detailValues ?? {});
      }} onContinue={() => {
        if (pendingSearch) {
          management.discardChanges();
          management.applyFilters(pendingSearch.filters);
          setSearchSession(pendingSearch.session);
          setDetailValues(pendingSearch.session.detailValues);
        }
        setPendingSearch(null);
      }} />
    </PageLoadBoundary>
  </Box>;
}

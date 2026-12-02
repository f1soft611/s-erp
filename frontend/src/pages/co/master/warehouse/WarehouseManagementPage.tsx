import { useCallback, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import ClearIcon from '@mui/icons-material/Clear';
import HistoryIcon from '@mui/icons-material/History';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import { Box, IconButton, TextField } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { ChangeHistoryDialog } from '../../../../shared/components/change-history/ChangeHistoryDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { usePageSessionState } from '../../../../shared/hooks/usePageSessionState';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import {
  type F1GridRef,
  type F1GridRowId,
  type F1GridValidationError,
} from '../../../../shared/components/f1-grid';
import {
  isPageSearchValues,
  toPageSearchFields,
  type PageSearchFieldValue,
} from '../../../../shared/components/page-search/searchFields';
import type {
  MenuPermission,
  ModuleItem,
  PageContent,
} from '../../../dashboard/types/dashboard';
import { EmployeePickerDialog } from '../../../../shared/components/employee-picker';
import { WarehouseGrid } from './components/WarehouseGrid';
import { createWarehouseColumns } from './data/warehouseGridData';
import {
  DEFAULT_WAREHOUSE_DETAIL_VALUES,
  DEFAULT_WAREHOUSE_FILTERS,
  WAREHOUSE_USE_FILTER_FIELD,
  toWarehouseSearchFilters,
  type WarehouseSearchSession,
} from './data/warehouseSearch';
import { toManagerPatch } from './data/warehouseManager';
import { useWarehouseManagement } from './hooks/useWarehouseManagement';
import type {
  WarehouseFilters,
  WarehouseRow,
} from './types/warehouseManagement.types';

const WAREHOUSE_SEARCH_SESSION_KEY = 's-erp:page:warehouse-management';
const WAREHOUSE_SEARCH_SESSION_VERSION = 1;

type PendingWarehouseSearch = {
  filters: WarehouseFilters;
  session: WarehouseSearchSession;
};

function isWarehouseSearchSession(value: unknown): value is WarehouseSearchSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<WarehouseSearchSession>;
  return typeof candidate.keyword === 'string' && isPageSearchValues(candidate.detailValues);
}

type WarehouseManagementPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems?: string[];
  selectedMenuPermissions?: MenuPermission;
  isTenantAdmin?: boolean;
};

export function WarehouseManagementPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  isTenantAdmin = false,
}: WarehouseManagementPageProps) {
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<WarehouseSearchSession | null>(
      WAREHOUSE_SEARCH_SESSION_KEY,
      null,
      {
        version: WAREHOUSE_SEARCH_SESSION_VERSION,
        validate: (value): value is WarehouseSearchSession | null =>
          value === null || isWarehouseSearchSession(value),
      },
    );
  const management = useWarehouseManagement(
    searchSession ? toWarehouseSearchFilters(searchSession) : DEFAULT_WAREHOUSE_FILTERS,
  );
  useUnsavedChangesBeforeUnload(management.hasChanges);
  const gridRef = useRef<F1GridRef<WarehouseRow>>(null);
  const [searchQuery, setSearchQuery] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<
    Record<string, PageSearchFieldValue>
  >(searchSession?.detailValues ?? DEFAULT_WAREHOUSE_DETAIL_VALUES);
  const [refreshConfirmOpen, setRefreshConfirmOpen] = useState(false);
  const [pendingSearch, setPendingSearch] =
    useState<PendingWarehouseSearch | null>(null);
  // 담당자 선택 버튼(표 셀·행 폼)이 열어 둔 사원 선택 도움창. 선택 결과는 그 칸의 행에 적용한다.
  const [managerPicker, setManagerPicker] = useState<{
    apply: (patch: Partial<WarehouseRow>) => void;
  } | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const pagePermissions = {
    read: Boolean(selectedMenuPermissions?.read),
    create: Boolean(isTenantAdmin && selectedMenuPermissions?.create),
    update: Boolean(isTenantAdmin && selectedMenuPermissions?.update),
    excel: Boolean(selectedMenuPermissions?.excel),
  };
  const canWrite = pagePermissions.create || pagePermissions.update;
  const columns = useMemo(
    () =>
      createWarehouseColumns(
        canWrite && !management.saving,
        management.warehouseTypeItems,
        (_row, apply) => setManagerPicker({ apply }),
      ),
    [canWrite, management.saving, management.warehouseTypeItems],
  );
  const detailFields = useMemo(
    () => [...toPageSearchFields(columns), WAREHOUSE_USE_FILTER_FIELD],
    [columns],
  );

  const requestSearch = useCallback(
    (filters: WarehouseFilters, session: WarehouseSearchSession) => {
      if (management.saving) return;
      if (management.hasChanges) {
        setPendingSearch({ filters, session });
        setRefreshConfirmOpen(true);
        return;
      }
      management.applyFilters(filters);
      setSearchSession(session);
      setDetailValues(session.detailValues);
    },
    [management, setSearchSession],
  );

  const handleDetailSearch = (values: Record<string, PageSearchFieldValue>) => {
    const session = { keyword: searchQuery.trim(), detailValues: values };
    requestSearch(toWarehouseSearchFilters(session), session);
  };

  const handleDefaultSearch = () => {
    const session = {
      keyword: searchQuery.trim(),
      detailValues: searchSession?.detailValues ?? DEFAULT_WAREHOUSE_DETAIL_VALUES,
    };
    requestSearch(toWarehouseSearchFilters(session), session);
  };

  const handleGridSave = () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (!grid.validate()) return;
    void management.saveChanges(grid.getChanges(), (savedRows) => grid.acceptSavedRows(savedRows));
  };

  // 변경 이력은 저장된 창고 한 곳을 골랐고 저장하지 않은 변경이 없을 때만 볼 수 있다.
  const historyTarget = selectedRowIds.length === 1
    ? management.rows.find((row) => row.warehouseId === selectedRowIds[0]) : undefined;
  const historyDocId = typeof historyTarget?.warehouseId === 'number' ? historyTarget.warehouseId : NaN;
  const canViewHistory = Number.isSafeInteger(historyDocId) && historyDocId > 0;
  // 그리드는 선택이 같아도 새 배열을 넘기므로, 값이 같으면 상태를 바꾸지 않아 다시 그리기 반복을 막는다.
  const handleSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    setSelectedRowIds((current) => (
      current.length === rowIds.length && current.every((id, index) => id === rowIds[index]) ? current : rowIds
    ));
  }, []);

  const handleValidationErrors = (errors: F1GridValidationError[]) => {
    management.setError(
      [...new Set(errors.map((error) => error.message))].join('\n'),
    );
  };

  const cancelPendingSearch = () => {
    setRefreshConfirmOpen(false);
    setPendingSearch(null);
    setDetailValues(searchSession?.detailValues ?? DEFAULT_WAREHOUSE_DETAIL_VALUES);
  };

  const confirmPendingSearch = () => {
    const pending = pendingSearch;
    setRefreshConfirmOpen(false);
    setPendingSearch(null);
    if (!pending) return;
    management.discardChanges();
    management.applyFilters(pending.filters);
    setSearchSession(pending.session);
    setDetailValues(pending.session.detailValues);
  };

  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'write',
      actions: [
        {
          label: '창고 추가',
          icon: AddIcon,
          visible: pagePermissions.create,
          disabled: management.loading || management.saving,
          onClick: () => gridRef.current?.addRow(),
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
          disabled: management.saving,
          onClick: handleDefaultSearch,
        },
        {
          label: '변경 이력',
          icon: HistoryIcon,
          visible: pagePermissions.read,
          disabled: !canViewHistory || management.hasChanges || management.saving || management.loading,
          onClick: () => setHistoryOpen(true),
        },
      ],
    },
    {
      key: 'write',
      actions: [
        {
          label: '저장',
          icon: SaveIcon,
          saving: management.saving,
          savingAriaLabel: '창고 저장 중',
          visible: canWrite,
          disabled: !management.hasChanges || management.saving,
          onClick: handleGridSave,
        },
      ],
    },
  ];

  return (
    <Box
      sx={{
        display: 'flex',
        flex: 1,
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
      }}
    >
      <PageHeader
        breadcrumbItems={
          breadcrumbItems?.length
            ? breadcrumbItems
            : [selectedModule.name, currentMenuName]
        }
        description={content.description}
        actionGroups={pageActionGroups}
      />
      <PageLoadBoundary {...management.initialLoad} label="창고 목록"
        onRetry={() => management.applyFilters(management.appliedFilters)}>
      <PageSearchArea
        searchField={
          <TextField
            size="small"
            margin="none"
            placeholder="창고코드/창고명 검색"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '창고 검색' },
              input: {
                endAdornment: searchQuery ? (
                  <IconButton
                    type="button"
                    size="small"
                    edge="end"
                    aria-label="창고 검색어 초기화"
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
                backgroundColor:
                  theme.palette.mode === 'dark'
                    ? 'rgba(15, 23, 42, 0.72)'
                    : 'rgba(255,255,255,0.72)',
              },
            })}
          />
        }
        onDefaultSearch={handleDefaultSearch}
        detailFields={detailFields}
        detailValues={detailValues}
        appliedDetailValues={searchSession?.detailValues ?? DEFAULT_WAREHOUSE_DETAIL_VALUES}
        onDetailValuesChange={setDetailValues}
        onDetailSearch={handleDetailSearch}
        detailLoading={management.loading}
      />
      <PageMessageArea
        message={management.error}
        onClose={() => management.setError('')}
        pageSpacing="outer"
      />
      <Box sx={{ flex: 1, minHeight: 280, minWidth: 0, p: 2 }}>
        <WarehouseGrid
          rows={management.rows}
          columns={columns}
          highlightKeyword={management.appliedFilters.keyword}
          canCreate={pagePermissions.create && !management.saving}
          canUpdate={pagePermissions.update && !management.saving}
          canExportExcel={pagePermissions.excel}
          loading={management.loading}
          gridKey={management.gridKey}
          gridRef={gridRef}
          onChangesChange={management.handleChangesChange}
          onSelectionChange={handleSelectionChange}
          onValidationErrors={handleValidationErrors}
        />
      </Box>
      {historyTarget && canViewHistory ? (
        <ChangeHistoryDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          docType="WAREHOUSE"
          docId={historyDocId}
          description={`창고: ${historyTarget.warehouseCode} ${historyTarget.warehouseName}`.trim()}
        />
      ) : null}
      <EmployeePickerDialog
        open={managerPicker !== null}
        title="담당자 선택"
        onClose={() => setManagerPicker(null)}
        onChange={(employee) => managerPicker?.apply(toManagerPatch(employee))}
        onClear={() => managerPicker?.apply(toManagerPatch(null))}
      />
      <UnsavedChangesConfirmDialog
        open={refreshConfirmOpen}
        title="저장하지 않은 변경사항"
        description="변경사항을 버리고 창고 목록을 다시 불러오시겠습니까?"
        cancelLabel="취소"
        continueLabel="계속"
        onCancel={cancelPendingSearch}
        onContinue={confirmPendingSearch}
      />
      </PageLoadBoundary>
    </Box>
  );
}

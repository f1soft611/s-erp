import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import ClearIcon from '@mui/icons-material/Clear';
import ContactsOutlinedIcon from '@mui/icons-material/ContactsOutlined';
import HistoryIcon from '@mui/icons-material/History';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import { Box, IconButton, TextField } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { ChangeHistoryDialog } from '../../../../shared/components/change-history/ChangeHistoryDialog';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { EmployeePickerDialog } from '../../../../shared/components/employee-picker';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { loadPostcodeScript, openPostcodeSearch } from '../../../../shared/services/postcode';
import { usePageSessionState } from '../../../../shared/hooks/usePageSessionState';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import {
  type F1GridChanges,
  type F1GridRef,
  type F1GridRowId,
  type F1GridValidationError,
} from '../../../../shared/components/f1-grid';
import {
  isPageSearchValues,
  toPageSearchFields,
  type PageSearchField,
  type PageSearchFieldValue,
} from '../../../../shared/components/page-search/searchFields';
import type {
  MenuPermission,
  ModuleItem,
  PageContent,
} from '../../../dashboard/types/dashboard';
import { CustomerContactDialog } from './components/CustomerContactDialog';
import { CustomerGrid } from './components/CustomerGrid';
import { createCustomerColumns } from './data/customerGridData';
import { useCustomerManagement } from './hooks/useCustomerManagement';
import { useCustomerOptions } from './hooks/useCustomerOptions';
import { firstHeadquartersNames } from './utils/headquarters';
import { ClassificationSettingsDialog } from '../classification/components/ClassificationSettingsDialog';
import { ClassificationPickerDialog } from '../classification/components/ClassificationPickerDialog';
import type {
  CustomerFilters,
  CustomerRow,
} from './types/customerManagement.types';

const CUSTOMER_SEARCH_SESSION_KEY = 's-erp:page:customer-management';
const CUSTOMER_SEARCH_SESSION_VERSION = 1;

type CustomerSearchSession = {
  keyword: string;
  detailValues: Record<string, PageSearchFieldValue>;
};

type PendingCustomerSearch = {
  filters: CustomerFilters;
  session: CustomerSearchSession;
};

function isCustomerSearchSession(value: unknown): value is CustomerSearchSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CustomerSearchSession>;
  return typeof candidate.keyword === 'string' && isPageSearchValues(candidate.detailValues);
}

function toCustomerSearchFilters(session: CustomerSearchSession): CustomerFilters {
  const selected = (value: PageSearchFieldValue | undefined) =>
    value == null || typeof value === 'object' ? '' : String(value).trim();
  const useAt = selected(session.detailValues.useAt);
  return {
    keyword: session.keyword.trim() || undefined,
    presidentName: selected(session.detailValues.presidentName) || undefined,
    businessNo: selected(session.detailValues.businessNo) || undefined,
    juridNo: selected(session.detailValues.juridNo) || undefined,
    businessStatus1: selected(session.detailValues.businessStatus1) || undefined,
    businessItem1: selected(session.detailValues.businessItem1) || undefined,
    businessKind1: positiveId(selected(session.detailValues.searchBusinessKind1)),
    businessKind2: positiveId(selected(session.detailValues.searchBusinessKind2)),
    salesManagerName: selected(session.detailValues.searchSalesManagerName) || undefined,
    useAt: useAt === 'Y' || useAt === 'N' ? useAt : undefined,
  };
}

function positiveId(value: string): number | undefined {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

const messageOf = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback);

type CustomerManagementPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems?: string[];
  selectedMenuPermissions?: MenuPermission;
  isTenantAdmin?: boolean;
};

export function CustomerManagementPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  isTenantAdmin = false,
}: CustomerManagementPageProps) {
  const { state: searchSession, setState: setSearchSession } =
    usePageSessionState<CustomerSearchSession | null>(
      CUSTOMER_SEARCH_SESSION_KEY,
      null,
      {
        version: CUSTOMER_SEARCH_SESSION_VERSION,
        validate: (value): value is CustomerSearchSession | null =>
          value === null || isCustomerSearchSession(value),
      },
    );
  const management = useCustomerManagement(
    searchSession ? toCustomerSearchFilters(searchSession) : {},
  );
  const { setError } = management;
  const options = useCustomerOptions();
  useUnsavedChangesBeforeUnload(management.hasChanges);
  const gridRef = useRef<F1GridRef<CustomerRow>>(null);
  const [searchQuery, setSearchQuery] = useState(searchSession?.keyword ?? '');
  const [detailValues, setDetailValues] = useState<
    Record<string, PageSearchFieldValue>
  >(searchSession?.detailValues ?? {});
  const [refreshConfirmOpen, setRefreshConfirmOpen] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [contactManagerOpen, setContactManagerOpen] = useState(false);
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [classificationPicker, setClassificationPicker] = useState<{
    apply: (patch: Partial<CustomerRow>) => void;
    row: CustomerRow;
    level: 1 | 2;
  } | null>(null);
  const [salesManagerPicker, setSalesManagerPicker] = useState<{
    apply: (patch: Partial<CustomerRow>) => void;
  } | null>(null);
  const [headquartersConfirm, setHeadquartersConfirm] = useState<{
    changes: F1GridChanges<CustomerRow>;
    names: string[];
  } | null>(null);
  const canCreateClassification = Boolean(selectedMenuPermissions?.create);
  const canUpdateClassification = Boolean(selectedMenuPermissions?.update);
  const [pendingSearch, setPendingSearch] =
    useState<PendingCustomerSearch | null>(null);

  const pagePermissions = {
    read: Boolean(selectedMenuPermissions?.read),
    create: Boolean(isTenantAdmin && selectedMenuPermissions?.create),
    update: Boolean(isTenantAdmin && selectedMenuPermissions?.update),
    excel: Boolean(selectedMenuPermissions?.excel),
  };
  const canWrite = pagePermissions.create || pagePermissions.update;
  // 변경 이력은 저장된 거래처 한 곳을 골랐고 저장하지 않은 변경이 없을 때만 볼 수 있다.
  const historyTarget = selectedRowIds.length === 1
    ? management.rows.find((row) => row.customerId === selectedRowIds[0]) : undefined;
  const historyDocId = historyTarget && !String(historyTarget.customerId).startsWith('new-customer-')
    ? Number(historyTarget.customerId) : NaN;
  const canViewHistory = Number.isSafeInteger(historyDocId) && historyDocId > 0;
  // 그리드는 선택이 같아도 새 배열을 넘기므로, 값이 같으면 상태를 바꾸지 않아 다시 그리기 반복을 막는다.
  const handleSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    setSelectedRowIds((current) => (
      current.length === rowIds.length && current.every((id, index) => id === rowIds[index]) ? current : rowIds
    ));
  }, []);
  useEffect(() => {
    // 주소 검색 창을 클릭과 같은 동작 안에서 바로 열 수 있도록(브라우저 팝업 차단 방지) 스크립트를 미리 불러 둔다.
    if (canWrite) loadPostcodeScript().catch(() => undefined);
  }, [canWrite]);
  const columns = useMemo(
    () => createCustomerColumns(canWrite && !management.saving,
      (row, apply, level) => setClassificationPicker({ row, apply, level }),
      {
        countryOptions: options.countryOptions,
        onOpenPostcodePicker: (_row, apply) => {
          openPostcodeSearch((selection) => apply({ postCode: selection.postalCode, address: selection.address }))
            .catch((cause: unknown) => setError(messageOf(cause, '우편번호 검색 서비스를 불러오지 못했습니다.')));
        },
        onOpenSalesManagerPicker: (_row, apply) => setSalesManagerPicker({ apply }),
      }),
    [canWrite, management.saving, options.countryOptions, setError],
  );
  const detailFields = useMemo<PageSearchField[]>(() => [
    ...toPageSearchFields(columns),
    { field: 'searchBusinessKind1', label: '분류1', type: 'select', searchSpan: 1, options: options.kind1Options },
    {
      field: 'searchBusinessKind2', label: '분류2', type: 'select', searchSpan: 1,
      dependsOn: 'searchBusinessKind1', options: options.kind2Options,
    },
    { field: 'searchSalesManagerName', label: '영업담당자', type: 'text', searchSpan: 1 },
  ], [columns, options.kind1Options, options.kind2Options]);

  const requestSearch = useCallback(
    (filters: CustomerFilters, session: CustomerSearchSession) => {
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
    requestSearch(toCustomerSearchFilters(session), session);
  };

  const handleDefaultSearch = () => {
    const session = {
      keyword: searchQuery.trim(),
      detailValues: searchSession?.detailValues ?? {},
    };
    requestSearch(toCustomerSearchFilters(session), session);
  };

  const handleGridSave = () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (!grid.validate()) return;
    const changes = grid.getChanges();
    const names = firstHeadquartersNames(changes, management.rows);
    if (names.length) {
      setHeadquartersConfirm({ changes, names });
      return;
    }
    void management.saveChanges(changes, (savedRows) => grid.acceptSavedRows(savedRows));
  };

  const confirmHeadquarters = () => {
    const pending = headquartersConfirm;
    const grid = gridRef.current;
    setHeadquartersConfirm(null);
    if (!pending || !grid) return;
    void management.saveChanges(pending.changes, (savedRows) => grid.acceptSavedRows(savedRows));
  };

  const handleValidationErrors = (errors: F1GridValidationError[]) => {
    management.setError(
      [...new Set(errors.map((error) => error.message))].join('\n'),
    );
  };

  const cancelPendingSearch = () => {
    setRefreshConfirmOpen(false);
    setPendingSearch(null);
    setDetailValues(searchSession?.detailValues ?? {});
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
      actions: [{
        label: '거래처분류 설정',
        icon: SettingsIcon,
        visible: canCreateClassification || canUpdateClassification,
        disabled: management.saving,
        onClick: () => setClassificationOpen(true),
      }],
    },
    {
      key: 'write',
      actions: [
        {
          label: '거래처 추가',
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
        {
          label: '추가정보관리',
          icon: ContactsOutlinedIcon,
          visible: pagePermissions.read,
          disabled: !canViewHistory || management.hasChanges || management.saving || management.loading,
          onClick: () => setContactManagerOpen(true),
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
          savingAriaLabel: '거래처 저장 중',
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
      <PageLoadBoundary {...management.initialLoad} label="거래처 목록"
        onRetry={() => management.applyFilters(management.appliedFilters)}>
      <PageSearchArea
        searchField={
          <TextField
            size="small"
            margin="none"
            placeholder="거래처코드/거래처명/약칭 검색"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '거래처 검색' },
              input: {
                endAdornment: searchQuery ? (
                  <IconButton
                    type="button"
                    size="small"
                    edge="end"
                    aria-label="거래처 검색어 초기화"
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
        appliedDetailValues={searchSession?.detailValues ?? {}}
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
        <CustomerGrid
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
          docType="CUSTOMER"
          docId={historyDocId}
          description={`거래처: ${historyTarget.customerCode} ${historyTarget.customerName}`.trim()}
        />
      ) : null}
      {contactManagerOpen && historyTarget && canViewHistory ? (
        <CustomerContactDialog
          customerId={historyDocId}
          customerLabel={`${historyTarget.customerCode} ${historyTarget.customerName}`.trim()}
          canCreate={pagePermissions.create && !management.saving}
          canUpdate={pagePermissions.update && !management.saving}
          canDelete={pagePermissions.update && !management.saving}
          onClose={() => setContactManagerOpen(false)}
        />
      ) : null}
      <ClassificationSettingsDialog open={classificationOpen} kind="partner"
        canCreate={canCreateClassification} canUpdate={canUpdateClassification}
        onClose={() => setClassificationOpen(false)} />
      <ClassificationPickerDialog open={classificationPicker !== null} kind="partner"
        level={classificationPicker?.level}
        parentId={classificationPicker?.level === 2 ? classificationPicker.row.businessKind1 : undefined}
        onClose={() => setClassificationPicker(null)}
        onSelect={(selection) => {
          if (!classificationPicker) return;
          const picked = selection?.row;
          if (picked?.level === 2) {
            // 분류2를 고르면 어느 창에서 열었든 분류1도 함께 적용한다.
            classificationPicker.apply({
              businessKind2: picked.id, businessKind2Name: picked.name,
              ...(selection?.parent ? {
                businessKind1: selection.parent.id, businessKind1Name: selection.parent.name,
                businessKind1SystemCode: selection.parent.systemCode ?? '',
              } : {}),
            });
          } else if (classificationPicker.level === 1) {
            const changed = (classificationPicker.row.businessKind1 ?? null) !== (picked?.id ?? null);
            classificationPicker.apply({
              businessKind1: picked?.id ?? null,
              businessKind1Name: picked?.name ?? '',
              businessKind1SystemCode: picked?.systemCode ?? '',
              ...(changed || !picked ? { businessKind2: null, businessKind2Name: '' } : {}),
            });
          } else {
            classificationPicker.apply({ businessKind2: picked?.id ?? null, businessKind2Name: picked?.name ?? '' });
          }
          setClassificationPicker(null);
        }} />
      <EmployeePickerDialog
        open={salesManagerPicker !== null}
        onClose={() => setSalesManagerPicker(null)}
        onChange={(employee) => salesManagerPicker?.apply({
          salesManagerUserId: employee.userId, salesManagerUserName: employee.userNm,
        })}
        onClear={() => salesManagerPicker?.apply({ salesManagerUserId: null, salesManagerUserName: '' })}
      />
      <UnsavedChangesConfirmDialog
        open={headquartersConfirm !== null}
        title="본사로 지정"
        description={`${headquartersConfirm?.names.join(', ') ?? ''} 거래처를 본사로 지정하면 회사정보의 회사명·사업자번호·대표자·업태·업종·우편번호·주소·전화·팩스가 이 거래처 값으로 바뀝니다(거래처 값이 비어 있는 항목은 회사정보 값으로 채웁니다). 계속할까요?`}
        cancelLabel="취소"
        continueLabel="계속"
        onCancel={() => setHeadquartersConfirm(null)}
        onContinue={confirmHeadquarters}
      />
      <UnsavedChangesConfirmDialog
        open={refreshConfirmOpen}
        title="저장하지 않은 변경사항"
        description="변경사항을 버리고 거래처 목록을 다시 불러오시겠습니까?"
        cancelLabel="취소"
        continueLabel="계속"
        onCancel={cancelPendingSearch}
        onContinue={confirmPendingSearch}
      />
      </PageLoadBoundary>
    </Box>
  );
}

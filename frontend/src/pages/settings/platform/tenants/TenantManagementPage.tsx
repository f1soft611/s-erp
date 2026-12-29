import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import UpgradeIcon from '@mui/icons-material/Upgrade';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { TenantGrid } from './components/TenantGrid';
import { TenantRegisterDialog } from './components/TenantRegisterDialog';
import { TenantDetailDialog, TenantMigrationDialog } from './components/TenantStatusDialogs';
import { DB_STATUS_LABELS } from './data/tenantData';
import { fetchRetryTarget, fetchTenantRows } from './services/tenant.service';
import type { TenantRetryTarget, TenantRow } from './types/tenant.types';

// '업데이트 필요'는 DB 상태 값이 아니라 대기 건수로 보여 주므로 검색 조건에서 뺀다.
const DETAIL_FIELDS: PageSearchField[] = [
  { field: 'dbStatus', label: 'DB 상태', type: 'select', searchSpan: 1, options: Object.entries(DB_STATUS_LABELS).filter(([value]) => value !== 'UPDATE_REQUIRED').map(([value, label]) => ({ value, label })) },
  { field: 'use', label: '사용 여부', type: 'select', searchSpan: 1, options: [{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }] },
];

type Props = {
  isPlatformAdmin: boolean;
  selectedMenuPermissions?: { read: boolean; create: boolean; update: boolean; delete: boolean };
  breadcrumbItems: string[];
};

export function TenantManagementPage({ isPlatformAdmin, selectedMenuPermissions, breadcrumbItems }: Props) {
  const [rows, setRows] = useState<TenantRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { start, succeed, fail, error: pageError, loading } = useInitialLoadState({ networkOnly: true });
  const [keyword, setKeyword] = useState('');
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>({});
  const [applied, setApplied] = useState<Record<string, PageSearchFieldValue>>({});
  const [registerOpen, setRegisterOpen] = useState(false);
  const [detail, setDetail] = useState<TenantRow>();
  const [retryTarget, setRetryTarget] = useState<TenantRetryTarget>();
  const [migration, setMigration] = useState<TenantRow[]>();

  const filtered = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    const status = String(applied.dbStatus ?? '');
    const use = String(applied.use ?? '');
    return rows.filter((row) =>
      (!query || `${row.tenantCode} ${row.tenantName}`.toLowerCase().includes(query))
      && (!status || row.dbStatus === status)
      && (!use || (row.use ? 'Y' : 'N') === use));
  }, [rows, keyword, applied]);

  const load = useCallback(async () => {
    start();
    setLoadError('');
    try {
      setRows(await fetchTenantRows());
      setLoaded(true);
      succeed();
    } catch (cause) {
      setLoadError('테넌트 목록을 조회하지 못했습니다.');
      fail(cause);
    }
  }, [start, succeed, fail]);

  useEffect(() => {
    if (isPlatformAdmin) void load();
  }, [isPlatformAdmin, load]);

  const openRetry = async (row: TenantRow) => {
    setDetail(undefined);
    setLoadError('');
    try {
      setRetryTarget(await fetchRetryTarget(row.id));
    } catch {
      setLoadError('다시 시도할 입력값을 불러오지 못했습니다.');
    }
  };

  const closeForm = (submitted: boolean) => {
    setRegisterOpen(false);
    setRetryTarget(undefined);
    if (submitted) void load();
  };

  const ready = loaded && !loading;
  const pending = rows.filter((row) => row.pendingCount > 0);
  const openMigration = useCallback((row: TenantRow) => setMigration([row]), []);
  const canWrite = Boolean(selectedMenuPermissions?.create || selectedMenuPermissions?.update);

  const actionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [{ label: '조회', icon: SearchIcon, visible: Boolean(selectedMenuPermissions?.read), onClick: () => void load() }],
    },
    {
      key: 'write',
      actions: [
        { label: '등록', icon: AddIcon, visible: canWrite, disabled: !ready, onClick: () => setRegisterOpen(true) },
        { label: '일괄 마이그레이션', icon: UpgradeIcon, visible: canWrite, disabled: !ready || pending.length === 0, onClick: () => setMigration(pending) },
      ],
    },
  ];

  if (!isPlatformAdmin) {
    return <Alert severity="error">플랫폼 관리자만 사용할 수 있습니다.</Alert>;
  }

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', overflow: 'hidden' }}>
      <PageHeader breadcrumbItems={breadcrumbItems} description="테넌트와 테넌트별 데이터베이스를 관리합니다." actionGroups={actionGroups} />
      <PageLoadBoundary error={pageError} loading={loading} label="테넌트 목록" onRetry={() => void load()}>
        <PageSearchArea
          searchField={(
            <TextField
              size="small"
              margin="none"
              placeholder="테넌트코드 / 테넌트명 검색"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              slotProps={{ htmlInput: { 'aria-label': '테넌트 검색' } }}
              sx={(theme) => ({
                width: '100%', height: 40,
                '& .MuiOutlinedInput-root': { height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper },
              })}
            />
          )}
          detailFields={DETAIL_FIELDS}
          detailValues={detailValues}
          appliedDetailValues={applied}
          onDetailValuesChange={setDetailValues}
          onDetailSearch={setApplied}
        />
        <Box sx={{ flex: 1, minHeight: 0, p: 2, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <PageMessageSlot>
            {loadError ? <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert> : null}
          </PageMessageSlot>
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <TenantGrid rows={filtered} loading={loading} highlightKeyword={keyword.trim()} onDetail={setDetail} onMigrate={openMigration} />
          </Box>
        </Box>
      </PageLoadBoundary>
      {registerOpen || retryTarget ? <TenantRegisterDialog existingCodes={rows.map((row) => row.tenantCode)} retry={retryTarget} onClose={closeForm} /> : null}
      {detail ? <TenantDetailDialog tenant={detail} canRetry={Boolean(selectedMenuPermissions?.create)} onRetry={() => void openRetry(detail)} onClose={() => setDetail(undefined)} /> : null}
      {migration ? (
        <TenantMigrationDialog
          tenants={migration}
          canApply={Boolean(selectedMenuPermissions?.update)}
          onClose={(applied) => { setMigration(undefined); if (applied) void load(); }}
        />
      ) : null}
    </Box>
  );
}

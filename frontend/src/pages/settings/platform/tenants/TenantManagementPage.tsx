import { useCallback, useMemo, useState } from 'react';
import { Alert, Box, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import UpgradeIcon from '@mui/icons-material/Upgrade';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { TenantGrid } from './components/TenantGrid';
import { TenantRegisterDialog } from './components/TenantRegisterDialog';
import { TenantDetailDialog, TenantMigrationDialog } from './components/TenantStatusDialogs';
import { DB_STATUS_LABELS } from './data/tenantData';
import { fetchTenantRows } from './services/tenant.service';
import type { TenantRow } from './types/tenant.types';

const DETAIL_FIELDS: PageSearchField[] = [
  { field: 'dbStatus', label: 'DB 상태', type: 'select', searchSpan: 1, options: Object.entries(DB_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
  { field: 'use', label: '사용 여부', type: 'select', searchSpan: 1, options: [{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }] },
];

type Props = {
  isPlatformAdmin: boolean;
  selectedMenuPermissions?: { read: boolean; create: boolean; update: boolean; delete: boolean };
  breadcrumbItems: string[];
};

export function TenantManagementPage({ isPlatformAdmin, selectedMenuPermissions, breadcrumbItems }: Props) {
  const [rows, setRows] = useState<TenantRow[]>(fetchTenantRows);
  const [keyword, setKeyword] = useState('');
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>({});
  const [applied, setApplied] = useState<Record<string, PageSearchFieldValue>>({});
  const [registerOpen, setRegisterOpen] = useState(false);
  const [detail, setDetail] = useState<TenantRow>();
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

  const pending = rows.filter((row) => row.pendingCount > 0);
  const openMigration = useCallback((row: TenantRow) => setMigration([row]), []);
  const canWrite = Boolean(selectedMenuPermissions?.create || selectedMenuPermissions?.update);

  const actionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [{ label: '조회', icon: SearchIcon, visible: Boolean(selectedMenuPermissions?.read), onClick: () => setRows(fetchTenantRows()) }],
    },
    {
      key: 'write',
      actions: [
        { label: '등록', icon: AddIcon, visible: canWrite, onClick: () => setRegisterOpen(true) },
        { label: '일괄 마이그레이션', icon: UpgradeIcon, visible: canWrite, disabled: pending.length === 0, onClick: () => setMigration(pending) },
      ],
    },
  ];

  if (!isPlatformAdmin) {
    return <Alert severity="error">플랫폼 관리자만 사용할 수 있습니다.</Alert>;
  }

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', overflow: 'hidden' }}>
      <PageHeader breadcrumbItems={breadcrumbItems} description="테넌트와 테넌트별 데이터베이스를 관리합니다." actionGroups={actionGroups} />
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
      <Box sx={{ px: 2, pt: 2 }}>
        <Alert severity="warning">화면 확인 단계입니다. 예시 데이터이며 저장·DB 생성·마이그레이션은 동작하지 않습니다.</Alert>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, p: 2, overflow: 'hidden' }}>
        <TenantGrid rows={filtered} highlightKeyword={keyword.trim()} onDetail={setDetail} onMigrate={openMigration} />
      </Box>
      {registerOpen ? <TenantRegisterDialog existingCodes={rows.map((row) => row.tenantCode)} onClose={() => setRegisterOpen(false)} /> : null}
      {detail ? <TenantDetailDialog tenant={detail} onClose={() => setDetail(undefined)} /> : null}
      {migration ? <TenantMigrationDialog tenants={migration} onClose={() => setMigration(undefined)} /> : null}
    </Box>
  );
}

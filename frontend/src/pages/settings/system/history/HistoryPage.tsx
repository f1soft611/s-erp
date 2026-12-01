import { useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Tab, Tabs } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { AccessHistoryTab, type AccessSearchAction } from './components/AccessHistoryTab';

type Props = {
  isPlatformAdmin: boolean;
  selectedMenuPermissions?: { read: boolean; excel?: boolean };
  breadcrumbItems?: string[];
};

const TABS = [
  { key: 'access', label: '접속 이력', ready: true },
  { key: 'change', label: '업무 변경 이력', ready: false },
  { key: 'mail', label: '메일 발송 이력', ready: false },
] as const;

/** 환경설정 > 시스템 관리 > 이력관리. 1단계는 접속 이력만 제공하고 나머지 탭은 준비 중이다. */
export function HistoryPage({ isPlatformAdmin, selectedMenuPermissions, breadcrumbItems }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('access');
  const [searchAction, setSearchAction] = useState<AccessSearchAction | null>(null);
  const canRead = Boolean(selectedMenuPermissions?.read);
  return (
    <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0, height: '100%', width: '100%' }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems?.length ? breadcrumbItems : ['환경설정', '시스템 관리', '이력관리']}
        description="로그인·사용·업무 변경·메일 발송 이력을 조회합니다."
        actionGroups={[{ key: 'read', actions: [{
          label: '조회',
          icon: SearchIcon,
          visible: canRead && tab === 'access',
          disabled: !searchAction || searchAction.disabled,
          onClick: () => searchAction?.run(),
        }] }]}
      />
      {canRead ? (
        <>
          <Tabs
            value={tab}
            onChange={(_event, next) => { if (TABS.find((item) => item.key === next)?.ready) setTab(next); }}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="이력 구분"
            sx={{ px: 2, borderBottom: 1, borderColor: 'divider', flex: '0 0 auto' }}
          >
            {TABS.map((item) => (
              <Tab
                key={item.key}
                value={item.key}
                disabled={!item.ready}
                label={item.ready ? item.label : `${item.label} (준비 중)`}
              />
            ))}
          </Tabs>
          {tab === 'access' ? <AccessHistoryTab isPlatformAdmin={isPlatformAdmin} canExportExcel={Boolean(selectedMenuPermissions?.excel)} onSearchAction={setSearchAction} /> : null}
        </>
      ) : (
        <Box sx={{ p: 2 }}>
          <Alert severity="error">이력관리 조회 권한이 없습니다.</Alert>
        </Box>
      )}
    </Box>
  );
}

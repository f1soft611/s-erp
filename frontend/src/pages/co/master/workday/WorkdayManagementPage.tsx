import AutoFixHighOutlined from '@mui/icons-material/AutoFixHighOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Box, Button, IconButton, LinearProgress, Paper, Typography } from '@mui/material';
import { useCallback, useState } from 'react';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { useNotification } from '../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { WorkdayCalendar } from './components/WorkdayCalendar';
import { WorkdayEditDialog } from './components/WorkdayEditDialog';
import { WorkdayGenerateDialog } from './components/WorkdayGenerateDialog';
import { WorkdaySidePanel } from './components/WorkdaySidePanel';
import { useWorkdayManagement } from './hooks/useWorkdayManagement';
import type { WorkdayGenerateRequest, WorkdayItem } from './types/workday.types';

type WorkdayManagementPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems?: string[];
  selectedMenuPermissions?: MenuPermission;
};

export function WorkdayManagementPage({
  selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions,
}: WorkdayManagementPageProps) {
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const management = useWorkdayManagement(Number(month.slice(0, 4)));
  const { showSuccess } = useNotification();
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const [selected, setSelected] = useState<WorkdayItem | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const canCreate = Boolean(selectedMenuPermissions?.create);
  const canUpdate = Boolean(selectedMenuPermissions?.update);
  const saving = management.busy !== null;
  const { year, setYear } = management;

  useUnsavedChangesBeforeUnload(management.hasChanges);

  const moveMonth = (offset: number) => {
    const [y, m] = month.split('-').map(Number);
    const next = new Date(y, m - 1 + offset, 1);
    setMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
    setYear(next.getFullYear());
  };
  const select = useCallback((item: WorkdayItem) => setSelected(item), []);

  const save = async () => {
    if (await management.save()) showSuccess('업무일이 저장되었습니다.');
  };

  const refreshHolidays = async () => {
    const confirmed = await confirm({
      title: '공휴일 다시 반영',
      description: `${year}년의 법정·대체공휴일을 다시 가져옵니다. 직접 수정한 날짜는 바꾸지 않습니다.`,
      confirmLabel: '반영',
    });
    if (!confirmed) return;
    const count = await management.refreshHolidays();
    if (count === null) return;
    showSuccess(count > 0 ? `${count}건을 반영했습니다` : '새로 반영할 공휴일이 없습니다');
  };

  const generate = async (request: WorkdayGenerateRequest) => {
    await management.generate(request);
    setGenerateOpen(false);
    showSuccess(`${request.year}년 업무일이 생성되었습니다.`);
  };

  const actionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [{
        key: 'search', label: '조회', icon: SearchOutlined, visible: true,
        disabled: saving || management.loading, onClick: () => { void management.reload(); },
      }],
    },
    {
      key: 'write',
      actions: [
        {
          key: 'generate', label: '업무일 생성', icon: AutoFixHighOutlined, visible: canCreate,
          disabled: saving || management.loading, onClick: () => setGenerateOpen(true),
        },
        {
          key: 'refresh-holidays', label: '공휴일 다시 반영', icon: EventRepeatOutlined, visible: canCreate,
          disabled: saving || !management.ready || management.empty || management.hasYearChanges,
          saving: management.busy === 'refresh', savingAriaLabel: '공휴일 반영 중',
          onClick: () => { void refreshHolidays(); },
        },
        {
          key: 'save', label: '저장', icon: SaveOutlined, visible: canUpdate,
          disabled: saving || !management.hasChanges,
          saving: management.busy === 'save', savingAriaLabel: '업무일 저장 중',
          onClick: () => { void save(); },
        },
      ],
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, width: '100%' }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems?.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description}
        actionGroups={actionGroups}
      />
      <PageLoadBoundary {...management.initialLoad} label="업무일" onRetry={() => void management.reload()}>
        <PageMessageArea message={management.error} onClose={() => management.setError('')} />
        <Box sx={{ p: { xs: 1, sm: 2 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 1 }}>
            <IconButton aria-label="이전 달" onClick={() => moveMonth(-1)}><ChevronLeft /></IconButton>
            <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
              {year}년 {Number(month.slice(5))}월
            </Typography>
            <IconButton aria-label="다음 달" onClick={() => moveMonth(1)}><ChevronRight /></IconButton>
          </Box>
          <Box sx={{ height: 4 }}>{management.loading ? <LinearProgress /> : null}</Box>
          {management.empty ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography sx={{ mb: 2 }}>{year}년 업무일이 아직 없습니다.</Typography>
              {canCreate ? (
                <Button variant="contained" onClick={() => setGenerateOpen(true)}>{year}년 업무일 생성</Button>
              ) : null}
            </Paper>
          ) : (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 260px' }, alignItems: 'start' }}>
              <WorkdayCalendar
                month={month}
                items={management.items}
                weeks={management.weeks}
                typeNames={management.typeNames}
                changedDates={management.changes}
                onSelect={select}
              />
              <WorkdaySidePanel month={month} items={management.items} typeNames={management.typeNames} />
            </Box>
          )}
        </Box>
      </PageLoadBoundary>
      {selected ? (
        <WorkdayEditDialog
          item={selected}
          typeNames={management.typeNames}
          readOnly={!canUpdate || saving}
          onApply={management.change}
          onClose={() => setSelected(null)}
        />
      ) : null}
      {generateOpen ? (
        <WorkdayGenerateDialog
          initialYear={year}
          busy={management.busy === 'generate'}
          changedYears={management.changedYears}
          onGenerate={generate}
          onClose={() => setGenerateOpen(false)}
        />
      ) : null}
      {confirmDialog}
    </Box>
  );
}

import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteForeverOutlined';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import { Box } from '@mui/material';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import type { MenuPermission, ModuleItem, PageContent } from '../../dashboard/types/dashboard';
import { EmployeePickerDialog } from '../../../shared/components/employee-picker';
import { useCommonConfirmDialog } from '../../../shared/hooks/useCommonConfirmDialog';
import { WorkerGrid } from './components/WorkerGrid';
import { WorkplaceList } from './components/WorkplaceList';
import { useWorkplaceWorker } from './hooks/useWorkplaceWorker';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

export function WorkplaceWorkerPage({ selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions }: Props) {
  const management = useWorkplaceWorker();
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const canRead = Boolean(selectedMenuPermissions?.read);
  const canCreate = Boolean(selectedMenuPermissions?.create);
  const canUpdate = Boolean(selectedMenuPermissions?.update);
  const canDelete = Boolean(selectedMenuPermissions?.delete);
  const busy = management.loading || management.saving;

  /** 조회(새로고침). 저장하지 않은 변경이 있으면 먼저 버릴지 확인한다. */
  const refresh = async () => {
    if (management.dirty && !await confirm({
      title: '저장하지 않은 변경사항',
      description: '저장하지 않은 변경사항이 사라집니다. 다시 조회하시겠습니까?',
      confirmLabel: '조회', cancelLabel: '취소',
    })) return;
    await management.reload();
  };

  /** 다른 작업장을 선택한다. 저장하지 않은 변경이 있으면 먼저 버릴지 확인한다. */
  const selectWorkplace = async (groupId: number) => {
    if (groupId === management.groupId) return;
    if (management.dirty && !await confirm({
      title: '저장하지 않은 변경사항',
      description: '저장하지 않은 변경사항이 사라집니다. 다른 작업장을 조회하시겠습니까?',
      confirmLabel: '조회', cancelLabel: '취소',
    })) return;
    management.selectWorkplace(groupId);
  };

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
      <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description} actionGroups={[
          { key: 'write', actions: [
            { label: '작업자 추가', icon: AddIcon, visible: canCreate, disabled: busy || !management.groupId, onClick: management.openPicker },
            { label: '조회', icon: SearchIcon, visible: canRead, disabled: busy, onClick: () => void refresh() },
            { label: '저장', icon: SaveIcon, visible: canCreate || canUpdate || canDelete, disabled: !management.dirty || management.saving, onClick: () => void management.save() },
          ] },
          { key: 'delete', actions: [{ label: '삭제', icon: DeleteOutlineIcon, visible: canDelete, disabled: management.saving || management.selectedCount === 0, onClick: () => management.gridRef.current?.deleteSelectedRows() }] },
        ]} />
      <PageLoadBoundary {...management.initialLoad} label="작업장 목록" onRetry={() => void management.reload()}>
      <PageMessageArea message={management.error} onClose={() => management.setError('')} pageSpacing="outer" />
      <Box sx={{
        flex: 1, minHeight: 0, minWidth: 0, p: 2, display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' },
        gridTemplateRows: { xs: 'minmax(200px, 320px) minmax(0, 1fr)', md: '1fr' },
        gap: 2,
      }}>
        <WorkplaceList rows={management.workplaces} loading={management.loading} disabled={management.dirty || busy}
          onSelect={(groupId) => void selectWorkplace(groupId)} />
        <WorkerGrid gridRef={management.gridRef} rows={management.workers} loading={management.workersLoading}
          saving={management.saving} canUpdate={canUpdate} gridKey={management.version}
          onChanges={management.onChanges} onSelectionChange={management.onSelectionChange}
          onValidationErrors={management.setError} />
      </Box>
      </PageLoadBoundary>
      {confirmDialog}
      {management.pickerOpen && (
        <EmployeePickerDialog open selectionMode="multiple" title="작업자 추가"
          selected={[...management.existingWorkerUserIds()].map((userId) => ({
            userId, departmentId: null, departmentNm: '', positionCode: '', positionNm: '', employeeNo: '', userNm: '',
          }))}
          onClose={management.closePicker} onApply={management.applyPicker} />
      )}
    </Box>
  );
}

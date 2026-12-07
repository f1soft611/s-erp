import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteForeverOutlined';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import { Box } from '@mui/material';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import type { MenuPermission, ModuleItem, PageContent } from '../../dashboard/types/dashboard';
import { useCommonConfirmDialog } from '../../../shared/hooks/useCommonConfirmDialog';
import { DefectItemMasterDialog } from './components/DefectItemMasterDialog';
import { DefectItemPickerDialog } from './components/DefectItemPickerDialog';
import { ProcessDefectLinkGrid } from './components/ProcessDefectLinkGrid';
import { ProcessList } from './components/ProcessList';
import { useProcessDefect } from './hooks/useProcessDefect';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

export function ProcessDefectPage({ selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions }: Props) {
  const management = useProcessDefect();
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

  /** 다른 공정을 선택한다. 저장하지 않은 변경이 있으면 먼저 버릴지 확인한다. */
  const selectProcess = async (processId: number) => {
    if (processId === management.processId) return;
    if (management.dirty && !await confirm({
      title: '저장하지 않은 변경사항',
      description: '저장하지 않은 변경사항이 사라집니다. 다른 공정을 조회하시겠습니까?',
      confirmLabel: '조회', cancelLabel: '취소',
    })) return;
    management.selectProcess(processId);
  };

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
      <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description} actionGroups={[
          { key: 'write', actions: [
            { label: '불량항목 관리', icon: SettingsIcon, visible: canCreate || canUpdate || canDelete, disabled: busy, onClick: management.openMasterDialog },
            { label: '불량항목 추가', icon: AddIcon, visible: canCreate, disabled: busy || !management.processId, onClick: management.openPicker },
            { label: '조회', icon: SearchIcon, visible: canRead, disabled: busy, onClick: () => void refresh() },
            { label: '저장', icon: SaveIcon, visible: canCreate || canUpdate || canDelete, disabled: !management.dirty || management.saving, onClick: () => void management.save() },
          ] },
          { key: 'delete', actions: [{ label: '삭제', icon: DeleteOutlineIcon, visible: canDelete, disabled: management.saving || management.selectedCount === 0, onClick: () => management.gridRef.current?.deleteSelectedRows() }] },
        ]} />
      <PageLoadBoundary {...management.initialLoad} label="공정 목록" onRetry={() => void management.reload()}>
      <PageMessageArea message={management.error} onClose={() => management.setError('')} pageSpacing="outer" />
      <Box sx={{
        flex: 1, minHeight: 0, minWidth: 0, p: 2, display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' },
        gridTemplateRows: { xs: 'minmax(200px, 320px) minmax(0, 1fr)', md: '1fr' },
        gap: 2,
      }}>
        <ProcessList rows={management.processes} loading={management.loading} disabled={management.dirty || busy}
          onSelect={(processId) => void selectProcess(processId)} />
        <ProcessDefectLinkGrid gridRef={management.gridRef} rows={management.links} loading={management.linksLoading}
          gridKey={management.version} onChanges={management.onChanges} onSelectionChange={management.onSelectionChange} />
      </Box>
      </PageLoadBoundary>
      {confirmDialog}
      {management.masterDialogOpen && (
        <DefectItemMasterDialog canCreate={canCreate} canUpdate={canUpdate} canDelete={canDelete}
          onClose={management.closeMasterDialog} onSaved={management.onMasterSaved} />
      )}
      {management.pickerOpen && (
        <DefectItemPickerDialog processName={management.processName(management.processId)}
          defectItems={management.pickerItems} linkedDefectItemIds={management.linkedDefectItemIds()}
          loading={management.pickerLoading} error={management.pickerError}
          onClose={management.closePicker} onConfirm={management.applyPicker} />
      )}
    </Box>
  );
}

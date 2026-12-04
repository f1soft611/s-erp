import { useCallback, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Box } from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { SearchResultMessage } from '../../../../shared/components/SearchResultMessage';
import { useNotification } from '../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import type {
  MenuPermission,
  MenuTreeNode,
  ModuleItem,
  PageContent,
} from '../../../dashboard/types/dashboard';
import { deleteWorkStandard } from '../services/workStandard.service';
import type { WorkStandardItem, WorkStandardStatusRow } from '../types/workStandard.types';
import { WorkStandardEditorDialog } from './components/WorkStandardEditorDialog';
import { WorkStandardStatusDetailPanel } from './components/WorkStandardStatusDetailPanel';
import { WorkStandardStatusGrid } from './components/WorkStandardStatusGrid';
import { WorkStandardStatusSearchArea } from './components/WorkStandardStatusSearchArea';
import { useWorkStandardStatus } from './hooks/useWorkStandardStatus';

/** 등록 메뉴의 page key. 수정·개정·삭제 권한은 등록 메뉴 권한을 따른다. */
const WORK_STANDARD_CREATE_PAGE_KEY = 'work-standard-recipe';

function findMenuPermissions(nodes: MenuTreeNode[], pageKey: string): MenuPermission | undefined {
  for (const node of nodes) {
    if (!node.children?.length && node.pageKey === pageKey) return node.permissions;
    const found = node.children ? findMenuPermissions(node.children, pageKey) : undefined;
    if (found) return found;
  }
  return undefined;
}

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

export function WorkStandardStatusPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
}: Props) {
  const status = useWorkStandardStatus();
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [resultMessageDismissed, setResultMessageDismissed] = useState(false);
  const [actionError, setActionError] = useState('');
  const createPermissions = findMenuPermissions(selectedModule.tree, WORK_STANDARD_CREATE_PAGE_KEY);
  const canEdit = Boolean(createPermissions?.update);
  const canCopy = Boolean(createPermissions?.create);
  const canDelete = Boolean(createPermissions?.delete);
  const { openDetail, closeDetail, closeEditor, openEditor, refreshQuietly, applySearch: submitSearch } = status;

  const applySearch = useCallback(
    (values: Parameters<typeof submitSearch>[0]) => {
      setResultMessageDismissed(false);
      submitSearch(values);
    },
    [submitSearch],
  );
  const handleOpen = useCallback((row: WorkStandardStatusRow) => openDetail(row.workStandardId), [openDetail]);
  const handleSaved = useCallback(() => {
    closeEditor();
    setDetailRefresh((current) => current + 1);
    refreshQuietly();
  }, [closeEditor, refreshQuietly]);
  /** 버전 갱신 뒤에는 새 Revision의 상세를 연다. */
  const handleRevised = useCallback(
    (item: WorkStandardItem) => {
      closeEditor();
      openDetail(item.workStandardId);
      setDetailRefresh((current) => current + 1);
      refreshQuietly();
    },
    [closeEditor, openDetail, refreshQuietly],
  );
  const handleDeleted = useCallback(() => {
    closeEditor();
    closeDetail();
    refreshQuietly();
  }, [closeDetail, closeEditor, refreshQuietly]);
  const handleDeleteFromPanel = useCallback(
    async (item: WorkStandardItem) => {
      if (
        !(await confirm({
          description: `관리번호 ${item.managementNo} (Rev ${item.revision}) 작업표준서를 삭제하시겠습니까? 삭제한 작업표준서는 되돌릴 수 없습니다.`,
          confirmLabel: '삭제',
        }))
      ) {
        return;
      }
      try {
        await deleteWorkStandard(item.workStandardId);
        showSuccess(`작업표준서가 삭제되었습니다. 관리번호: ${item.managementNo}`);
        setActionError('');
        handleDeleted();
      } catch (cause) {
        setActionError(cause instanceof Error ? cause.message : '작업표준서를 삭제하지 못했습니다.');
      }
    },
    [confirm, handleDeleted, showSuccess],
  );
  const handleDetailClose = useCallback(() => {
    if (status.editorMode === null) closeDetail();
  }, [closeDetail, status.editorMode]);

  const showResultMessage =
    status.hasLoaded &&
    !status.loading &&
    !status.listInitialLoad.loading &&
    !status.defaultsError &&
    !status.error &&
    !resultMessageDismissed;
  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [
        {
          label: '조회',
          icon: SearchIcon,
          visible: selectedMenuPermissions?.read ?? false,
          disabled: !status.initialized || status.loading,
          onClick: () => applySearch(status.appliedDetailValues),
        },
      ],
    },
  ];

  return (
    <Box
      sx={{
        flex: 1,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <PageHeader
        breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]}
        description={content.description}
        actionGroups={pageActionGroups}
      />
      <PageLoadBoundary {...status.defaultsInitialLoad} label="검색 기본값" onRetry={status.retryDefaults}>
        <PageLoadBoundary {...status.listInitialLoad} label="작업표준서 현황" onRetry={status.retry}>
          <WorkStandardStatusSearchArea
            keyword={status.keyword}
            onKeywordChange={status.setKeyword}
            detailFields={status.detailFields}
            detailValues={status.detailValues}
            appliedDetailValues={status.appliedDetailValues}
            defaultValues={status.searchAreaDefaultValues}
            onDetailValuesChange={status.setDetailValues}
            onSearch={applySearch}
            onReset={status.resetSearch}
            initialized={status.initialized}
            loading={status.defaultsLoading || status.loading}
          />
          <PageMessageArea
            message={status.error || status.defaultsError || actionError || ''}
            onClose={() => {
              status.clearError();
              setActionError('');
            }}
            horizontalPadding="grid"
            salesSpacing="outer"
          />
          {showResultMessage && !actionError ? (
            <SearchResultMessage
              resultCount={status.rows.length}
              horizontalPadding="grid"
              salesSpacing="outer"
              onDismiss={() => setResultMessageDismissed(true)}
            />
          ) : null}
          <Box
            data-testid="work-standard-status-content"
            sx={{
              px: 2,
              pt: showResultMessage ? 0 : 2,
              pb: 2,
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 360,
              minWidth: 0,
            }}
          >
            <Box sx={{ flex: 1, minHeight: 320, minWidth: 0, overflow: 'hidden' }}>
              <WorkStandardStatusGrid
                rows={status.rows}
                loading={status.loading}
                canExportExcel={selectedMenuPermissions?.excel ?? false}
                onOpen={handleOpen}
                highlightKeyword={status.appliedFilters?.keyword}
              />
            </Box>
          </Box>
        </PageLoadBoundary>
      </PageLoadBoundary>
      {status.selectedId !== null ? (
        <WorkStandardStatusDetailPanel
          workStandardId={status.selectedId}
          refreshToken={detailRefresh}
          canEdit={canEdit}
          canCopy={canCopy}
          canDelete={canDelete}
          onClose={handleDetailClose}
          onView={() => openEditor('view')}
          onEdit={() => openEditor('edit')}
          onCopy={() => openEditor('copy')}
          onRevise={() => openEditor('revise')}
          onDelete={(item) => void handleDeleteFromPanel(item)}
        />
      ) : null}
      <WorkStandardEditorDialog
        mode={status.editorMode}
        workStandardId={status.selectedId}
        selectedModule={selectedModule}
        permissions={createPermissions}
        onClose={closeEditor}
        onRequestCopy={() => openEditor('copy')}
        onRequestRevise={() => openEditor('revise')}
        onSaved={handleSaved}
        onRevised={handleRevised}
        onDeleted={handleDeleted}
      />
      {dialog}
    </Box>
  );
}

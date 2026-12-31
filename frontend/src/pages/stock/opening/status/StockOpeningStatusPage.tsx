import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from '@mui/icons-material/Search';
import { Box, IconButton, TextField } from '@mui/material';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOpenDetailFromQuery } from '../../../../shared/hooks/useOpenDetailFromQuery';
import { F1Grid } from '@f1soft/f1-grid';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { SearchResultMessage } from '../../../../shared/components/SearchResultMessage';
import type { MenuPermission, MenuTreeNode, ModuleItem, PageContent } from '../../../../shared/types/dashboard';
import { StockOpeningEditorDialog } from './components/StockOpeningEditorDialog';
import { StockOpeningStatusDetailPanel } from './components/StockOpeningStatusDetailPanel';
import { createStockOpeningStatusColumns } from './data/stockOpeningStatusColumns';
import {
  useStockOpeningStatusDetail,
  useStockOpeningStatusList,
  useStockOpeningStatusSearch,
} from './hooks/useStockOpeningStatus';
import type { StockOpeningStatusRow } from './types/stockOpeningStatus.types';
import { readLinkedId } from '../../../../shared/utils/linkedId';

const CREATE_PAGE_KEY = 'opening-create';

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

export function StockOpeningStatusPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
}: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const search = useStockOpeningStatusSearch();
  const list = useStockOpeningStatusList(search.appliedFilters);
  const detail = useStockOpeningStatusDetail();
  const [searchResultMessageDismissed, setSearchResultMessageDismissed] = useState(false);
  // 수정·취소 권한은 기초재고등록 메뉴의 UPDATE·DELETE 권한을 쓴다(출고현황과 같은 방식).
  const createPermissions = findMenuPermissions(selectedModule.tree, CREATE_PAGE_KEY);

  const { openDetail, closeDetail, closeEditor, refreshDetail } = detail;
  const { refreshQuietly, retry: retryListRequest } = list;
  const refreshListQuietly = useCallback(() => {
    setSearchResultMessageDismissed(false);
    refreshQuietly();
  }, [refreshQuietly]);
  const retryList = useCallback(() => {
    setSearchResultMessageDismissed(false);
    retryListRequest();
  }, [retryListRequest]);
  const applySearch = useCallback(
    (values: Parameters<typeof search.applySearch>[0]) => {
      setSearchResultMessageDismissed(false);
      search.applySearch(values);
    },
    [search.applySearch],
  );
  const handleOpenOpening = useCallback(
    (row: StockOpeningStatusRow) => openDetail(row.stockOpeningId),
    [openDetail],
  );
  // 재고현황 수불 이력의 근거 번호 링크로 들어오면(state.openingId) 해당 기초재고 상세를 바로 연다.
  const requestedOpeningId = readLinkedId(location.state, 'openingId');
  useEffect(() => {
    if (requestedOpeningId === null) return;
    openDetail(requestedOpeningId);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, navigate, openDetail, requestedOpeningId]);
  // 통합검색·공유 링크로 들어오면(state.shortLinkDetail) 해당 상세를 연다.
  useOpenDetailFromQuery('openingId', openDetail);
  const handleSaved = useCallback(() => {
    refreshDetail();
    refreshListQuietly();
  }, [refreshDetail, refreshListQuietly]);
  const handleCanceled = useCallback(() => {
    closeEditor();
    refreshDetail();
    refreshListQuietly();
  }, [closeEditor, refreshDetail, refreshListQuietly]);
  const handleDetailClose = useCallback(() => {
    if (detail.editorMode === null) closeDetail();
  }, [closeDetail, detail.editorMode]);

  const columns = useMemo(
    () => createStockOpeningStatusColumns({ onOpenOpening: handleOpenOpening }),
    [handleOpenOpening],
  );

  const canEdit = Boolean(detail.item && createPermissions?.update && detail.item.useAt !== 'N');
  const showSearchResultMessage =
    list.hasLoaded &&
    !list.loading &&
    !list.initialLoad.loading &&
    !search.defaultsError &&
    !list.error &&
    !searchResultMessageDismissed;
  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [
        {
          label: '조회',
          icon: SearchIcon,
          visible: selectedMenuPermissions?.read ?? false,
          disabled: !search.defaultsInitialized || list.loading,
          onClick: () => applySearch(search.appliedDetailValues),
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
      <PageLoadBoundary {...search.defaultsInitialLoad} label="검색 기본값" onRetry={search.retryDefaults}>
        <PageLoadBoundary {...list.initialLoad} label="기초재고현황" onRetry={retryList}>
          <PageSearchArea
            searchField={
              <TextField
                size="small"
                margin="none"
                placeholder="문서번호/품목코드/품목명 검색"
                value={search.keyword}
                disabled={!search.defaultsInitialized}
                onChange={(event) => search.setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && search.defaultsInitialized) {
                    applySearch(search.appliedDetailValues);
                  }
                }}
                slotProps={{
                  htmlInput: { 'aria-label': '기초재고현황 빠른 검색' },
                  input: {
                    endAdornment: search.keyword ? (
                      <IconButton
                        type="button"
                        size="small"
                        edge="end"
                        aria-label="기초재고현황 검색어 초기화"
                        onClick={() => search.setKeyword('')}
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
                    backgroundColor: theme.palette.background.paper,
                  },
                })}
              />
            }
            onDefaultSearch={() => {
              if (search.defaultsInitialized) applySearch(search.appliedDetailValues);
            }}
            detailFields={search.detailFields}
            detailValues={search.detailValues}
            appliedDetailValues={search.appliedDetailValues}
            defaultValues={search.searchAreaDefaultValues}
            onDetailValuesChange={search.setDetailValues}
            onDetailSearch={applySearch}
            onDetailReset={(values) => {
              search.setDetailValues(values);
              search.resetSearch();
            }}
            detailLoading={search.defaultsLoading || list.loading || !search.defaultsInitialized}
          />
          <PageMessageSlot>
            {(search.defaultsError ?? list.error) ? (
              <PageMessageArea
                message={search.defaultsError ?? list.error}
                onClose={list.clearError}
                horizontalPadding="grid"
                pageSpacing="outer"
              />
            ) : null}
            {showSearchResultMessage ? (
              <SearchResultMessage
                resultCount={list.rows.length}
                horizontalPadding="grid"
                pageSpacing="outer"
                onDismiss={() => setSearchResultMessageDismissed(true)}
              />
            ) : null}
          </PageMessageSlot>
          <Box
            sx={{
              px: 2,
              pt: showSearchResultMessage ? 0 : 2,
              pb: 2,
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 360,
              minWidth: 0,
            }}
          >
            <Box sx={{ flex: 1, minHeight: 320, minWidth: 0, overflow: 'hidden' }}>
              <F1Grid
                highlightKeyword={search.appliedFilters?.keyword}
                ariaLabel="기초재고현황 목록"
                columns={columns}
                storageKey="materials-stock-opening-status-v1"
                rowKey="stockOpeningDetailId"
                rows={list.rows}
                loading={list.loading}
                showCheckbox={false}
                selectionMode="row"
                selectRowOnContextMenu={false}
                allowAddRowInContextMenu={false}
                allowDuplicateRowInContextMenu={false}
                allowDeleteRowInContextMenu={false}
                canExportExcel={selectedMenuPermissions?.excel ?? false}
                height="100%"
                minHeight={320}
              />
            </Box>
          </Box>
        </PageLoadBoundary>
      </PageLoadBoundary>
      {detail.selectedId !== null ? (
        <StockOpeningStatusDetailPanel
          item={detail.item}
          loading={detail.loading}
          error={detail.error}
          canEdit={canEdit}
          onClose={handleDetailClose}
          onView={() => detail.openEditor('view')}
          onEdit={() => detail.openEditor('edit')}
        />
      ) : null}
      <StockOpeningEditorDialog
        mode={detail.editorMode}
        stockOpeningId={detail.selectedId}
        selectedModule={selectedModule}
        permissions={createPermissions}
        onClose={closeEditor}
        onSaved={handleSaved}
        onCanceled={handleCanceled}
      />
    </Box>
  );
}

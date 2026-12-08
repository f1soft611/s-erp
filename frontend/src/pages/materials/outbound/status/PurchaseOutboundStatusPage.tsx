import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from '@mui/icons-material/Search';
import { Box, IconButton, TextField } from '@mui/material';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { F1Grid } from '../../../../shared/components/f1-grid';
import type { F1GridOption } from '../../../../shared/components/f1-grid/types/grid.types';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../../shared/components/PageSearchArea';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { SearchResultMessage } from '../../../../shared/components/SearchResultMessage';
import { useOpenDetailFromQuery } from '../../../../shared/hooks/useOpenDetailFromQuery';
import { useCopyPurchaseDocumentLink } from '../../../../shared/hooks/useCopyPurchaseDocumentLink';
import type { MenuPermission, MenuTreeNode, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { fetchPurchaseUseTypeOptions } from '../../request/create/services/purchaseRequest.service';
import { PurchaseOutboundEditorDialog } from './components/PurchaseOutboundEditorDialog';
import { PurchaseOutboundStatusDetailPanel } from './components/PurchaseOutboundStatusDetailPanel';
import { createPurchaseOutboundStatusColumns } from './data/purchaseOutboundStatusColumns';
import {
  usePurchaseOutboundStatusDetail,
  usePurchaseOutboundStatusList,
  usePurchaseOutboundStatusSearch,
} from './hooks/usePurchaseOutboundStatus';
import type { PurchaseOutboundStatusRow } from './types/purchaseOutboundStatus.types';
import { readLinkedId } from '../../stock/status/services/stockStatus.service';

const REQUEST_CREATE_PAGE_KEY = 'outbound-request-create';
const OUTBOUND_CREATE_PAGE_KEY = 'outbound-create';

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

export function PurchaseOutboundStatusPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
}: Props) {
  const search = usePurchaseOutboundStatusSearch();
  const list = usePurchaseOutboundStatusList(search.appliedFilters);
  const detail = usePurchaseOutboundStatusDetail();
  const requestPermissions = findMenuPermissions(selectedModule.tree, REQUEST_CREATE_PAGE_KEY);
  const outboundPermissions = findMenuPermissions(selectedModule.tree, OUTBOUND_CREATE_PAGE_KEY);
  const [useTypeOptions, setUseTypeOptions] = useState<F1GridOption[]>([]);
  const [selectedCanceled, setSelectedCanceled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    fetchPurchaseUseTypeOptions()
      .then((options) => {
        if (active) setUseTypeOptions(options);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const { openDetail, closeDetail, closeEditor, refreshDetail } = detail;
  const { refreshQuietly } = list;
  const handleOpenRequest = useCallback((row: PurchaseOutboundStatusRow) => {
    setSelectedCanceled(row.status === 'CANCELED');
    openDetail(row.purchaseOutboundRequestId);
  }, [openDetail]);
  // 재고현황 수불 이력의 근거 번호 링크로 들어오면(state.requestId) 해당 출고의뢰 상세를 바로 연다.
  // 목록 행을 거치지 않으므로 취소 여부는 알 수 없어 정상으로 둔다(상세 본문의 출고 이력으로 확인한다).
  const requestedRequestId = readLinkedId(location.state, 'requestId');
  const requestedOutboundId = readLinkedId(location.state, 'outboundId');
  const [pendingOutboundId, setPendingOutboundId] = useState<number | null>(null);
  useEffect(() => {
    if (requestedRequestId === null) return;
    setSelectedCanceled(false);
    setPendingOutboundId(requestedOutboundId);
    openDetail(requestedRequestId);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, navigate, openDetail, requestedOutboundId, requestedRequestId]);
  // 수불 이력의 출고 근거로 들어오면 의뢰 상세의 출고 이력이 로드된 뒤 해당 출고 창을 연다(상세 표 링크와 같은 모드 규칙).
  const canOpenOutbound = Boolean(outboundPermissions?.read);
  const canEditOutbound = Boolean(outboundPermissions?.update || outboundPermissions?.delete);
  const { history: detailHistory, loading: detailLoading, openEditor } = detail;
  useEffect(() => {
    if (pendingOutboundId === null || detailLoading) return;
    const target = detailHistory.find((row) => row.purchaseOutboundId === pendingOutboundId);
    if (!target) return;
    setPendingOutboundId(null);
    if (canOpenOutbound) {
      openEditor({ kind: 'outbound', mode: canEditOutbound && target.status === 'ACTIVE' ? 'edit' : 'view', purchaseOutboundId: target.purchaseOutboundId });
    }
  }, [canEditOutbound, canOpenOutbound, detailHistory, detailLoading, openEditor, pendingOutboundId]);
  const copyPurchaseLink = useCopyPurchaseDocumentLink();
  useOpenDetailFromQuery('purchaseOutboundRequestId', openDetail);
  const handleChanged = useCallback((closeAll: boolean) => {
    closeEditor();
    if (closeAll) closeDetail();
    else refreshDetail();
    refreshQuietly();
  }, [closeDetail, closeEditor, refreshDetail, refreshQuietly]);
  const handleDetailClose = useCallback(() => {
    if (detail.editor === null) closeDetail();
  }, [closeDetail, detail.editor]);

  const columns = useMemo(
    () => createPurchaseOutboundStatusColumns({ onOpenRequest: handleOpenRequest, useTypeOptions }),
    [handleOpenRequest, useTypeOptions],
  );
  // 검색 기본값 계산은 고정 필드로 하고, 화면에 보이는 선택지만 불러온 옵션으로 채운다.
  const displayDetailFields = useMemo(
    () => search.detailFields.map((field) =>
      field.field === 'useTypeName' ? { ...field, options: useTypeOptions } : field),
    [search.detailFields, useTypeOptions],
  );

  const showSearchResultMessage =
    list.hasLoaded && !list.loading && !list.initialLoad.loading && !search.defaultsError && !list.error;
  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [
        {
          label: '조회',
          icon: SearchIcon,
          visible: selectedMenuPermissions?.read ?? false,
          disabled: !search.defaultsInitialized || list.loading,
          onClick: () => search.applySearch(search.appliedDetailValues),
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
        <PageLoadBoundary {...list.initialLoad} label="출고의뢰별출고현황" onRetry={list.retry}>
          <PageSearchArea
            searchField={
              <TextField
                size="small"
                margin="none"
                placeholder="의뢰번호/품목/요청자 검색"
                value={search.keyword}
                disabled={!search.defaultsInitialized}
                onChange={(event) => search.setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && search.defaultsInitialized) {
                    search.applySearch(search.appliedDetailValues);
                  }
                }}
                slotProps={{
                  htmlInput: { 'aria-label': '출고의뢰별출고현황 빠른 검색' },
                  input: {
                    endAdornment: search.keyword ? (
                      <IconButton
                        type="button"
                        size="small"
                        edge="end"
                        aria-label="출고의뢰별출고현황 검색어 초기화"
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
              if (search.defaultsInitialized) search.applySearch(search.appliedDetailValues);
            }}
            detailFields={displayDetailFields}
            detailValues={search.detailValues}
            appliedDetailValues={search.appliedDetailValues}
            defaultValues={search.searchAreaDefaultValues}
            onDetailValuesChange={search.setDetailValues}
            onDetailSearch={search.applySearch}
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
              <SearchResultMessage resultCount={list.rows.length} horizontalPadding="grid" pageSpacing="outer" />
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
                ariaLabel="출고의뢰별출고현황 목록"
                columns={columns}
                storageKey="materials-purchase-outbound-status-grid-v1"
                rowKey="purchaseOutboundRequestDetailId"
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
        <PurchaseOutboundStatusDetailPanel
          item={detail.item}
          history={detail.history}
          loading={detail.loading}
          error={detail.error}
          canceled={selectedCanceled}
          canEditRequest={Boolean(requestPermissions?.update)}
          canOpenOutbound={canOpenOutbound}
          canEditOutbound={canEditOutbound}
          onClose={handleDetailClose}
          onViewRequest={() => detail.openEditor({ kind: 'request', mode: 'view' })}
          onEditRequest={() => detail.openEditor({ kind: 'request', mode: 'edit' })}
          onShare={() => { if (detail.item) void copyPurchaseLink('purchase-outbound-request', detail.item.purchaseOutboundRequestId); }}
          onOpenOutbound={(purchaseOutboundId, mode) =>
            detail.openEditor({ kind: 'outbound', mode, purchaseOutboundId })}
        />
      ) : null}
      <PurchaseOutboundEditorDialog
        editor={detail.editor}
        purchaseOutboundRequestId={detail.selectedId}
        selectedModule={selectedModule}
        requestPermissions={requestPermissions}
        outboundPermissions={outboundPermissions}
        onClose={closeEditor}
        onChanged={handleChanged}
      />
    </Box>
  );
}

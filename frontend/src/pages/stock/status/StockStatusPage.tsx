import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from '@mui/icons-material/Search';
import { Box, IconButton, TextField, Typography } from '@mui/material';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { F1Grid } from '../../../shared/components/f1-grid';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../shared/components/PageSearchArea';
import type { PermissionActionGroupDefinition } from '../../../shared/components/PermissionGroup';
import { SearchResultMessage } from '../../../shared/components/SearchResultMessage';
import type { MenuPermission, ModuleItem, PageContent } from '../../../shared/types/dashboard';
import { StockLedgerPanel } from './components/StockLedgerPanel';
import { createStockStatusColumns } from './data/stockStatusColumns';
import type { StockLedgerLink } from './services/stockStatus.service';
import { useStockLedger, useStockStatusList, useStockStatusSearch } from './hooks/useStockStatus';
import type { StockStatusRow } from './types/stockStatus.types';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

/** 조회 조건 입력칸만 만드는 컬럼(그리드에는 값이 없다). 실제 표시 열은 warehouseName·locationLabel 등 별도 컬럼이다. */
const SEARCH_ONLY_FIELDS = new Set(['groupBy', 'periodDt', 'warehouseId', 'locationCode', 'nearDays', 'includeZero']);

function formatNumber(value: number) {
  return value.toLocaleString('ko-KR', { maximumFractionDigits: 6 });
}

/** 재고현황: 현재고(LOT별·합산)와 수불 이력을 읽기 전용으로 조회한다. */
export function StockStatusPage({ currentMenuName, content, breadcrumbItems, selectedMenuPermissions }: Props) {
  const navigate = useNavigate();
  const search = useStockStatusSearch();
  const list = useStockStatusList(search.appliedFilters);
  const ledger = useStockLedger();
  const [searchResultMessageDismissed, setSearchResultMessageDismissed] = useState(false);
  const { open: openLedger, close: closeLedger } = ledger;
  const view = search.appliedFilters?.groupBy ?? 'LOT';
  const retryList = useCallback(() => {
    setSearchResultMessageDismissed(false);
    list.retry();
  }, [list]);
  const applySearch = useCallback(
    (values: Parameters<typeof search.applySearch>[0]) => {
      setSearchResultMessageDismissed(false);
      search.applySearch(values);
    },
    [search.applySearch],
  );

  const handleOpenLedger = useCallback(
    (row: StockStatusRow) => {
      openLedger({
        materialId: row.materialId,
        ...(row.warehouseId != null ? { warehouseId: row.warehouseId } : {}),
        ...(row.lotId != null ? { lotId: row.lotId, locationCode: row.locationCode ?? '' } : {}),
      });
    },
    [openLedger],
  );
  const selectedRow = useMemo(
    () =>
      ledger.query
        ? (list.rows.find(
            (row) =>
              row.materialId === ledger.query?.materialId &&
              (row.warehouseId ?? undefined) === ledger.query?.warehouseId &&
              (row.lotId ?? undefined) === ledger.query?.lotId &&
              (ledger.query?.lotId === undefined || (row.locationCode ?? '') === (ledger.query?.locationCode ?? '')),
          ) ?? null)
        : null,
    [ledger.query, list.rows],
  );
  const handleNavigate = useCallback((link: StockLedgerLink) => navigate(link.path, { state: link.state }), [navigate]);

  // 조회 조건 입력칸 전용 컬럼은 그리드 열에서 뺀다(저장된 열 설정과 무관하게 표시되지 않게 한다).
  const columns = useMemo(
    () =>
      createStockStatusColumns({ view, warehouseOptions: search.warehouseOptions, onOpenLedger: handleOpenLedger }).filter(
        (column) => !SEARCH_ONLY_FIELDS.has(String(column.field)),
      ),
    [handleOpenLedger, search.warehouseOptions, view],
  );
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
        <PageLoadBoundary {...list.initialLoad} label="재고현황" onRetry={retryList}>
          <PageSearchArea
            searchField={
              <TextField
                size="small"
                margin="none"
                placeholder="품목코드/품목명 검색"
                value={search.keyword}
                disabled={!search.defaultsInitialized}
                onChange={(event) => search.setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && search.defaultsInitialized) {
                    applySearch(search.appliedDetailValues);
                  }
                }}
                slotProps={{
                  htmlInput: { 'aria-label': '재고현황 빠른 검색' },
                  input: {
                    endAdornment: search.keyword ? (
                      <IconButton
                        type="button"
                        size="small"
                        edge="end"
                        aria-label="재고현황 검색어 초기화"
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
                // 숨김 컬럼은 그리드가 처음 만들어질 때만 정해지므로 보기 단위가 바뀌면 새로 만든다.
                key={view}
                highlightKeyword={search.appliedFilters?.materialKeyword}
                ariaLabel="재고현황 목록"
                columns={columns}
                storageKey={`materials-stock-status-${view.toLowerCase()}-v1`}
                rowKey="rowKey"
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
            {list.hasLoaded ? (
              <Box
                role="group"
                aria-label="수량 합계 표시"
                sx={{
                  mt: 1.5,
                  p: { xs: 1.25, sm: 1.5 },
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                }}
              >
                <Typography
                  variant="body2"
                  aria-label="수량 합계"
                  sx={{
                    position: 'absolute',
                    width: 1,
                    height: 1,
                    p: 0,
                    overflow: 'hidden',
                    clip: 'rect(0, 0, 0, 0)',
                    whiteSpace: 'nowrap',
                    border: 0,
                  }}
                >
                  합계 · 이월 {formatNumber(list.totals.totalCarryQty)} · 입고 {formatNumber(list.totals.totalInQty)} · 출고{' '}
                  {formatNumber(list.totals.totalOutQty)} · 재고 {formatNumber(list.totals.totalQty)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  조회 결과 수량 합계
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                    gap: 1,
                  }}
                >
                  {[
                    { label: '이월', value: list.totals.totalCarryQty },
                    { label: '입고', value: list.totals.totalInQty },
                    { label: '출고', value: list.totals.totalOutQty },
                    { label: '재고', value: list.totals.totalQty, emphasize: true },
                  ].map((total) => (
                    <Box
                      key={total.label}
                      sx={{
                        minWidth: 0,
                        px: 1.5,
                        py: 1,
                        borderRadius: 1,
                        bgcolor: total.emphasize ? 'action.selected' : 'action.hover',
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" component="div">
                        {total.label}
                      </Typography>
                      <Typography
                        variant="subtitle1"
                        component="div"
                        sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
                      >
                        {formatNumber(total.value)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ) : null}
          </Box>
        </PageLoadBoundary>
      </PageLoadBoundary>
      {ledger.query && selectedRow ? (
        <StockLedgerPanel
          row={selectedRow}
          view={view}
          asOf={search.appliedFilters?.periodTo}
          result={ledger.result}
          loading={ledger.loading}
          error={ledger.error}
          onClose={closeLedger}
          onNavigate={handleNavigate}
        />
      ) : null}
    </Box>
  );
}

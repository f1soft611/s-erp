import { useEffect, useMemo, useRef, useState } from 'react';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import { Box, Button, IconButton, Menu, MenuItem, Stack, Tab, Tabs, TextField } from '@mui/material';
import { ChangeHistoryPanel } from '../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../shared/components/CommonDialog';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../shared/components/PageSearchArea';
import { OwnerCommentsSection } from '../../../shared/components/feed/OwnerCommentsSection';
import { PostDetailPanel } from '../../../shared/components/feed/PostDetailPanel';
import { PageAreaOverlay } from '../../../shared/components/view-mode/PageAreaOverlay';
import type { PageSearchFieldValue } from '../../../shared/components/page-search/searchFields';
import type { PermissionActionGroupDefinition } from '../../../shared/components/permissionGroupData';
import { PurchaseCalendarCalendarView } from './components/PurchaseCalendarCalendarView';
import { PurchaseCalendarItemTimelineView } from './components/PurchaseCalendarItemTimelineView';
import { PurchaseCalendarSupplierTimelineView } from './components/PurchaseCalendarSupplierTimelineView';
import { PurchaseCalendarDetailHeader } from './components/PurchaseCalendarDetailHeader';
import { PurchaseCalendarDetailPanel } from './components/PurchaseCalendarDetailPanel';
import { PurchaseCalendarSummaryCards } from './components/PurchaseCalendarSummaryCards';
import type { PurchaseCalendarCommentTarget } from './data/purchaseCalendarComments';
import { filtersToSearchValues, PURCHASE_CALENDAR_SEARCH_FIELDS, searchValuesToFilters } from './data/purchaseCalendarSearch';
import { usePurchaseCalendarData } from './hooks/usePurchaseCalendarData';
import { focusDateOf } from './services/purchaseCalendar.service';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent, PurchaseCalendarPageProps, PurchaseCalendarView } from './types/purchaseCalendar.types';
import type { MenuTreeNode } from '../../../shared/types/dashboard';

/** 구매 종합캘린더(조회 전용). 달력·타임라인은 같은 검색 조건·같은 서버 응답을 공유한다. */
export function PurchaseCalendarPage({ selectedModule, currentMenuName, content, breadcrumbItems }: PurchaseCalendarPageProps) {
  const data = usePurchaseCalendarData();
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>(() => filtersToSearchValues(data.filters));
  const [keyword, setKeyword] = useState(data.filters.keyword);
  const calendarFocus = useRef({ date: focusDateOf(data.filters.startDate, data.filters.endDate), viewType: 'dayGridMonth' });
  const runSearch = (next: Parameters<typeof data.search>[0]) => {
    calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) };
    return data.search(next);
  };
  useEffect(() => {
    setDetailValues((values) => ({ ...values, period: { from: data.filters.startDate, to: data.filters.endDate } }));
  }, [data.filters.startDate, data.filters.endDate]);
  const appliedValues = useMemo(() => filtersToSearchValues(data.filters), [data.filters]);

  const moveRange = (startDate: string, endDate: string) => {
    const next = { ...data.filters, startDate, endDate, keyword: keyword.trim() };
    void data.search(next);
  };

  const closeDetail = () => data.select(null);

  // 헤더 "새로고침" 버튼: 현재 입력된 검색어·검색조건으로 다시 조회한다(Enter 검색과 동일, 영업 종합캘린더와 같은 패턴).
  const actions: PermissionActionGroupDefinition[] = [{
    key: 'read',
    actions: [{
      label: '새로고침', icon: RefreshIcon, disabled: data.loading,
      onClick: () => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() }),
    }],
  }];

  const body = <Box data-testid="purchase-calendar-body" data-view={data.view} sx={{ flex: '0 0 auto', minHeight: 320, minWidth: 0 }}>
    {data.view === 'calendar'
      ? <PurchaseCalendarCalendarView events={data.events} rangeStart={data.filters.startDate} rangeEnd={data.filters.endDate}
        initialDate={calendarFocus.current.date} initialViewType={calendarFocus.current.viewType}
        onViewChange={(viewType, date) => { calendarFocus.current = { date, viewType }; }}
        onSelect={data.select} onRangeChange={moveRange} />
      : data.view === 'supplier-timeline'
        ? <PurchaseCalendarSupplierTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />
        : <PurchaseCalendarItemTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />}
  </Box>;

  return <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
    <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]} description={content.description} actionGroups={actions} />
    <PageLoadBoundary {...data.initialLoad} label="구매 종합캘린더" onRetry={() => void data.reload()}>
      <PageSearchArea detailFields={PURCHASE_CALENDAR_SEARCH_FIELDS} detailValues={detailValues} appliedDetailValues={appliedValues}
        onDetailValuesChange={setDetailValues} detailLoading={data.loading}
        onDetailSearch={(values) => { setDetailValues(values); void runSearch({ ...searchValuesToFilters(values), keyword: keyword.trim() }); }}
        onDetailReset={() => { setKeyword(''); const next = data.reset(); calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) }; setDetailValues(filtersToSearchValues(next)); }}
        onDefaultSearch={() => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() })}
        searchField={<TextField size="small" margin="none" placeholder="구매처/품목/발주번호 검색"
          value={keyword} onChange={(event) => setKeyword(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': '구매 종합캘린더 빠른 검색' } }}
          sx={(theme) => ({ width: '100%', height: 40, '& .MuiOutlinedInput-root': {
            height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper,
          } })} />} />
      <Box data-testid="purchase-calendar-content" sx={{ px: 2, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0, flex: 1, overflow: 'auto', '& > *': { flexShrink: 0 } }}>
        <PageMessageSlot>
          {data.error ? <PageMessageArea message={data.error} onClose={() => data.setError('')} horizontalPadding="none" /> : null}
        </PageMessageSlot>
        <PurchaseCalendarSummaryCards summary={data.summary} />
        <Box data-testid="purchase-calendar-main-card" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 2, pt: 0.5, pb: 2, minWidth: 0 }}>
        <Tabs sx={{ mb: 2 }} value={data.view} onChange={(_, next: PurchaseCalendarView) => data.setView(next)} aria-label="보기 방식">
          <Tab value="calendar" label="달력" />
          <Tab value="supplier-timeline" label="구매처별 타임라인" />
          <Tab value="item-timeline" label="품목별 타임라인" />
        </Tabs>
        {body}
        </Box>
      </Box>
    </PageLoadBoundary>
    {data.selected ? <PurchaseCalendarDetailOverlay key={data.selected.purchaseOrderDetailId} selected={data.selected} tree={selectedModule.tree} onClose={closeDetail} /> : null}
  </Box>;
}

/**
 * 우측 상세 오버레이. 본문·재고·댓글 조회가 모두 끝날 때까지 스피너 1개만 보이고(자식은 마운트 유지), 끝나면 한 번에 보여 준다.
 * 댓글·이력 대상은 DetailPanel이 연결문서 목록에서 고른 값을 보고한다(기본값은 가장 진행된 문서).
 */
function PurchaseCalendarDetailOverlay({ selected, tree, onClose }: { selected: PurchaseCalendarEvent; tree: MenuTreeNode[]; onClose: () => void }) {
  const key = selected.purchaseOrderDetailId;
  const [detailKey, setDetailKey] = useState<number | null>(null);
  const [author, setAuthor] = useState<PurchaseCalendarAuthor | null>(null);
  const [stockId, setStockId] = useState<number | null>(null);
  const [commentTarget, setCommentTarget] = useState<PurchaseCalendarCommentTarget | null>(null);
  const [commentsId, setCommentsId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const commentsKey = commentTarget ? `${commentTarget.docType}:${commentTarget.docId}` : null;
  const loading = detailKey !== key || stockId !== selected.materialId || (commentsKey !== null && commentsId !== commentsKey);
  const subtitle = `발주번호: ${selected.orderNo}`;

  return <PageAreaOverlay onClose={onClose}>
    <PostDetailPanel bordered title="발주 상세" subtitle={subtitle} onClose={onClose}
      isLoading={loading} keepChildrenMountedWhileLoading loadingLabel="상세를 불러오는 중입니다.">
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <PurchaseCalendarDetailHeader selected={selected} author={author} actions={commentTarget ? <>
          <IconButton aria-label="상세 더보기" size="small" onClick={(e) => setMenuAnchor(e.currentTarget)}><MoreVertIcon fontSize="small" /></IconButton>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            <MenuItem onClick={() => { setMenuAnchor(null); setHistoryOpen(true); }}>이력보기</MenuItem>
          </Menu>
        </> : null} />
        <PurchaseCalendarDetailPanel selected={selected} tree={tree}
          onDetailSettled={(settledKey, settledAuthor) => { setAuthor(settledAuthor); setDetailKey(settledKey); }}
          onStockSettled={setStockId}
          onCommentTargetChange={setCommentTarget} />
        {commentTarget ? <OwnerCommentsSection ownerType={commentTarget.docType} ownerId={commentTarget.docId}
          onSettled={() => setCommentsId(`${commentTarget.docType}:${commentTarget.docId}`)} /> : null}
      </Stack>
    </PostDetailPanel>
    {commentTarget ? <CommonDialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="변경 이력" actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>} description={subtitle} size="lg" fullScreenOnMobile>
      {commentTarget.docType === 'PURCHASE_ORDER' ? <ChangeHistoryPanel docType="PURCHASE_ORDER" docId={commentTarget.docId} />
        : commentTarget.docType === 'PURCHASE_ARRIVAL' ? <ChangeHistoryPanel docType="PURCHASE_ARRIVAL" docId={commentTarget.docId} />
        : commentTarget.docType === 'QUALITY_INSPECTION' ? <ChangeHistoryPanel docType="QUALITY_INSPECTION" docId={commentTarget.docId} />
        : <ChangeHistoryPanel docType="PURCHASE_RECEIPT" docId={commentTarget.docId} />}
    </CommonDialog> : null}
  </PageAreaOverlay>;
}

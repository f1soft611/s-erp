import { useEffect, useMemo, useRef, useState } from 'react';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import { Box, IconButton, Menu, MenuItem, Stack, Tab, Tabs, TextField } from '@mui/material';
import { ChangeHistoryPanel } from '../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../shared/components/CommonDialog';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../shared/components/PermissionGroup';
import { PageSearchArea } from '../../../shared/components/PageSearchArea';
import { OwnerCommentsSection } from '../../../shared/components/feed/OwnerCommentsSection';
import { PostDetailPanel } from '../../../shared/components/feed/PostDetailPanel';
import { renderGroupwareLinkPreview } from '../../groupware/shared/components/renderGroupwareLinkPreview';
import { PageAreaOverlay } from '../../../shared/components/view-mode/PageAreaOverlay';
import type { PageSearchFieldValue } from '../../../shared/components/page-search/searchFields';
import { SalesCalendarCalendarView } from './components/SalesCalendarCalendarView';
import { SalesCalendarItemTimelineView } from './components/SalesCalendarItemTimelineView';
import { SalesCalendarTimelineView } from './components/SalesCalendarTimelineView';
import { SalesCalendarDetailHeader } from './components/SalesCalendarDetailHeader';
import { SalesCalendarDetailPanel } from './components/SalesCalendarDetailPanel';
import { SalesCalendarSummaryCards } from './components/SalesCalendarSummaryCards';
import { resolveCommentTarget } from './data/salesCalendarComments';
import { filtersToSearchValues, SALES_CALENDAR_SEARCH_FIELDS, searchValuesToFilters } from './data/salesCalendarSearch';
import { useSalesCalendarData } from './hooks/useSalesCalendarData';
import { focusDateOf } from './services/salesCalendar.service';
import type { SalesCalendarAuthor, SalesCalendarEvent, SalesCalendarPageProps, SalesCalendarView } from './types/salesCalendar.types';
import type { MenuTreeNode } from '../../../shared/types/dashboard';

/**
 * 영업 종합캘린더(조회 전용). 기준 화면: 출하계획현황(SalesDeliveryPlanStatusPage)의 헤더·검색·메시지 배치.
 * 달력과 타임라인은 같은 검색 조건·같은 서버 응답을 공유한다.
 */
export function SalesCalendarPage({ selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions }: SalesCalendarPageProps) {
  const data = useSalesCalendarData();
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>(() => filtersToSearchValues(data.filters));
  const [keyword, setKeyword] = useState(data.filters.keyword);
  // 달력이 마지막으로 보여준 날짜·보기 방식. 다른 탭을 다녀와도 같은 달을 다시 열기 위해 기억한다(렌더링과 무관해 ref).
  const calendarFocus = useRef({ date: focusDateOf(data.filters.startDate, data.filters.endDate), viewType: 'dayGridMonth' });
  // 조회 조건으로 기간이 바뀌면 달력도 그 기간에서 열리도록 기억 날짜를 맞춘다.
  const runSearch = (next: Parameters<typeof data.search>[0]) => {
    calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) };
    return data.search(next);
  };
  // 실제로 조회된 기간만 검색 영역에 반영한다(조회가 실패하면 표시 중인 데이터의 기간이 그대로 남는다).
  useEffect(() => {
    setDetailValues((values) => ({ ...values, period: { from: data.filters.startDate, to: data.filters.endDate } }));
  }, [data.filters.startDate, data.filters.endDate]);
  const appliedValues = useMemo(() => filtersToSearchValues(data.filters), [data.filters]);

  // 달력 이동이 조회된 기간을 벗어나면 보이는 기간으로 다시 조회하고, 검색 조건의 기간도 맞춘다.
  const moveRange = (startDate: string, endDate: string) => {
    const next = { ...data.filters, startDate, endDate, keyword: keyword.trim() };
    void data.search(next);
  };

  const closeDetail = () => data.select(null);

  // 우측 상단 조회 버튼: 메뉴별 조회 권한이 있을 때만 보이며, 마지막 적용 조건으로 다시 조회한다.
  const actions: PermissionActionGroupDefinition[] = [{
    key: 'read',
    actions: [{ label: '다시 조회', icon: SearchIcon, visible: Boolean(selectedMenuPermissions?.read), disabled: data.loading, onClick: () => void data.reload() }],
  }];

  const body = <Box data-testid="sales-calendar-body" data-view={data.view} sx={{ flex: '0 0 auto', minHeight: 320, minWidth: 0 }}>
    {data.view === 'calendar'
      ? <SalesCalendarCalendarView events={data.events} rangeStart={data.filters.startDate} rangeEnd={data.filters.endDate}
        initialDate={calendarFocus.current.date} initialViewType={calendarFocus.current.viewType}
        onViewChange={(viewType, date) => { calendarFocus.current = { date, viewType }; }}
        onSelect={data.select} onRangeChange={moveRange} />
      : data.view === 'timeline'
        ? <SalesCalendarTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />
        : <SalesCalendarItemTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />}
  </Box>;

  return <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
    <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]} description={content.description} actionGroups={actions} />
    <PageLoadBoundary {...data.initialLoad} label="영업 종합캘린더" onRetry={() => void data.reload()}>
      <PageSearchArea detailFields={SALES_CALENDAR_SEARCH_FIELDS} detailValues={detailValues} appliedDetailValues={appliedValues}
        onDetailValuesChange={setDetailValues} detailLoading={data.loading}
        onDetailSearch={(values) => { setDetailValues(values); void runSearch({ ...searchValuesToFilters(values), keyword: keyword.trim() }); }}
        onDetailReset={() => { setKeyword(''); const next = data.reset(); calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) }; setDetailValues(filtersToSearchValues(next)); }}
        onDefaultSearch={() => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() })}
        searchField={<TextField size="small" margin="none" placeholder="출하처/품목/수주번호/계획번호 검색"
          value={keyword} onChange={(event) => setKeyword(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': '영업 종합캘린더 빠른 검색' } }}
          sx={(theme) => ({ width: '100%', height: 40, '& .MuiOutlinedInput-root': {
            height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper,
          } })} />} />
      <Box data-testid="sales-calendar-content" sx={{ px: 2, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0, flex: 1, overflow: 'auto', '& > *': { flexShrink: 0 } }}>
        <PageMessageSlot>
          {data.error ? <PageMessageArea message={data.error} onClose={() => data.setError('')} horizontalPadding="none" salesSpacing="contained" /> : null}
        </PageMessageSlot>
        <SalesCalendarSummaryCards summary={data.summary} />
        {/* 페이지 배경과 구분되도록 탭과 본문을 하나의 흰색 카드로 묶는다(위 요약 카드와 같은 톤). */}
        <Box data-testid="sales-calendar-main-card" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 2, pt: 0.5, pb: 2, minWidth: 0 }}>
        <Stack direction="row" sx={{ mb: 2, alignItems: 'center', justifyContent: 'space-between' }}>
          <Tabs value={data.view} onChange={(_, next: SalesCalendarView) => data.setView(next)} aria-label="보기 방식">
            <Tab value="calendar" label="달력" />
            <Tab value="timeline" label="업체별 타임라인" />
            <Tab value="items" label="품목별 타임라인" />
          </Tabs>
        </Stack>
        {body}
        </Box>
      </Box>
    </PageLoadBoundary>
    {data.selected ? <SalesCalendarDetailOverlay key={`${data.selected.kind}:${data.selected.eventId}`} selected={data.selected} tree={selectedModule.tree} onClose={closeDetail} /> : null}
  </Box>;
}

/**
 * 우측 상세 오버레이. 수주상세처럼 본문·재고·댓글 조회가 모두 끝날 때까지 스피너 1개만 보이고(자식은 마운트 유지),
 * 끝나면 한 번에 보여 준다. 선택이 바뀌면 key로 다시 만들어져 로딩 상태가 초기화된다.
 * 댓글·이력은 원본 문서(출하계획/수주) 기준이며 원본 메뉴 읽기 권한이 없으면 숨긴다.
 */
function SalesCalendarDetailOverlay({ selected, tree, onClose }: { selected: SalesCalendarEvent; tree: MenuTreeNode[]; onClose: () => void }) {
  const commentTarget = resolveCommentTarget(selected, tree);
  const key = `${selected.kind}-${selected.eventId}`;
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [author, setAuthor] = useState<SalesCalendarAuthor | null>(null);
  const [stockId, setStockId] = useState<number | null>(null);
  const [commentsId, setCommentsId] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const loading = detailKey !== key
    || (selected.materialId ? stockId !== selected.materialId : false)
    || (commentTarget ? commentsId !== commentTarget.docId : false);
  const subtitle = selected.kind === 'PLAN' ? `계획번호: ${selected.planNo}` : `수주번호: ${selected.orderNo}`;

  return <PageAreaOverlay onClose={onClose}>
    <PostDetailPanel bordered title={selected.kind === 'PLAN' ? '출하계획 상세' : '수주 상세'} subtitle={subtitle} onClose={onClose}
      isLoading={loading} keepChildrenMountedWhileLoading loadingLabel="상세를 불러오는 중입니다.">
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <SalesCalendarDetailHeader selected={selected} author={author} actions={commentTarget ? <>
          <IconButton aria-label="상세 더보기" size="small" onClick={(e) => setMenuAnchor(e.currentTarget)}><MoreVertIcon fontSize="small" /></IconButton>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            <MenuItem onClick={() => { setMenuAnchor(null); setHistoryOpen(true); }}>이력보기</MenuItem>
          </Menu>
        </> : null} />
        <SalesCalendarDetailPanel selected={selected} onDetailSettled={(settledKey, settledAuthor) => { setAuthor(settledAuthor); setDetailKey(settledKey); }} onStockSettled={setStockId} />
        {commentTarget?.docType === 'SALES_DELIVERY_PLAN' ? <OwnerCommentsSection ownerType="SALES_DELIVERY_PLAN" ownerId={commentTarget.docId} renderContentPreview={renderGroupwareLinkPreview} onSettled={setCommentsId} /> : null}
        {commentTarget?.docType === 'SALES_ORDER' ? <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={commentTarget.docId} renderContentPreview={renderGroupwareLinkPreview} onSettled={setCommentsId} /> : null}
      </Stack>
    </PostDetailPanel>
    {commentTarget ? <CommonDialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="변경 이력" description={subtitle} size="lg" fullScreenOnMobile>
      {commentTarget.docType === 'SALES_DELIVERY_PLAN' ? <ChangeHistoryPanel docType="SALES_DELIVERY_PLAN" docId={commentTarget.docId} /> : null}
      {commentTarget.docType === 'SALES_ORDER' ? <ChangeHistoryPanel docType="SALES_ORDER" docId={commentTarget.docId} /> : null}
    </CommonDialog> : null}
  </PageAreaOverlay>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Tab, Tabs, TextField } from '@mui/material';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../shared/components/PageSearchArea';
import { PostDetailPanel } from '../../../shared/components/feed/PostDetailPanel';
import { PageAreaOverlay } from '../../../shared/components/view-mode/PageAreaOverlay';
import type { PageSearchFieldValue } from '../../../shared/components/page-search/searchFields';
import { SalesCalendarCalendarView } from './components/SalesCalendarCalendarView';
import { SalesCalendarItemTimelineView } from './components/SalesCalendarItemTimelineView';
import { SalesCalendarTimelineView } from './components/SalesCalendarTimelineView';
import { SalesCalendarDetailPanel } from './components/SalesCalendarDetailPanel';
import { SalesCalendarSummaryCards } from './components/SalesCalendarSummaryCards';
import { filtersToSearchValues, SALES_CALENDAR_SEARCH_FIELDS, searchValuesToFilters } from './data/salesCalendarSearch';
import { useSalesCalendarData } from './hooks/useSalesCalendarData';
import { focusDateOf } from './services/salesCalendar.service';
import type { SalesCalendarPageProps, SalesCalendarView } from './types/salesCalendar.types';

/**
 * 영업 종합캘린더(조회 전용). 기준 화면: 출하계획현황(SalesDeliveryPlanStatusPage)의 헤더·검색·메시지 배치.
 * 달력과 타임라인은 같은 검색 조건·같은 서버 응답을 공유한다.
 */
export function SalesCalendarPage({ currentMenuName, content, breadcrumbItems }: SalesCalendarPageProps) {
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
    <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]} description={content.description} />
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
        <Tabs sx={{ mb: 2 }} value={data.view} onChange={(_, next: SalesCalendarView) => data.setView(next)} aria-label="보기 방식">
          <Tab value="calendar" label="달력" />
          <Tab value="timeline" label="업체별 타임라인" />
          <Tab value="items" label="품목별 타임라인" />
        </Tabs>
        {body}
        </Box>
      </Box>
    </PageLoadBoundary>
    {data.selected ? <PageAreaOverlay onClose={closeDetail}>
      <PostDetailPanel bordered title={data.selected.kind === 'PLAN' ? '출하계획 상세' : '수주 상세'}
        subtitle={data.selected.kind === 'PLAN' ? `계획번호: ${data.selected.planNo}` : `수주번호: ${data.selected.orderNo}`} onClose={closeDetail}>
        <SalesCalendarDetailPanel selected={data.selected} />
      </PostDetailPanel>
    </PageAreaOverlay> : null}
  </Box>;
}

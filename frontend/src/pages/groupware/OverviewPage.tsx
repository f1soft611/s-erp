import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Alert, Box, Button, Container, Stack, TextField, Typography, alpha,
} from '@mui/material';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import { PageHeader } from '../../shared/components/PageHeader';
import type { ModuleItem, PageContent } from '../dashboard/types/dashboard';
import { useOverviewData } from '../dashboard/overview/hooks/useOverviewData';
import { useWidgetLayout } from '../dashboard/overview/hooks/useWidgetLayout';
import { OverviewEmpty, OverviewError, OverviewSkeleton } from '../dashboard/overview/components/OverviewWidgets';
import { GroupwareWidget } from '../dashboard/overview/components/GroupwareWidgets';
import { SalesDueWidget, SalesSummaryWidget, SalesTrendWidget } from '../dashboard/overview/components/SalesWidgets';
import { WidgetBoard } from '../dashboard/overview/components/WidgetBoard';
import { WidgetSettingsDialog } from '../dashboard/overview/components/WidgetSettingsDialog';
import { ScheduleWidget } from '../dashboard/overview/schedule/components/ScheduleWidget';
import { CalendarTodoDialog } from '../dashboard/overview/todo/components/CalendarTodoDialog';
import { TodoWidget } from '../dashboard/overview/todo/components/TodoWidget';
import { useScheduleView } from '../dashboard/overview/schedule/hooks/useScheduleView';
import { SALES_WIDGET_KEYS, WIDGETS, type WidgetKey } from '../dashboard/overview/data/widgetCatalog';
import { resolveLayout, toSaved } from '../dashboard/overview/data/widgetLayout';
import { isDashboardMonth } from '../dashboard/overview/services/overview.service';
import { DocumentStatusDetail } from './documents/status/components/DocumentStatusDetail';
import type { DocumentApprovalDetail } from './documents/write/types/documentWrite.types';

type OverviewPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
};

const controlSx = {
  bgcolor: 'background.paper', borderColor: 'divider', borderRadius: 1,
  height: 34, px: 1.5, py: 0.75, '& .MuiButton-startIcon': { ml: 0 },
};

export function OverviewPage({ selectedModule, currentMenuName }: OverviewPageProps) {
  const widgets = useWidgetLayout();
  // 영업 위젯을 모두 끈 사용자는 수주 집계를 조회하지 않는다.
  const salesWanted = !widgets.loading && SALES_WIDGET_KEYS.some(
    (key) => !widgets.saved.some((row) => row.key === key && !row.enabled));
  const data = useOverviewData(salesWanted);
  const overview = data.overview;
  const loading = data.overviewLoading || widgets.loading;
  const available = overview
    ? WIDGETS.filter((widget) => widget.permission === null || overview[widget.permission]).map((widget) => widget.key) : [];
  const layout = resolveLayout(widgets.saved, available);
  const salesVisible = layout.some((item) => SALES_WIDGET_KEYS.includes(item.key));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [editingDocument, setEditingDocument] = useState<DocumentApprovalDetail | null>(null);
  const [detailVersion, setDetailVersion] = useState(0);

  const [scheduleVersion, setScheduleVersion] = useState(0);
  const scheduleView = useScheduleView();
  const location = useLocation();
  // 공유 일정 알림에서 들어오면 그 일정의 날짜를 보여 준다.
  useEffect(() => {
    const date: unknown = location.state?.scheduleTarget?.date;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    scheduleView.setSelected(date);
    scheduleView.setMonth(date.slice(0, 7));
    scheduleView.setHidden((current) => current.filter((code) => code !== 'SHARED'));
  }, [location.key]);
  // 할 일 알림에서 들어오면 그 항목을 연다. 위젯을 꺼 두었어도 열린다.
  const [alertTodoId, setAlertTodoId] = useState<number | null>(null);
  useEffect(() => {
    const todoId: unknown = location.state?.todoTarget?.todoId;
    setAlertTodoId(typeof todoId === 'number' && Number.isSafeInteger(todoId) && todoId > 0 ? todoId : null);
  }, [location.key]);
  const scheduleEnabled = !widgets.saved.some((row) => row.key === 'gw.schedule' && !row.enabled);
  const scheduleWidget = <ScheduleWidget refreshToken={scheduleVersion} view={scheduleView} />;
  const todoEnabled = !widgets.saved.some((row) => row.key === 'gw.task' && !row.enabled);
  const todoWidget = <TodoWidget refreshToken={scheduleVersion} />;

  const refresh = () => {
    setScheduleVersion((v) => v + 1);
    if (widgets.error) widgets.reload();
    data.refresh();
  };
  const afterDocumentAction = (options?: { quiet?: boolean }) => {
    if (options?.quiet) {
      data.refreshQuietly();
      return;
    }
    setDetailVersion((v) => v + 1);
    data.refresh();
  };

  const renderWidget = (key: WidgetKey) => {
    const sales = { data: data.sales, loading: data.salesLoading };
    if (key === 'sales.summary') return <SalesSummaryWidget {...sales} />;
    if (key === 'sales.trend') return <SalesTrendWidget {...sales} />;
    if (key === 'sales.due') return <SalesDueWidget {...sales} />;
    if (key === 'gw.schedule') return scheduleWidget;
    if (key === 'gw.task') return todoWidget;
    return <GroupwareWidget widgetKey={key} overview={overview!} onOpenDocument={setDocumentId} onRetry={data.refresh} />;
  };

  // 상단 메시지는 한 번에 하나만 보인다.
  const message = widgets.error
    ? <Alert severity="warning">위젯 설정을 불러오지 못해 기본 배치로 표시합니다. 새로고침으로 다시 시도해 주세요.</Alert>
    : overview?.canReadApprovals && overview.approvalStatus === 'error'
      ? <OverviewError label="결재 업무" onRetry={data.refresh} />
      : salesVisible && data.salesError ? <OverviewError label="수주 현황" onRetry={data.retrySales} /> : null;

  return (
    <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <PageHeader breadcrumbItems={[selectedModule.name, currentMenuName]}
        description="내 업무와 주요 경영 지표를 한눈에 확인합니다." />
      <Container maxWidth={false} data-testid="overview-scroll" sx={{
        flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden',
        px: 2, py: 2,
      }}>
        <Stack spacing={2}>
          <Box sx={(theme) => ({
            p: { xs: 2.5, sm: 3.5 }, borderRadius: 1, overflow: 'hidden',
            border: '1px solid', borderColor: alpha(theme.palette.primary.main, 0.17),
            background: `radial-gradient(ellipse at 100% 0%, ${alpha(theme.palette.success.main, 0.1)}, transparent 65%),
              linear-gradient(120deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.13 : 0.07)}, ${theme.palette.background.paper})`,
          })}>
            <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', gap: 2.5, alignItems: { md: 'center' } }}>
              <Box>
                <Typography sx={{ fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.18em', color: 'primary.main', mb: 1.25 }}>
                  WORKSPACE / OVERVIEW
                </Typography>
                <Typography component="h1" sx={{ fontSize: { xs: '1.4rem', sm: '1.85rem' }, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.4, wordBreak: 'keep-all' }}>
                  오늘의 업무를 한눈에 확인하세요
                </Typography>
                <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: '0.81rem', lineHeight: 1.7 }}>
                  처리할 일부터 주요 수주 현황까지, 필요한 정보에 집중하세요.
                </Typography>
              </Box>
              <Stack sx={{ alignItems: { xs: 'flex-start', md: 'flex-end' }, gap: 1.25, flexShrink: 0 }}>
                <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  {overview && <TextField type="month" label="기준월" size="small" margin="none" value={data.month}
                    onChange={(event) => { if (isDashboardMonth(event.target.value)) data.setMonth(event.target.value); }}
                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: '1900-01', max: '9998-12' } }}
                    sx={{ width: 170, '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1, height: 34 } }} />}
                  <Button variant="outlined" startIcon={<DashboardCustomizeOutlined />} sx={controlSx}
                    disabled={loading || widgets.error || available.length === 0} onClick={() => setSettingsOpen(true)}>
                    위젯 설정
                  </Button>
                  <Button variant="outlined" startIcon={<RefreshRounded />} onClick={refresh}
                    disabled={data.overviewLoading} aria-label="종합현황 새로고침" sx={controlSx}>
                    새로고침
                  </Button>
                </Stack>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.7rem' }} aria-live="polite">
                  {data.overviewLoading ? '최신 업무 현황을 확인하고 있습니다.'
                    : overview ? `업무 조회 ${new Date(overview.fetchedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`
                    : '조회 상태를 확인해 주세요.'}
                </Typography>
              </Stack>
            </Stack>
          </Box>

          {loading ? <OverviewSkeleton /> : data.overviewError ? (
            <>
              <OverviewError label="종합현황" onRetry={data.refresh} />
              {/* 일정과 할 일은 종합현황 권한·조회와 무관하다. */}
              {scheduleEnabled ? <Box sx={{ minHeight: 352 }}>{scheduleWidget}</Box> : null}
              {todoEnabled ? <Box sx={{ height: 352 }}>{todoWidget}</Box> : null}
            </>
          ) : overview && (
            <>
              {message}
              {available.length === 0
                ? <OverviewEmpty>조회 가능한 업무가 없습니다. 메뉴 권한을 확인해 주세요.</OverviewEmpty>
                : layout.length === 0
                  ? <OverviewEmpty>켜진 위젯이 없습니다. 위젯 설정에서 선택해 주세요.</OverviewEmpty>
                  : <WidgetBoard layout={layout} render={renderWidget} />}
              {salesVisible && data.sales && (
                <Typography sx={{ color: 'text.secondary', fontSize: '0.7rem', textAlign: 'right' }}>
                  수주일 기준 · 활성 수주 · 금액 단위 원 · 수주 조회 {new Date(data.sales.fetchedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                </Typography>
              )}
              <Typography sx={{ color: 'text.secondary', fontSize: '0.7rem', textAlign: 'center' }}>
                기준월은 월 단위 집계에 적용하며, 결재·공지·납기는 현재 상태를 보여 줍니다. 조회 권한이 있는 현황만 표시합니다.
              </Typography>
            </>
          )}
        </Stack>
      </Container>
      {settingsOpen && <WidgetSettingsDialog available={available} initial={layout}
        onSave={(next) => widgets.save(toSaved(next, widgets.saved, available))}
        onClose={() => setSettingsOpen(false)} />}
      {alertTodoId !== null && <CalendarTodoDialog key={alertTodoId} todoId={alertTodoId} onClose={() => setAlertTodoId(null)} />}
      {documentId !== null && <DocumentStatusDetail selectedDocumentId={documentId}
        editingDocument={editingDocument} isComposerOpen={editingDocument !== null} detailRefreshToken={detailVersion}
        onClose={() => { setDocumentId(null); setEditingDocument(null); }}
        onEditDocument={setEditingDocument} onActionComplete={afterDocumentAction}
        onComposerClose={() => { setEditingDocument(null); afterDocumentAction(); }} />}
    </Box>
  );
}

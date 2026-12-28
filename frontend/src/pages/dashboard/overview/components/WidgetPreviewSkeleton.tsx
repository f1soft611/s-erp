import { Box } from '@mui/material';
import type { WidgetKey } from '../data/widgetCatalog';

/** 설정 창 미리보기용 정적 뼈대. 실제 위젯의 내용 모양만 흉내 낸다. */
function Bar({ width = '100%', height = 8, strong = false }: { width?: string | number; height?: number | string; strong?: boolean }) {
  return <Box sx={{ width, height, flexShrink: 0, borderRadius: 0.5, bgcolor: strong ? 'action.disabled' : 'action.selected' }} />;
}

function Metric() {
  return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, flex: 1, minWidth: 0 }}>
    <Bar width="35%" height={16} strong />
    <Bar width="70%" height={6} />
  </Box>;
}

/** MetricCard 모양: 라벨·아이콘, 큰 숫자, 보조 문구. 한 칸 높이(72px)에 맞춰 줄인다. */
function MetricCardShape() {
  return (
    <Box data-testid="preview-metric-card" sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0, px: 0.75, py: 0.25, border: '1px solid', borderColor: 'divider', borderRadius: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
        <Bar width="35%" height={4} />
        <Bar width={8} height={8} />
      </Box>
      <Bar width="65%" height={8} strong />
      <Bar width="80%" height={3} />
    </Box>
  );
}

function ListRows({ withDate }: { withDate: boolean }) {
  return <>
    {['75%', '60%', '85%', '50%'].map((width) => (
      <Box key={width} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, p: 0.75, border: '1px solid', borderColor: 'divider', borderRadius: 0.5 }}>
        {withDate && <Bar width={16} height={16} strong />}
        <Box sx={{ flex: 1, minWidth: 0 }}><Bar width={width} /></Box>
      </Box>
    ))}
  </>;
}

/** 왼쪽 월 달력, 오른쪽 일정 목록. */
function CalendarShape() {
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 0.5, alignContent: 'start', justifyItems: 'center' }}>
        {Array.from({ length: 35 }, (_, index) => <Bar key={index} width={8} height={8} strong={index === 29} />)}
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0 }}><ListRows withDate={false} /></Box>
    </Box>
  );
}

export function WidgetPreviewSkeleton({ widgetKey }: { widgetKey: WidgetKey }) {
  const metric = widgetKey === 'gw.pending' || widgetKey === 'gw.draft' || widgetKey === 'gw.revision';
  return (
    <Box aria-hidden data-testid="preview-skeleton" sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 0.75, pt: 0.75 }}>
      {widgetKey === 'gw.schedule' ? <CalendarShape />
        : metric ? <Metric />
        : widgetKey === 'sales.summary' ? <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 1 }}><MetricCardShape /><MetricCardShape /><MetricCardShape /></Box>
          : widgetKey === 'sales.trend' ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
              {[45, 60, 52, 75, 66, 90].map((height) => (
                <Box key={height} sx={{ flex: 1, height: `${height}%`, display: 'flex' }}><Bar height="100%" strong={height === 90} /></Box>
              ))}
            </Box>
          ) : <ListRows withDate={widgetKey === 'sales.due'} />}
    </Box>
  );
}

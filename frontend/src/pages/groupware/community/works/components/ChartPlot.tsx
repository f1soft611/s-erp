import { Box, Stack, Tooltip, Typography, useTheme } from '@mui/material';
import { SERIES } from '../data/worksCharts';
import type { WorksChartPoint, WorksChartType } from '../types/works.types';

type Props = { type: WorksChartType; points: WorksChartPoint[] };

const text = (point: WorksChartPoint) => `${point.label} ${point.value.toLocaleString()}`;

/** 막대·도넛을 CSS/SVG 로 그린다. 값은 마크에 마우스를 올리면 보인다. */
export function ChartPlot({ type, points }: Props) {
  const theme = useTheme();
  const palette = SERIES[theme.palette.mode];
  const max = Math.max(...points.map((point) => Math.abs(point.value)), 1);

  if (type === 'DONUT') {
    const slices = points.filter((point) => point.value > 0);
    const total = slices.reduce((sum, point) => sum + point.value, 0) || 1;
    const color = (point: WorksChartPoint, index: number) =>
      point.key === '__etc' ? theme.palette.grey[500] : palette[index % palette.length];
    let offset = 25;
    return (
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
        <svg width={104} height={104} viewBox="0 0 42 42" style={{ flexShrink: 0 }}>
          {slices.map((point, index) => {
            const share = (point.value / total) * 100;
            const start = offset;
            offset -= share;
            return (
              <Tooltip key={point.key ?? ''} title={text(point)}>
                <circle
                  role="img"
                  aria-label={text(point)}
                  cx={21}
                  cy={21}
                  r={15.915}
                  fill="none"
                  stroke={color(point, index)}
                  strokeWidth={7}
                  strokeDasharray={`${Math.max(share - (slices.length > 1 ? 0.8 : 0), 0.2)} ${100 - Math.max(share - (slices.length > 1 ? 0.8 : 0), 0.2)}`}
                  strokeDashoffset={start}
                />
              </Tooltip>
            );
          })}
        </svg>
        <Stack spacing={0.25} sx={{ minWidth: 0, flex: 1 }}>
          {slices.map((point, index) => (
            <Stack key={point.key ?? ''} direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: color(point, index), flexShrink: 0 }} />
              <Typography variant="caption" noWrap sx={{ flex: 1 }}>{point.label}</Typography>
              <Typography variant="caption" color="text.secondary">{point.value.toLocaleString()}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
    );
  }

  if (type === 'COLUMN') {
    return (
      <Stack direction="row" sx={{ gap: '2px', alignItems: 'stretch', height: 120 }}>
        {points.map((point) => (
          <Stack key={point.key ?? ''} sx={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end' }}>
            <Tooltip title={text(point)}>
              <Box role="img" aria-label={text(point)} sx={{ flex: 1, width: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                <Box sx={{ width: '70%', maxWidth: 24, height: `${(Math.abs(point.value) / max) * 100}%`, minHeight: 2, bgcolor: palette[0], borderRadius: '4px 4px 0 0' }} />
              </Box>
            </Tooltip>
            {/* 'YYYY-MM' 은 월만 적는다. */}
            <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: '100%' }}>
              {/^\d{4}-\d{2}$/.test(point.label) ? `${Number(point.label.slice(5))}월` : point.label}
            </Typography>
          </Stack>
        ))}
      </Stack>
    );
  }

  return (
    <Stack spacing={0.5}>
      {points.map((point) => (
        <Tooltip key={point.key ?? ''} title={text(point)}>
          <Box role="img" aria-label={text(point)} sx={{ display: 'grid', gridTemplateColumns: '72px 1fr auto', gap: 0.75, alignItems: 'center' }}>
            <Typography variant="caption" noWrap>{point.label}</Typography>
            <Box sx={{ height: 10, width: `${(Math.abs(point.value) / max) * 100}%`, minWidth: 2, bgcolor: palette[0], borderRadius: '0 4px 4px 0' }} />
            <Typography variant="caption" color="text.secondary">{point.value.toLocaleString()}</Typography>
          </Box>
        </Tooltip>
      ))}
    </Stack>
  );
}

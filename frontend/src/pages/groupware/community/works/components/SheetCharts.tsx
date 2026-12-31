import { useCallback, useEffect, useRef, useState } from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import CloseIcon from '@mui/icons-material/Close';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import { Alert, Box, Button, Card, IconButton, Stack, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material';
import { chartTitle, groupColumns, MAX_CHARTS, toSlices } from '../data/worksCharts';
import { fetchCharts, resetCharts, saveCharts } from '../services/works.service';
import type { WorksChart, WorksChartSpec, WorksColumn, WorksRowQuery } from '../types/works.types';
import { ChartDialog } from './ChartDialog';
import { ChartPlot } from './ChartPlot';

type Props = {
  appId: number;
  /** 열어 둔 업무 표 이름. */
  title: string;
  columns: WorksColumn[];
  query: WorksRowQuery;
  /** 표를 다시 조회할 때마다 바뀐다. 차트도 같은 조건으로 다시 읽는다. */
  version: number;
};

const FOLDED_KEY = 'works-charts-folded';
// 고른 적이 없으면 좁은 화면에서는 접고 시작한다. 차트가 세로로 쌓여 표를 밀어내기 때문이다.
const readFolded = () => {
  try {
    const stored = localStorage.getItem(FOLDED_KEY);
    if (stored !== null) return stored === 'Y';
  } catch {
    // 저장소를 쓸 수 없으면 폭 기준 기본값을 쓴다.
  }
  return window.matchMedia?.('(max-width:899.95px)').matches ?? false;
};
const toSpec = ({ groupColumnId, measure, sumColumnId, type }: WorksChart): WorksChartSpec => ({
  groupColumnId,
  measure,
  sumColumnId: sumColumnId ?? null,
  type,
});
const messageOf = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function SheetCharts({ appId, title: sheetTitle, columns, query, version }: Props) {
  const [result, setResult] = useState<{ saved: boolean; items: WorksChart[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [folded, setFolded] = useState(readFolded);
  const [tables, setTables] = useState<number[]>([]);
  // -1 은 새 차트, null 은 닫힘.
  const [editing, setEditing] = useState<number | null>(null);
  const latest = useRef(0);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(async () => {
    const call = (latest.current += 1);
    try {
      const next = await fetchCharts(appId, queryRef.current);
      if (call !== latest.current) return;
      setResult(next);
      setError(null);
    } catch (reason) {
      if (call === latest.current) setError(messageOf(reason, '차트를 조회하지 못했습니다.'));
    }
  }, [appId]);

  useEffect(() => {
    if (!folded) void load();
  }, [folded, version, load]);

  const fold = () => {
    setFolded(!folded);
    try {
      localStorage.setItem(FOLDED_KEY, folded ? 'N' : 'Y');
    } catch {
      // 저장소를 쓸 수 없어도 접기는 동작한다.
    }
  };

  const change = async (action: () => Promise<void>) => {
    try {
      await action();
      setTables([]);
      await load();
    } catch (reason) {
      setError(messageOf(reason, '차트를 저장하지 못했습니다.'));
    }
  };

  const items = result?.items ?? [];
  const specs = items.map(toSpec);
  const save = (next: WorksChartSpec[]) => change(() => saveCharts(appId, next));

  return (
    <Box sx={{ px: 2, pt: 2, flexShrink: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
        <Typography variant="subtitle1" component="h2" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 700 }}>
          {sheetTitle}
        </Typography>
        {!folded && result ? (
          <>
            {result.saved ? <Button size="small" onClick={() => void change(() => resetCharts(appId))}>기본 차트로</Button> : null}
            <Button
              size="small"
              startIcon={<AddOutlined />}
              disabled={items.length >= MAX_CHARTS || groupColumns(columns).length === 0}
              onClick={() => setEditing(-1)}
            >
              차트 추가
            </Button>
          </>
        ) : null}
        <Button size="small" color="inherit" startIcon={folded ? <ExpandMore /> : <ExpandLess />} onClick={fold}>
          {folded ? '차트 펼치기' : '차트 접기'}
        </Button>
      </Stack>
      {!folded && error ? <Alert severity="error">{error}</Alert> : null}
      {!folded && items.length > 0 ? (
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            '@media (max-width:1099.95px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
            '@media (max-width:759.95px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
          }}
        >
          {items.map((chart, index) => {
            const title = chartTitle(chart, columns);
            const monthly = columns.find((column) => column.columnId === chart.groupColumnId)?.type === 'DATE';
            const data = chart.data ?? [];
            const asTable = tables.includes(index);
            return (
              <Card key={`${index}-${title}`} variant="outlined" role="group" aria-label={title} sx={{ p: 1, minWidth: 0 }}>
                <Stack direction="row" sx={{ alignItems: 'center', mb: 0.5 }}>
                  <Typography variant="subtitle2" noWrap sx={{ flex: 1 }}>{title}</Typography>
                  <IconButton
                    size="small"
                    aria-label={`${title} 표로 보기`}
                    aria-pressed={asTable}
                    onClick={() => setTables(asTable ? tables.filter((item) => item !== index) : [...tables, index])}
                  >
                    <TableChartOutlined fontSize="inherit" />
                  </IconButton>
                  <IconButton size="small" aria-label={`${title} 바꾸기`} onClick={() => setEditing(index)}>
                    <EditOutlined fontSize="inherit" />
                  </IconButton>
                  <IconButton size="small" aria-label={`${title} 빼기`} onClick={() => void save(specs.filter((_, at) => at !== index))}>
                    <CloseIcon fontSize="inherit" />
                  </IconButton>
                </Stack>
                <Box sx={{ height: 128, overflow: 'auto' }}>
                  {data.length === 0 ? (
                    <Typography variant="caption" color="text.secondary">표시할 데이터가 없습니다.</Typography>
                  ) : asTable ? (
                    <Table size="small" aria-label={title}>
                      <TableBody>
                        {data.map((point) => (
                          <TableRow key={point.key ?? ''}>
                            <TableCell sx={{ py: 0.25 }}>{point.label}</TableCell>
                            <TableCell align="right" sx={{ py: 0.25 }}>{point.value.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <ChartPlot type={chart.type} points={toSlices(data, chart.type, monthly)} />
                  )}
                </Box>
              </Card>
            );
          })}
        </Box>
      ) : null}
      <ChartDialog
        open={editing !== null}
        title={editing === -1 ? '차트 추가' : '차트 바꾸기'}
        columns={columns}
        initial={editing !== null && editing >= 0 ? (specs[editing] ?? null) : null}
        onClose={() => setEditing(null)}
        onSave={(spec) => {
          const next = editing === -1 ? [...specs, spec] : specs.map((item, at) => (at === editing ? spec : item));
          setEditing(null);
          void save(next);
        }}
      />
    </Box>
  );
}

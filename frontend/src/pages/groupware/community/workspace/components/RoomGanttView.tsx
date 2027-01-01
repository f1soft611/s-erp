import { useCallback, useEffect, useRef, useState } from 'react';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Alert, Avatar, Box, Button, ButtonBase, Chip, IconButton, Stack, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import dayjs from 'dayjs';
import { AppLoadingSpinner } from '../../../../../shared/components/AppLoadingSpinner';
import { defaultGanttStart, GANTT_DAYS, GANTT_STEP, ganttBar, ganttDays, shiftDate } from '../data/roomGantt';
import { fetchGantt } from '../services/workspace.service';
import type { WorkspaceGantt, WorkspaceRoom } from '../types/workspace.types';

type Props = {
  room: WorkspaceRoom;
  /** 글이 바뀌면 올라간다. */
  revision: number;
  onOpenPost: (postId: string) => void;
  onTotalChange: (total: number) => void;
};

const DAY = 34;
const ROW = 44;
const HEAD = 56;
const EMPTY: WorkspaceGantt = { items: [], undated: 0, truncated: false };

/** 방의 글을 시작일~종료일 막대로 보여 준다. 막대나 제목을 누르면 상세가 열린다. */
export function RoomGanttView({ room, revision, onOpenPost, onTotalChange }: Props) {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const [start, setStart] = useState(() => defaultGanttStart());
  const [data, setData] = useState<WorkspaceGantt>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useRef(0);
  const totalRef = useRef(onTotalChange);
  totalRef.current = onTotalChange;

  const load = useCallback(async () => {
    const call = (latest.current += 1);
    setLoading(true);
    try {
      const result = await fetchGantt(room.id, start, shiftDate(start, GANTT_DAYS - 1));
      if (call !== latest.current) return;
      setData(result);
      setError(null);
      totalRef.current(result.items.length);
    } catch (reason) {
      if (call !== latest.current) return;
      setError(reason instanceof Error && reason.message ? reason.message : '일정을 조회하지 못했습니다.');
    } finally {
      if (call === latest.current) setLoading(false);
    }
  }, [room.id, start]);

  useEffect(() => {
    void load();
  }, [load, revision, room.updatedAt]);

  const showAssignee = Boolean(room.assigneeFieldKey);
  const showProgress = Boolean(room.progressFieldKey) && wide;
  // 좁은 화면에서는 담당자를 사진만 남기고 제목에 자리를 준다.
  const widths = { assignee: showAssignee ? (wide ? 136 : 40) : 0, title: wide ? 200 : 132, progress: showProgress ? 56 : 0 };
  const leftWidth = widths.assignee + widths.title + widths.progress;
  const days = ganttDays(start);
  const today = dayjs().format('YYYY-MM-DD');
  const todayIndex = days.findIndex((day) => day.date === today);
  const width = days.length * DAY;

  // 기간을 옮기면 오늘 앞 일주일부터(오늘이 없으면 처음부터) 보이게 맞춘다.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = todayIndex > 7 ? (todayIndex - 7) * DAY : 0;
  }, [start, todayIndex]);

  const columnOf = (id: string | null) => room.columns.find((column) => column.id === id);
  const months = days.reduce<Array<{ month: string; span: number }>>((list, day) => {
    const last = list[list.length - 1];
    if (last && last.month === day.month) last.span += 1;
    else list.push({ month: day.month, span: 1 });
    return list;
  }, []);

  const line = `1px solid ${theme.palette.divider}`;
  const shade = (weekend: 'sat' | 'sun' | null, date: string) =>
    date === today
      ? alpha(theme.palette.primary.main, 0.08)
      : weekend
        ? alpha(theme.palette.text.primary, 0.035)
        : 'transparent';
  const sticky = { position: 'sticky' as const, left: 0, zIndex: 2, display: 'flex', flexShrink: 0, width: leftWidth, bgcolor: 'background.paper', borderRight: line };
  const cell = (size: number, extra: object = {}) => ({ width: size, flexShrink: 0, minWidth: 0, display: 'flex', alignItems: 'center', px: size <= 40 ? 0.5 : 1, ...extra });

  return (
    <Box data-testid="workspace-gantt" sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <IconButton size="small" aria-label="이전 기간" onClick={() => setStart((value) => shiftDate(value, -GANTT_STEP))}>
            <ChevronLeft fontSize="small" />
          </IconButton>
          <Button size="small" variant="outlined" onClick={() => setStart(defaultGanttStart())}>오늘</Button>
          <IconButton size="small" aria-label="다음 기간" onClick={() => setStart((value) => shiftDate(value, GANTT_STEP))}>
            <ChevronRight fontSize="small" />
          </IconButton>
        </Stack>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {dayjs(days[0].date).format('M월 D일')} – {dayjs(days[days.length - 1].date).format('M월 D일')}
        </Typography>
        <Tooltip title="막대나 제목을 누르면 상세가 열립니다. 연한 부분은 전체 기간, 진한 부분은 진행률입니다.">
          <IconButton size="small" aria-label="간트 안내">
            <InfoOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        {loading ? <AppLoadingSpinner size={16} aria-label="불러오는 중" /> : null}
        <Box sx={{ flex: 1 }} />
        {data.undated > 0 ? <Chip size="small" variant="outlined" label={`날짜 없음 ${data.undated}건`} /> : null}
        <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {room.columns.map((column) => (
            <Stack key={column.id} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: column.color ?? 'primary.main' }} />
              <Typography variant="caption" color="text.secondary">{column.name}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      {error ? <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert> : null}
      {data.truncated ? <Alert severity="info" sx={{ mb: 1 }}>500건까지만 보여 줍니다. 기간을 옮겨 나눠 보세요.</Alert> : null}

      <Box ref={scroller} sx={{ flex: 1, minHeight: 320, overflow: 'auto', border: line, borderRadius: 1.5, bgcolor: 'background.paper' }}>
        <Box sx={{ width: leftWidth + width, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', position: 'sticky', top: 0, zIndex: 3, height: HEAD, bgcolor: 'background.paper', borderBottom: line }}>
            <Box sx={{ ...sticky, zIndex: 4 }}>
              {showAssignee ? (
                <Box sx={cell(widths.assignee)}>
                  {wide ? <Typography variant="caption" sx={{ fontWeight: 700 }}>담당자</Typography> : null}
                </Box>
              ) : null}
              <Box sx={cell(widths.title)}><Typography variant="caption" sx={{ fontWeight: 700 }}>제목</Typography></Box>
              {showProgress ? (
                <Box sx={cell(widths.progress, { justifyContent: 'flex-end' })}>
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>진행률</Typography>
                </Box>
              ) : null}
            </Box>
            <Box sx={{ width }}>
              <Box sx={{ display: 'flex', height: 20 }}>
                {months.map((month) => (
                  <Typography key={month.month} variant="caption" noWrap sx={{ width: month.span * DAY, px: 0.75, fontWeight: 700, borderRight: line }}>
                    {month.span > 2 ? month.month : ''}
                  </Typography>
                ))}
              </Box>
              <Box sx={{ display: 'flex' }}>
                {days.map((day) => (
                  <Box
                    key={day.date}
                    aria-current={day.date === today ? 'date' : undefined}
                    sx={{ width: DAY, textAlign: 'center', lineHeight: 1.2, bgcolor: shade(day.weekend, day.date), color: day.date === today ? 'primary.main' : day.weekend === 'sun' ? 'error.main' : day.weekend === 'sat' ? 'info.main' : 'text.secondary', height: HEAD - 20 }}
                  >
                    <Typography component="div" sx={{ fontSize: 12, fontWeight: day.date === today ? 800 : 600, lineHeight: 1.5 }}>{day.day}</Typography>
                    <Typography component="div" sx={{ fontSize: 10.5, lineHeight: 1.2 }}>{day.weekday}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          {data.items.map((item) => {
            const column = columnOf(item.columnId);
            const color = column?.color ?? theme.palette.primary.main;
            const bar = ganttBar(item, start);
            const who = [item.assigneeName, item.assigneePosition].filter(Boolean).join(' ');
            const summary = bar
              ? `${item.title}, ${bar.from} ~ ${bar.to}${bar.progress === null ? '' : `, 진행률 ${bar.progress}%`}`
              : item.title;
            return (
              <Box key={item.postId} sx={{ display: 'flex', height: ROW, flexShrink: 0, borderBottom: line, '&:hover > div:first-of-type': { bgcolor: 'action.hover' } }}>
                <Box sx={sticky}>
                  {showAssignee ? (
                    <Box sx={cell(widths.assignee)}>
                      {item.assigneeName ? (
                        <Tooltip title={wide ? '' : who}>
                          <Avatar src={item.assigneeImage ?? undefined} alt="" sx={{ width: 26, height: 26, fontSize: 12, mr: wide ? 1 : 0 }}>
                            {item.assigneeName.slice(0, 1)}
                          </Avatar>
                        </Tooltip>
                      ) : (
                        <Box aria-hidden sx={{ width: 26, height: 26, flexShrink: 0, borderRadius: '50%', mr: wide ? 1 : 0, border: `1px dashed ${theme.palette.divider}` }} />
                      )}
                      {wide ? (
                        <Typography variant="body2" noWrap color={who ? 'text.primary' : 'text.disabled'} title={who}>{who || '미지정'}</Typography>
                      ) : null}
                    </Box>
                  ) : null}
                  <Box sx={cell(widths.title)}>
                    <ButtonBase onClick={() => onOpenPost(item.postId)} sx={{ minWidth: 0, width: '100%', justifyContent: 'flex-start', textAlign: 'left', borderRadius: 0.5, '&:hover, &.Mui-focusVisible': { textDecoration: 'underline' } }}>
                      <Typography variant="body2" noWrap title={item.title}>{item.title}</Typography>
                    </ButtonBase>
                  </Box>
                  {showProgress ? (
                    <Box sx={cell(widths.progress, { justifyContent: 'flex-end' })}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {bar?.progress == null ? '-' : `${bar.progress}%`}
                      </Typography>
                    </Box>
                  ) : null}
                </Box>
                <Box sx={{ width, position: 'relative', display: 'flex' }}>
                  {days.map((day) => (
                    <Box key={day.date} sx={{ width: DAY, borderRight: `1px solid ${alpha(theme.palette.text.primary, 0.06)}`, bgcolor: shade(day.weekend, day.date) }} />
                  ))}
                  {bar ? (
                    <Tooltip title={summary}>
                      <ButtonBase
                        aria-label={summary}
                        data-testid={`gantt-bar-${item.postId}`}
                        data-left={bar.left}
                        data-span={bar.span}
                        onClick={() => onOpenPost(item.postId)}
                        sx={{
                          position: 'absolute', top: (ROW - 20) / 2, height: 20, left: bar.left * DAY + 3, width: bar.span * DAY - 6,
                          overflow: 'hidden', bgcolor: alpha(color, 0.28), justifyContent: 'flex-start',
                          borderRadius: `${bar.cutLeft ? 0 : 10}px ${bar.cutRight ? 0 : 10}px ${bar.cutRight ? 0 : 10}px ${bar.cutLeft ? 0 : 10}px`,
                          '&:hover': { boxShadow: 2 }, '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
                        }}
                      >
                        <Box aria-hidden sx={{ width: `${bar.filled * 100}%`, height: '100%', bgcolor: color }} />
                      </ButtonBase>
                    </Tooltip>
                  ) : null}
                </Box>
              </Box>
            );
          })}
          {!loading && !error && data.items.length === 0 ? (
            <Box sx={{ position: 'sticky', left: 0, width: '100%', maxWidth: '100vw', py: 6, px: 2 }}>
              <Typography variant="body2" color="text.secondary">
                이 기간에 일정이 없습니다. 이전·다음으로 옮기거나, 글의 시작일·종료일을 입력해 주세요.
              </Typography>
            </Box>
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}

import { useRef, useState, type KeyboardEvent } from 'react';
import dayjs from 'dayjs';
import { Box, Chip, InputAdornment, TextField, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import TagRounded from '@mui/icons-material/TagRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import RepeatRounded from '@mui/icons-material/RepeatRounded';
import CancelRounded from '@mui/icons-material/CancelRounded';
import { parseQuickAdd, type QuickToken } from '../data/quickAdd';
import { dateTitle } from '../data/todoViews';
import { NO_PICKS, QuickAddTools, type Picks } from './QuickAddTools';
import { REPEAT_LABEL, type TodoInput, type TodoLabel, type TodoList } from '../types/todo';

const CHIP_COLOR = { date: 'success', list: 'primary', label: 'secondary', priority: 'warning', schedule: 'success', repeat: 'primary', remind: 'warning' } as const;
const CHIP_ICON = { date: <CalendarTodayOutlined />, list: <TagRounded />, label: <LocalOfferOutlined />, priority: <FlagRounded />, schedule: <EventAvailableRounded />, repeat: <RepeatRounded />, remind: <NotificationsNoneRounded /> } as const;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function QuickAddInput({ today, defaults, lists, labels, onAdd }: {
  today: string;
  defaults?: Partial<TodoInput>;
  lists: TodoList[];
  labels: TodoLabel[];
  onAdd: (input: TodoInput) => Promise<void>;
}) {
  const [text, setText] = useState('');
  /** 인식을 해제한 낱말. 그 자리의 낱말이 바뀌면 다시 인식한다. */
  const [dismissed, setDismissed] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  /** 도구 줄은 입력을 시작한 뒤에만 보여 위젯의 목록 자리를 남긴다. */
  const [active, setActive] = useState(false);
  const busy = useRef(false);

  const words = text.split(/\s+/).filter(Boolean);
  const ignored = new Set(Object.entries(dismissed).filter(([at, word]) => words[Number(at)] === word).map(([at]) => Number(at)));
  const parsed = parseQuickAdd(text, today, ignored);
  const listOf = (name: string) => lists.find((list) => same(list.name, name));
  const labelOf = (name: string) => labels.find((label) => same(label.name, name));

  const chipText = (token: QuickToken) => {
    if (token.kind === 'schedule') return '일정에 표시';
    if (token.kind === 'remind') return `알림 ${parsed.remindTime}`;
    if (token.kind === 'repeat') return `${token.text} 반복`;
    if (token.kind === 'date') return `기한 ${dateTitle(parsed.dueDate!)}`;
    if (token.kind === 'list') return listOf(token.text.slice(1)) ? token.text : `${token.text} (새 목록)`;
    if (token.kind === 'label') return labelOf(token.text.slice(1)) ? token.text : `${token.text} (새 라벨)`;
    return `우선순위 ${token.text.toLowerCase()}`;
  };

  const submit = async () => {
    if (busy.current || !text.trim()) return;
    // 자정을 넘긴 화면에서도 낱말과 기본 기한은 지금 날짜로 정한다.
    const now = dayjs().format('YYYY-MM-DD');
    const read = now === today ? parsed : parseQuickAdd(text, now, ignored);
    const fallbackDate = defaults?.dueDate === today ? now : defaults?.dueDate;
    if (!read.title) {
      setError('할 일 제목을 입력해 주세요.');
      return;
    }
    const showSchedule = schedule || read.showSchedule;
    const repeatType = picks.repeat ?? read.repeatType;
    const remindTime = picks.remindTime ?? read.remindTime;
    // 반복과 알림은 기한이 있어야 해서 적지 않으면 오늘부터다.
    const dueDate = picks.dueDate ?? read.dueDate ?? fallbackDate ?? (repeatType || remindTime ? now : null);
    if (showSchedule && !dueDate) {
      setError('일정에 표시하려면 기한을 함께 입력해 주세요.');
      return;
    }
    if (remindTime && `${dueDate} ${remindTime}` <= dayjs().format('YYYY-MM-DD HH:mm')) {
      setError('이미 지난 시각입니다. 알림 시각이나 기한을 바꿔 주세요.');
      return;
    }
    const list = read.listName ? listOf(read.listName) : undefined;
    const known = read.labelNames.map(labelOf).flatMap((label) => (label ? [label.labelId] : []));
    const input: TodoInput = {
      title: read.title,
      dueDate,
      repeatType,
      ...(remindTime ? { remindType: 'SAME_DAY' as const, remindTime } : {}),
      priority: picks.priority ?? read.priority ?? 4,
      showSchedule,
      listId: picks.listId ?? (read.listName ? list?.listId ?? null : defaults?.listId ?? null),
      newListName: picks.listId === null && read.listName && !list ? read.listName : null,
      labelIds: [...new Set([...(defaults?.labelIds ?? []), ...known, ...picks.labelIds])],
      newLabelNames: read.labelNames.filter((name) => !labelOf(name)),
    };
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await onAdd(input);
      setText('');
      setDismissed({});
      setSchedule(false);
      setPicks(NO_PICKS);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const keyDown = (event: KeyboardEvent) => {
    // 한글 조합을 끝내는 Enter는 등록으로 보지 않는다.
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    void submit();
  };

  const pick = (patch: Partial<Picks>) => { setPicks((current) => ({ ...current, ...patch })); setError(null); };
  const picked = [
    ...(picks.dueDate ? [{ key: 'date', label: `기한 ${dateTitle(picks.dueDate)}`, kind: 'date' as const, clear: () => pick({ dueDate: null }) }] : []),
    ...(picks.remindTime ? [{ key: 'remind', label: `알림 ${picks.remindTime}`, kind: 'remind' as const, clear: () => pick({ remindTime: null }) }] : []),
    ...(picks.repeat ? [{ key: 'repeat', label: `${REPEAT_LABEL[picks.repeat]} 반복`, kind: 'repeat' as const, clear: () => pick({ repeat: null }) }] : []),
    ...(picks.listId !== null ? [{ key: 'list', label: lists.find((list) => list.listId === picks.listId)?.name ?? '', kind: 'list' as const, clear: () => pick({ listId: null }) }] : []),
    ...picks.labelIds.map((id) => ({ key: `label-${id}`, label: labels.find((label) => label.labelId === id)?.name ?? '', kind: 'label' as const,
      clear: () => pick({ labelIds: picks.labelIds.filter((other) => other !== id) }) })),
    ...(picks.priority !== null ? [{ key: 'priority', label: `우선순위 p${picks.priority}`, kind: 'priority' as const, clear: () => pick({ priority: null }) }] : []),
    ...(schedule ? [{ key: 'schedule', label: '일정에 표시', kind: 'schedule' as const, clear: () => setSchedule(false) }] : []),
  ];

  return (
    <Box onFocus={() => setActive(true)}>
      <TextField fullWidth size="small" margin="none" value={text} placeholder="할 일 입력 후 Enter (예: 회신 내일 #영업 p1)"
        onChange={(event) => { setText(event.target.value); setError(null); }} onKeyDown={keyDown}
        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        slotProps={{ htmlInput: { 'aria-label': '할 일 입력', readOnly: saving, 'aria-busy': saving },
          input: { startAdornment: <InputAdornment position="start"><AddRounded color="primary" fontSize="small" /></InputAdornment> } }} />
      {active || text || picked.length > 0 ? (
        <QuickAddTools today={today} lists={lists} labels={labels} picks={picks} schedule={schedule} onPick={pick}
          onSchedule={() => { setSchedule((value) => !value); setError(null); }} />
      ) : null}
      {parsed.tokens.length > 0 || picked.length > 0 ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
          {parsed.tokens.map((token) => (
            <Chip key={token.index} size="small" variant="outlined" color={CHIP_COLOR[token.kind]} icon={CHIP_ICON[token.kind]} label={chipText(token)}
              onDelete={() => setDismissed((current) => ({
                ...current,
                ...Object.fromEntries(token.text.split(' ').map((_, n) => [token.index + n, words[token.index + n]])),
              }))}
              deleteIcon={<CancelRounded titleAccess={`${token.text} 인식 해제`} />} />
          ))}
          {picked.map((item) => (
            <Chip key={item.key} size="small" variant="outlined" color={CHIP_COLOR[item.kind]} icon={CHIP_ICON[item.kind]} label={item.label}
              onDelete={item.clear} deleteIcon={<CancelRounded titleAccess={`${item.label} 빼기`} />} />
          ))}
        </Box>
      ) : null}
      {error ? <Typography role="alert" sx={{ mt: 0.5, fontSize: '0.75rem', color: 'error.main' }}>{error}</Typography> : null}
    </Box>
  );
}

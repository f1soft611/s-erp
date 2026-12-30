import { useRef, useState, type KeyboardEvent } from 'react';
import dayjs from 'dayjs';
import { Box, Chip, TextField, Typography } from '@mui/material';
import CancelRounded from '@mui/icons-material/CancelRounded';
import { parseQuickAdd, type QuickToken } from '../data/quickAdd';
import { dateTitle } from '../data/todoViews';
import type { TodoInput, TodoLabel, TodoList } from '../types/todo';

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
  const busy = useRef(false);

  const words = text.split(/\s+/).filter(Boolean);
  const ignored = new Set(Object.entries(dismissed).filter(([at, word]) => words[Number(at)] === word).map(([at]) => Number(at)));
  const parsed = parseQuickAdd(text, today, ignored);
  const listOf = (name: string) => lists.find((list) => same(list.name, name));
  const labelOf = (name: string) => labels.find((label) => same(label.name, name));

  const chipText = (token: QuickToken) => {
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
    const list = read.listName ? listOf(read.listName) : undefined;
    const known = read.labelNames.map(labelOf).flatMap((label) => (label ? [label.labelId] : []));
    const input: TodoInput = {
      title: read.title,
      dueDate: read.dueDate ?? fallbackDate ?? null,
      priority: read.priority ?? 4,
      listId: read.listName ? list?.listId ?? null : defaults?.listId ?? null,
      newListName: read.listName && !list ? read.listName : null,
      labelIds: [...new Set([...(defaults?.labelIds ?? []), ...known])],
      newLabelNames: read.labelNames.filter((name) => !labelOf(name)),
    };
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await onAdd(input);
      setText('');
      setDismissed({});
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

  return (
    <Box>
      <TextField fullWidth size="small" margin="none" value={text} placeholder="할 일 입력 후 Enter (예: 회신 내일 #영업 p1)"
        onChange={(event) => { setText(event.target.value); setError(null); }} onKeyDown={keyDown}
        slotProps={{ htmlInput: { 'aria-label': '할 일 입력', readOnly: saving, 'aria-busy': saving } }} />
      {parsed.tokens.length > 0 ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
          {parsed.tokens.map((token) => (
            <Chip key={token.index} size="small" label={chipText(token)}
              onDelete={() => setDismissed((current) => ({
                ...current,
                ...Object.fromEntries(token.text.split(' ').map((_, n) => [token.index + n, words[token.index + n]])),
              }))}
              deleteIcon={<CancelRounded titleAccess={`${token.text} 인식 해제`} />} />
          ))}
        </Box>
      ) : null}
      {error ? <Typography role="alert" sx={{ mt: 0.5, fontSize: '0.75rem', color: 'error.main' }}>{error}</Typography> : null}
    </Box>
  );
}

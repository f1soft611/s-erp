import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import dayjs from 'dayjs';
import { Alert, Box, Button, Chip, CircularProgress, FormControlLabel, InputAdornment, Link, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import RepeatRounded from '@mui/icons-material/RepeatRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import TagRounded from '@mui/icons-material/TagRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { useNotification } from '../../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import type { Todos } from '../hooks/useTodos';
import { fetchTodo, updateTodo } from '../services/todo.service';
import { REMIND_LABEL, REPEAT_LABEL, REPEATS, type Todo, type TodoBoard, type TodoPriority, type TodoRemind, type TodoRepeat } from '../types/todo';
import { PRIORITY_COLOR } from './TodoRow';
import { TodoSubtasks } from './TodoSubtasks';

type Form = { title: string; description: string; dueDate: string; priority: TodoPriority; listId: number | null; labelIds: number[]; showSchedule: boolean; repeat: TodoRepeat | 'NONE'; remind: TodoRemind | 'NONE'; remindTime: string };

const formOf = (todo: Todo): Form => ({
  title: todo.title, description: todo.description ?? '', dueDate: todo.dueDate ?? '',
  priority: todo.priority, listId: todo.listId, labelIds: todo.labelIds,
  showSchedule: todo.showSchedule === true,
  repeat: todo.repeatType ?? 'NONE',
  remind: todo.remindType ?? 'NONE', remindTime: todo.remindTime ?? '09:00',
});
const same = (a: Form, b: Form) => JSON.stringify(a) === JSON.stringify(b);

export function TodoDetail({ todoId, board, todos, onDirtyChange, onClose, deleteSlot, saveSlot }: {
  todoId: number;
  board: TodoBoard;
  todos: Todos;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  /** 창 하단 버튼 영역. 삭제는 왼쪽, 저장은 오른쪽에 그린다. */
  deleteSlot: HTMLElement | null;
  saveSlot: HTMLElement | null;
}) {
  const inBoard = board.todos.find((todo) => todo.todoId === todoId);
  const [fetched, setFetched] = useState<Todo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const source = inBoard ?? fetched?.find((todo) => todo.todoId === todoId);
  const children = (inBoard ? board.todos : fetched ?? []).filter((todo) => todo.parentTodoId === todoId);
  const [edit, setEdit] = useState<{ base: Form; form: Form; seen: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();

  // 완료·검색에서 연 항목은 board에 없으므로 따로 읽는다.
  useEffect(() => {
    if (inBoard) return undefined;
    const request = new AbortController();
    void fetchTodo(todoId, request.signal)
      .then((items) => { if (!request.signal.aborted) { setFetched(items); setFailed(false); } })
      .catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [todoId, board, Boolean(inBoard)]);

  // 입력 중이 아니면 새로 읽은 값을 따라간다.
  if (source) {
    const next = formOf(source);
    const seen = JSON.stringify(next);
    // 서버 값이 바뀐 때에만 따라간다. 저장 직후 아직 옛 값인 응답으로 되돌리지 않는다.
    if (!edit) setEdit({ base: next, form: next, seen });
    else if (edit.seen !== seen) setEdit(same(edit.form, edit.base) ? { base: next, form: next, seen } : { ...edit, seen });
  }
  const dirty = Boolean(edit) && !same(edit!.form, edit!.base);
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);

  const remove = async (target: Todo) => {
    const ok = await confirm({ title: '할 일 삭제', description: target.todoId === todoId && children.length > 0
      ? `'${target.title}'을(를) 삭제합니다. 하위 항목 ${children.length}건도 함께 삭제합니다.`
      : `'${target.title}'을(를) 삭제합니다.`, confirmLabel: '삭제' });
    if (!ok) return;
    setError(null);
    try {
      await todos.remove(target.todoId);
      showSuccess('할 일을 삭제했습니다.');
      if (target.todoId === todoId) onClose();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : '삭제하지 못했습니다.');
    }
  };

  if (!source || !edit) {
    return (
      <Box component="section" aria-label="할 일 상세" sx={{ p: 2 }}>
        {failed ? <Alert severity="warning">할 일을 불러오지 못했습니다.</Alert> : <CircularProgress size={20} aria-label="상세 불러오는 중" />}
      </Box>
    );
  }
  const { form } = edit;
  const reminding = Boolean(form.dueDate) && form.remind !== 'NONE';
  const remindPassed = reminding && `${dayjs(form.dueDate).subtract(form.remind === 'DAY_BEFORE' ? 1 : 0, 'day').format('YYYY-MM-DD')} ${form.remindTime || '09:00'}`
    <= dayjs().format('YYYY-MM-DD HH:mm');
  const showing = Boolean(form.dueDate) && form.showSchedule;
  const change = (patch: Partial<Form>) => setEdit((current) => current && { ...current, form: { ...current.form, ...patch } });
  const links = form.description.match(/https?:\/\/[^\s]+/g) ?? [];

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await todos.mutate(() => updateTodo(todoId, {
        title: form.title.trim(), description: form.description || null, dueDate: form.dueDate || null,
        priority: form.priority, listId: form.listId,
        showSchedule: Boolean(form.dueDate) && form.showSchedule,
        repeatType: source.parentTodoId === null ? (form.dueDate ? form.repeat : 'NONE') : undefined,
        ...(source.parentTodoId === null ? {
          remindType: form.dueDate ? form.remind : 'NONE' as const,
          ...(reminding ? { remindTime: form.remindTime || '09:00' } : {}),
        } : {}),
        // 고른 뒤 삭제한 라벨은 빼고 보낸다.
        labelIds: form.labelIds.filter((id) => board.labels.some((label) => label.labelId === id)),
      }));
      // 저장하는 동안 더 입력한 값은 남긴다.
      setEdit((current) => current && { ...current, base: form });
      showSuccess('할 일을 저장했습니다.');
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="section" aria-label="할 일 상세" sx={{ minWidth: 0, minHeight: 0, overflowY: 'auto', p: 2 }}>
      <Stack spacing={1.75}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <TextField label="제목" required fullWidth size="small" margin="none" value={form.title} multiline
          onChange={(event) => change({ title: event.target.value.replace(/\n/g, ' ') })} slotProps={{ htmlInput: { maxLength: 300 } }} />
        <FormDateField label="기한" required={false} value={form.dueDate} onChange={(value) => change({ dueDate: value })} />
        {source.parentTodoId === null ? (
          <TextField select label="반복" fullWidth size="small" margin="none" disabled={!form.dueDate} value={form.dueDate ? form.repeat : 'NONE'}
            helperText={form.repeat !== 'NONE' && form.dueDate ? '완료하면 다음 기한의 할 일이 생깁니다.' : undefined}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><RepeatRounded sx={{ fontSize: 17 }} /></InputAdornment> } }}
            onChange={(event) => change({ repeat: event.target.value as TodoRepeat | 'NONE' })}>
            <MenuItem value="NONE">안 함</MenuItem>
            {REPEATS.map((type) => <MenuItem key={type} value={type}>{REPEAT_LABEL[type]}</MenuItem>)}
          </TextField>
        ) : null}
        {source.parentTodoId === null ? (
          <Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField select label="알림" fullWidth size="small" margin="none" disabled={!form.dueDate} value={form.dueDate ? form.remind : 'NONE'}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><NotificationsNoneRounded sx={{ fontSize: 17 }} /></InputAdornment> } }}
                onChange={(event) => change({ remind: event.target.value as TodoRemind | 'NONE' })}>
                <MenuItem value="NONE">안 함</MenuItem>
                {(Object.keys(REMIND_LABEL) as TodoRemind[]).map((type) => <MenuItem key={type} value={type}>{REMIND_LABEL[type]}</MenuItem>)}
              </TextField>
              {reminding ? (
                <TextField type="time" label="알림 시각" size="small" margin="none" value={form.remindTime} sx={{ flexShrink: 0, width: 140 }}
                  slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => change({ remindTime: event.target.value })} />
              ) : null}
            </Box>
            {remindPassed ? <Typography sx={{ mt: 0.5, fontSize: '0.72rem', color: 'warning.main' }}>이미 지난 시각이라 알리지 않습니다.</Typography> : null}
          </Box>
        ) : null}
        <Box sx={{ border: '1px solid', borderRadius: 1, px: 1.5, borderColor: showing ? 'primary.main' : 'divider',
          bgcolor: showing ? 'color-mix(in srgb, currentColor 4%, transparent)' : 'transparent', transition: 'border-color .15s' }}>
          <FormControlLabel labelPlacement="start" disabled={!form.dueDate} sx={{ m: 0, width: '100%', minHeight: 44, gap: 1 }}
            control={<Switch size="small" checked={showing} slotProps={{ input: { 'aria-label': '일정에 표시' } }}
              onChange={(event) => change({ showSchedule: event.target.checked })} />}
            label={(
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EventAvailableRounded aria-hidden sx={{ fontSize: 18, color: showing ? 'primary.main' : 'text.secondary' }} />
                <Box component="span" sx={{ minWidth: 0 }}>
                  <Box component="span" sx={{ display: 'block', fontSize: '0.84rem', fontWeight: showing ? 700 : 500 }}>내 일정에 표시</Box>
                  {form.dueDate ? null : <Box component="span" sx={{ display: 'block', fontSize: '0.7rem' }}>기한을 넣으면 켤 수 있습니다.</Box>}
                </Box>
              </Box>
            )}
            slotProps={{ typography: { component: 'span', sx: { flex: 1 } } }} />
        </Box>
        <TextField select label="우선순위" fullWidth size="small" margin="none" value={form.priority}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><FlagRounded sx={{ fontSize: 17, color: PRIORITY_COLOR[form.priority] }} /></InputAdornment> } }}
          onChange={(event) => change({ priority: Number(event.target.value) as TodoPriority })}>
          {[1, 2, 3, 4].map((value) => <MenuItem key={value} value={value}>{`p${value}`}</MenuItem>)}
        </TextField>
        <TextField select label="목록" fullWidth size="small" margin="none" value={form.listId ?? 0}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><TagRounded sx={{ fontSize: 17, color: board.lists.find((list) => list.listId === form.listId)?.color || 'text.secondary' }} /></InputAdornment> } }}
          disabled={source.parentTodoId !== null}
          onChange={(event) => change({ listId: Number(event.target.value) || null })}>
          <MenuItem value={0}>기본함</MenuItem>
          {board.lists.map((list) => <MenuItem key={list.listId} value={list.listId}>{list.name}</MenuItem>)}
        </TextField>
        {board.labels.length > 0 ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {board.labels.map((label) => {
              const on = form.labelIds.includes(label.labelId);
              return (
                <Chip key={label.labelId} size="small" label={label.name} icon={<LocalOfferOutlined />} aria-pressed={on} color={on ? 'primary' : 'default'}
                  variant={on ? 'filled' : 'outlined'}
                  onClick={() => change({ labelIds: on ? form.labelIds.filter((id) => id !== label.labelId) : [...form.labelIds, label.labelId].sort((a, b) => a - b) })} />
              );
            })}
          </Box>
        ) : null}
        <TextField label="설명" fullWidth size="small" margin="none" multiline minRows={3} value={form.description}
          onChange={(event) => change({ description: event.target.value })} slotProps={{ htmlInput: { maxLength: 4000 } }} />
        {links.map((url, index) => (
          <Link key={`${url}-${index}`} href={url} target="_blank" rel="noopener noreferrer" sx={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>{url}</Link>
        ))}
        {source.parentTodoId === null
          ? <TodoSubtasks parent={source} items={children} todos={todos} onDelete={(child) => void remove(child)} />
          : <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>하위 항목입니다.</Typography>}
      </Stack>
      {deleteSlot ? createPortal(<Button color="error" onClick={() => void remove(source)}>삭제</Button>, deleteSlot) : null}
      {saveSlot ? createPortal(
        <Button variant="contained" disabled={!dirty || saving || !form.title.trim()} onClick={() => void save()}>
          {saving ? '저장 중' : '저장'}
        </Button>, saveSlot) : null}
      {dialog}
    </Box>
  );
}

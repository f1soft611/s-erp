import { useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { EmployeePickerDialog, type EmployeePickerOption } from '../../../../../shared/components/employee-picker';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { scopeOf, SCOPES, timeText, weekdayOf } from '../data/scheduleDates';
import { deleteSchedule, saveSchedule } from '../services/schedule.service';
import type { Schedule, ScheduleScope } from '../types/schedule';

type Props = {
  /** null이면 새 일정 등록. */
  schedule: Schedule | null;
  date: string;
  canManageCompany: boolean;
  userId: number;
  onClose: () => void;
  /** 저장·삭제에 성공한 뒤. 저장이면 그 일정의 날짜와 구분을 넘긴다. */
  onDone: (message: string, date: string, scope?: ScheduleScope) => void;
};

const toPicked = ({ userId, userNm, departmentNm }: Schedule['shares'][number]): EmployeePickerOption => (
  { userId, userNm, departmentNm: departmentNm ?? '', departmentId: null, positionCode: '', positionNm: '', employeeNo: '' });

const messageOf = (cause: unknown, fallback: string) => (cause instanceof Error && cause.message ? cause.message : fallback);

export function ScheduleDialog({ schedule, date, canManageCompany, userId, onClose, onDone }: Props) {
  const isAuthor = schedule === null || schedule.createdBy === userId;
  const [editing, setEditing] = useState(schedule === null);
  const [form, setForm] = useState({
    scopeCode: (schedule?.scopeCode ?? 'PERSONAL') as ScheduleScope,
    title: schedule?.title ?? '',
    scheduleDate: schedule?.scheduleDate ?? date,
    allDay: schedule !== null && schedule.startTime === null,
    startTime: schedule?.startTime ?? '09:00',
    endTime: schedule?.endTime ?? '10:00',
    place: schedule?.place ?? '',
    content: schedule?.content ?? '',
  });
  const [shares, setShares] = useState<EmployeePickerOption[]>(() => schedule?.shares.map(toPicked) ?? []);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { confirm, dialog } = useCommonConfirmDialog();
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const run = async (action: () => Promise<void>, message: string, doneDate: string, fallback: string, scope?: ScheduleScope) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onDone(message, doneDate, scope);
    } catch (cause) {
      setError(messageOf(cause, fallback));
      setBusy(false);
    }
  };

  const save = () => {
    const invalid = !form.title.trim() ? '제목을 입력하세요.'
      : !form.scheduleDate ? '날짜를 선택하세요.'
        : !form.allDay && !(form.startTime && form.endTime > form.startTime) ? '종료 시각은 시작 시각 이후여야 합니다.'
          : form.scopeCode === 'SHARED' && shares.every((share) => share.userId === userId) ? '본인 외에 공유할 사용자를 선택하세요.' : '';
    if (invalid) {
      setError(invalid);
      return;
    }
    const { allDay, ...values } = form;
    void run(() => saveSchedule(schedule?.scheduleId ?? null, {
      ...values,
      startTime: allDay ? null : values.startTime,
      endTime: allDay ? null : values.endTime,
      shareUserIds: form.scopeCode === 'SHARED' ? shares.map((share) => share.userId) : [],
    }), schedule ? '일정이 수정되었습니다.' : '일정이 등록되었습니다.', form.scheduleDate, '일정을 저장하지 못했습니다.', form.scopeCode);
  };

  const remove = async () => {
    if (!schedule || !await confirm({
      title: '일정 삭제', confirmLabel: '삭제',
      description: `'${schedule.title}' 일정을 삭제할까요?${schedule.scopeCode === 'PERSONAL' ? '' : ' 다른 사용자의 화면에서도 사라집니다.'}`,
    })) return;
    await run(() => deleteSchedule(schedule.scheduleId), '일정이 삭제되었습니다.', schedule.scheduleDate, '일정을 삭제하지 못했습니다.');
  };

  const dialogTitle = !editing && schedule ? schedule.title : schedule ? '일정 수정' : '일정 등록';
  return (
    <>
      <CommonDialog open size="sm" title={dialogTitle} fullScreenOnMobile onClose={() => { if (!busy) onClose(); }}
        footerStart={!editing && schedule?.editable
          ? <Button color="error" disabled={busy} onClick={() => void remove()}>삭제</Button> : undefined}
        actions={editing
          ? <><Button variant="contained" disabled={busy} onClick={save}>저장</Button><Button disabled={busy} onClick={onClose}>취소</Button></>
          : <>{schedule?.editable ? <Button variant="contained" disabled={busy} onClick={() => setEditing(true)}>수정</Button> : null}<Button disabled={busy} onClick={onClose}>닫기</Button></>}>
        <Stack spacing={2}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {!editing && schedule ? (
            <>
              <Typography sx={{ fontWeight: 700, color: scopeOf(schedule.scopeCode).color }}>{scopeOf(schedule.scopeCode).label}일정</Typography>
              <Typography>{`${schedule.scheduleDate} (${weekdayOf(schedule.scheduleDate)}) ${timeText(schedule.startTime, schedule.endTime)}`}</Typography>
              {schedule.place ? <Box><Typography variant="caption" color="text.secondary">장소</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{schedule.place}</Typography></Box> : null}
              {schedule.content ? <Box><Typography variant="caption" color="text.secondary">내용</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{schedule.content}</Typography></Box> : null}
              {schedule.shares.length > 0 ? (
                <Box>
                  <Typography variant="caption" color="text.secondary">공유 대상</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{schedule.shares.map((share) => <Chip key={share.userId} size="small" label={share.userNm} />)}</Box>
                </Box>
              ) : null}
              <Typography variant="caption" color="text.secondary">작성자: {schedule.createdByName ?? '-'}</Typography>
            </>
          ) : (
            <>
              <Box>
                <ToggleButtonGroup exclusive fullWidth size="small" aria-label="일정 구분" value={form.scopeCode}
                  onChange={(_, value: ScheduleScope | null) => { if (value) set({ scopeCode: value }); }}>
                  {SCOPES.map((scope) => (
                    <ToggleButton key={scope.code} value={scope.code} disabled={busy || (scope.code === 'COMPANY' && !canManageCompany)
                      || (!isAuthor && scope.code !== schedule?.scopeCode)}>
                      {scope.label}일정
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary">
                  {scopeOf(form.scopeCode).guide}
                  {isAuthor ? (canManageCompany ? '' : ' 전사일정은 등록 권한이 있어야 합니다.') : ' 일정 구분은 작성자만 바꿀 수 있습니다.'}
                </Typography>
              </Box>
              {form.scopeCode === 'SHARED' ? (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                  <Typography variant="body2">공유 대상 *</Typography>
                  {shares.map((share) => (
                    <Chip key={share.userId} size="small" label={share.userNm}
                      onDelete={() => setShares((current) => current.filter((item) => item.userId !== share.userId))} />
                  ))}
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => setPicking(true)}>사원 선택</Button>
                </Box>
              ) : null}
              <TextField size="small" margin="none" required label="제목" value={form.title}
                onChange={(event) => set({ title: event.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <TextField size="small" margin="none" required type="date" label="날짜" value={form.scheduleDate}
                onChange={(event) => set({ scheduleDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <FormControlLabel label="종일" control={<Checkbox size="small" checked={form.allDay} onChange={(event) => set({ allDay: event.target.checked })} />} />
                {form.allDay ? null : (
                  <>
                    <TextField size="small" margin="none" type="time" label="시작" value={form.startTime} sx={{ flex: 1, minWidth: 110 }}
                      onChange={(event) => set({ startTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                    <TextField size="small" margin="none" type="time" label="종료" value={form.endTime} sx={{ flex: 1, minWidth: 110 }}
                      onChange={(event) => set({ endTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                  </>
                )}
              </Box>
              <TextField size="small" margin="none" label="장소" value={form.place}
                onChange={(event) => set({ place: event.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <TextField size="small" margin="none" label="내용" multiline minRows={3} value={form.content}
                onChange={(event) => set({ content: event.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }} />
            </>
          )}
        </Stack>
      </CommonDialog>
      {picking ? (
        <EmployeePickerDialog open title="공유 대상 선택" selectionMode="multiple" maxSelect={100} selected={shares}
          onApply={setShares} onClose={() => setPicking(false)} />
      ) : null}
      {dialog}
    </>
  );
}

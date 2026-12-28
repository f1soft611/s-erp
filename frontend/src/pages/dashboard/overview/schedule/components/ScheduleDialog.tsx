import { useState } from 'react';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import NotesRounded from '@mui/icons-material/NotesRounded';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import { Alert, Box, Button, Checkbox, IconButton, InputAdornment, Tooltip, FormControlLabel, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { EmployeePickerDialog, type EmployeePickerOption } from '../../../../../shared/components/employee-picker';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { scopeOf, SCOPES, timeText, weekdayOf } from '../data/scheduleDates';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../../shared/components/formDateUtils';
import { openPostcodeSearch } from '../../../../../shared/services/postcode';
import { deleteSchedule, saveSchedule } from '../services/schedule.service';
import type { Schedule, ScheduleScope } from '../types/schedule';
import { ScheduleInfoRow } from './ScheduleInfoRow';
import { ScheduleShareTargets } from './ScheduleShareTargets';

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

const toPicked = ({ userId, userNm, departmentNm, photoImage }: Schedule['shares'][number]): EmployeePickerOption => (
  { userId, userNm, photoImage: photoImage ?? undefined, departmentNm: departmentNm ?? '', departmentId: null, positionCode: '', positionNm: '', employeeNo: '' });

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

  // 거래처등록과 같은 다음(카카오) 주소 검색. 고른 주소를 장소에 넣는다.
  const searchAddress = () => {
    openPostcodeSearch((selection) => set({ place: selection.address.slice(0, 200) }))
      .catch((cause: unknown) => setError(messageOf(cause, '주소 검색 서비스를 불러오지 못했습니다.')));
  };

  const save = () => {
    // 축약 입력(예: 20261230)은 저장 직전에도 정규화한다.
    const { date: scheduleDate } = normalizeFormDate(form.scheduleDate);
    const invalid = !form.title.trim() ? '제목을 입력하세요.'
      : !scheduleDate ? '올바른 날짜를 입력하세요.'
        : !form.allDay && !(form.startTime && form.endTime > form.startTime) ? '종료 시각은 시작 시각 이후여야 합니다.'
          : form.scopeCode === 'SHARED' && shares.every((share) => share.userId === userId) ? '본인 외에 공유할 사용자를 선택하세요.' : '';
    if (invalid) {
      setError(invalid);
      return;
    }
    const { allDay, ...values } = form;
    void run(() => saveSchedule(schedule?.scheduleId ?? null, {
      ...values,
      scheduleDate,
      startTime: allDay ? null : values.startTime,
      endTime: allDay ? null : values.endTime,
      shareUserIds: form.scopeCode === 'SHARED' ? shares.map((share) => share.userId) : [],
    }), schedule ? '일정이 수정되었습니다.' : '일정이 등록되었습니다.', scheduleDate, '일정을 저장하지 못했습니다.', form.scopeCode);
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
              <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
                <Box component="span" sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: scopeOf(schedule.scopeCode).color, mx: '5px' }} />
                <Box component="span" sx={{ ml: 1 }}>{scopeOf(schedule.scopeCode).label}일정</Box>
              </Typography>
              <ScheduleInfoRow icon={<AccessTimeRounded />}>
                <Typography>{`${schedule.scheduleDate} (${weekdayOf(schedule.scheduleDate)}) ${timeText(schedule.startTime, schedule.endTime)}`}</Typography>
              </ScheduleInfoRow>
              {schedule.shares.length > 0 ? (
                <ScheduleInfoRow icon={<PeopleAltOutlined />}><ScheduleShareTargets targets={schedule.shares} /></ScheduleInfoRow>
              ) : null}
              {schedule.place ? <ScheduleInfoRow icon={<PlaceOutlined />}><Typography>{schedule.place}</Typography></ScheduleInfoRow> : null}
              {schedule.content ? <ScheduleInfoRow icon={<NotesRounded />}><Typography sx={{ whiteSpace: 'pre-wrap' }}>{schedule.content}</Typography></ScheduleInfoRow> : null}
              <ScheduleInfoRow icon={<PersonOutlineRounded />}><Typography>작성자 {schedule.createdByName ?? '-'}</Typography></ScheduleInfoRow>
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
                <ScheduleInfoRow icon={<PeopleAltOutlined />}>
                  <ScheduleShareTargets targets={shares} disabled={busy} selfId={userId} onPick={() => setPicking(true)}
                    onAdd={(picked) => setShares((current) => [...current, picked])}
                    onRemove={(removed) => setShares((current) => current.filter((item) => item.userId !== removed))} />
                </ScheduleInfoRow>
              ) : null}
              <TextField size="small" margin="none" required label="제목" value={form.title}
                onChange={(event) => set({ title: event.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <FormDateField label="날짜" value={form.scheduleDate} disabled={busy} onChange={(scheduleDate) => set({ scheduleDate })} />
              {/* 좁은 화면은 시각이 잘리지 않게 '종일' 아래 줄에 시작·종료를 반씩 둔다. */}
              <Box sx={{ display: 'grid', gap: 1, alignItems: 'center', gridTemplateColumns: { xs: '1fr 1fr', sm: 'auto 1fr 1fr' } }}>
                <FormControlLabel label="종일" sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, justifySelf: 'start' }} control={<Checkbox size="small" checked={form.allDay} onChange={(event) => set({ allDay: event.target.checked })} />} />
                {form.allDay ? null : (
                  <>
                    <TextField size="small" margin="none" type="time" label="시작" value={form.startTime} sx={{ minWidth: 0 }}
                      onChange={(event) => set({ startTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                    <TextField size="small" margin="none" type="time" label="종료" value={form.endTime} sx={{ minWidth: 0 }}
                      onChange={(event) => set({ endTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                  </>
                )}
              </Box>
              <TextField size="small" margin="none" label="장소" value={form.place}
                onChange={(event) => set({ place: event.target.value })}
                slotProps={{
                  htmlInput: { maxLength: 200 },
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title="주소 검색">
                          <IconButton aria-label="주소 검색" size="small" edge="end" disabled={busy} onClick={searchAddress}>
                            <PlaceOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }} />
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

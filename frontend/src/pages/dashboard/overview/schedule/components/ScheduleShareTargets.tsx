import { useEffect, useState } from 'react';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ExpandLessRounded from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import { Autocomplete, Avatar, Box, Button, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import type { EmployeePickerOption } from '../../../../../shared/components/employee-picker';
import { fetchPickerEmployees } from '../../../../../shared/components/employee-picker/employeePicker.service';

type Target = { userId: number; userNm: string; departmentNm?: string | null; photoImage?: string | null };

type Props = {
  targets: Target[];
  disabled?: boolean;
  /** 검색 목록에서 빼는 본인. */
  selfId?: number;
  /** 아래 세 값이 없으면 보기 전용이다. */
  onAdd?: (picked: EmployeePickerOption) => void;
  onRemove?: (userId: number) => void;
  onPick?: () => void;
};

const MAX_TARGETS = 100;

const face = (name: string, photo: string | null | undefined, size: number) => (
  <Avatar src={photo || undefined} alt="" sx={{ width: size, height: size, fontSize: size * 0.45 }}>{name.slice(0, 1)}</Avatar>
);

function ShareSearch({ targets, selfId, disabled, onAdd }: Required<Pick<Props, 'targets' | 'onAdd'>> & Pick<Props, 'selfId' | 'disabled'>) {
  const [employees, setEmployees] = useState<EmployeePickerOption[]>([]);
  const [failed, setFailed] = useState(false);
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchPickerEmployees({ departmentId: null, keyword: '' }, controller.signal)
      .then((rows) => setEmployees(rows))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  const chosen = new Set(targets.map((target) => target.userId));
  return (
    <Autocomplete
      size="small" fullWidth value={null} inputValue={keyword} blurOnSelect={false} autoHighlight
      disabled={disabled || targets.length >= MAX_TARGETS}
      options={employees.filter((row) => row.userId !== selfId && !chosen.has(row.userId))}
      getOptionLabel={(row) => row.userNm}
      filterOptions={(options, state) => {
        const text = state.inputValue.trim().toLocaleLowerCase();
        return options.filter((row) => `${row.userNm} ${row.departmentNm}`.toLocaleLowerCase().includes(text)).slice(0, 50);
      }}
      noOptionsText={failed ? '사원 목록을 불러오지 못했습니다. 도움창을 이용하세요.' : '검색 결과가 없습니다.'}
      onInputChange={(_, value, reason) => setKeyword(reason === 'reset' ? '' : value)}
      onChange={(_, row) => { if (row) { onAdd(row); setKeyword(''); } }}
      renderOption={({ key, ...props }, row) => (
        <Box component="li" key={row.userId} {...props} sx={{ gap: 1 }}>
          {face(row.userNm, row.photoImage, 28)}
          <Typography variant="body2">{row.userNm}</Typography>
          <Typography variant="caption" color="text.secondary">{row.departmentNm}</Typography>
        </Box>
      )}
      renderInput={(params) => (
        <TextField {...params} variant="standard" margin="none" placeholder="이름·부서로 검색"
          slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-label': '공유 대상 검색' } }} />
      )}
    />
  );
}

/** 공유 인원을 사진·이름으로 나열한다. 처음에는 펼쳐 두고 인원수를 누르면 접는다. */
export function ScheduleShareTargets({ targets, disabled = false, selfId, onAdd, onRemove, onPick }: Props) {
  const [open, setOpen] = useState(true);

  return (
    <Box sx={{ minWidth: 0 }}>
      <Button color="inherit" size="small" aria-expanded={open} onClick={() => setOpen((current) => !current)}
        endIcon={open ? <ExpandLessRounded /> : <ExpandMoreRounded />}
        sx={{ minWidth: 0, px: 0.5, ml: -0.5, fontSize: '0.95rem', fontWeight: 500 }}>
        공유 {targets.length}명
      </Button>
      {onAdd ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <ShareSearch targets={targets} selfId={selfId} disabled={disabled} onAdd={(row) => { setOpen(true); onAdd(row); }} />
          <Tooltip title="사용자 도움창">
            <span>
              <IconButton aria-label="사용자 도움창" size="small" color="primary" disabled={disabled} onClick={onPick}>
                <PersonSearchOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      ) : null}
      {open && targets.length > 0 ? (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0, maxHeight: 200, overflowY: 'auto' }}>
          {targets.map((target) => (
            <Box component="li" key={target.userId} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
              {face(target.userNm, target.photoImage, 32)}
              <Typography variant="body2" noWrap>{target.userNm}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1, minWidth: 0 }}>{target.departmentNm}</Typography>
              {onRemove ? (
                <IconButton size="small" aria-label={`${target.userNm} 삭제`} disabled={disabled} onClick={() => onRemove(target.userId)}>
                  <CloseRounded fontSize="small" />
                </IconButton>
              ) : null}
            </Box>
          ))}
        </Box>
      ) : null}
    </Box>
  );
}

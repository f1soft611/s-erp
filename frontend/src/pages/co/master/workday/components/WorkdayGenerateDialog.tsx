import { Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { PageMessageArea } from '../../../../../shared/components/PageMessageArea';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import * as workdayService from '../services/workday.service';
import type { WorkdayGenerateRequest } from '../types/workday.types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 올해 앞뒤 5년. 화면에서 그 밖의 연도를 보고 있으면 그 연도도 넣는다. */
function yearOptions(viewedYear: number): number[] {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 11 }, (_, index) => thisYear - 5 + index);
  return years.includes(viewedYear) ? years : [...years, viewedYear].sort();
}

type Props = {
  initialYear: number;
  busy: boolean;
  /** 저장하지 않은 변경이 있는 연도. 생성 결과와 섞이지 않게 먼저 저장하게 한다. */
  changedYears: number[];
  onGenerate: (request: WorkdayGenerateRequest) => Promise<void>;
  onClose: () => void;
};

export function WorkdayGenerateDialog({ initialYear, busy, changedYears, onGenerate, onClose }: Props) {
  const [targetYear, setTargetYear] = useState(initialYear);
  const [offDays, setOffDays] = useState([0, 6]);
  const [includeHolidays, setIncludeHolidays] = useState(true);
  // 선택한 연도의 데이터 유무. 확인되기 전에는 생성할 수 없다.
  const [existing, setExisting] = useState<{ year: number; exists: boolean } | null>(null);
  const [error, setError] = useState('');
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const checked = existing !== null && existing.year === targetYear;
  const unsaved = changedYears.includes(targetYear);

  useEffect(() => {
    let active = true;
    setError('');
    workdayService.listWorkdays(targetYear)
      .then((items) => { if (active) setExisting({ year: targetYear, exists: items.length > 0 }); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : '기존 업무일을 확인하지 못했습니다.');
      });
    return () => { active = false; };
  }, [targetYear]);

  const submit = async () => {
    if (!checked) return;
    if (existing.exists && !await confirm({
      title: '업무일 초기화',
      description: `${targetYear}년 업무일을 다시 만들면 직접 수정한 날짜와 메모가 모두 초기화됩니다. 되돌릴 수 없습니다.`,
      confirmLabel: '초기화 후 생성',
    })) return;
    setError('');
    try {
      await onGenerate({
        year: targetYear,
        weeklyOffDays: [...offDays].sort(),
        includePublicHolidays: includeHolidays,
        overwrite: existing.exists,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '업무일을 생성하지 못했습니다.');
    }
  };

  return (
    <CommonDialog
      open
      onClose={() => { if (!busy) onClose(); }}
      title="업무일 생성"
      size="xs"
      actions={(
        <>
          <Button variant="contained" loading={busy} disabled={!checked || unsaved} onClick={() => void submit()}>생성</Button>
          <Button disabled={busy} onClick={onClose}>취소</Button>
        </>
      )}
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        <PageMessageArea message={error} horizontalPadding="none" />
        <TextField
          select size="small" label="연도" value={targetYear}
          onChange={(event) => setTargetYear(Number(event.target.value))}
        >
          {yearOptions(initialYear).map((value) => <MenuItem key={value} value={value}>{value}년</MenuItem>)}
        </TextField>
        <Box>
          <Typography variant="subtitle2">휴무 요일</Typography>
          <FormGroup row>
            {WEEKDAYS.map((name, day) => (
              <FormControlLabel
                key={name}
                label={name}
                control={(
                  <Checkbox
                    size="small"
                    checked={offDays.includes(day)}
                    onChange={(event) => setOffDays(event.target.checked
                      ? [...offDays, day] : offDays.filter((value) => value !== day))}
                  />
                )}
              />
            ))}
          </FormGroup>
        </Box>
        <FormControlLabel
          label="법정 공휴일 반영"
          control={<Checkbox size="small" checked={includeHolidays}
            onChange={(event) => setIncludeHolidays(event.target.checked)} />}
        />
        {unsaved ? (
          <Typography variant="body2" color="error.main">
            {targetYear}년에 저장하지 않은 변경이 있습니다. 먼저 저장해 주세요.
          </Typography>
        ) : null}
        {checked && existing.exists ? (
          <Typography variant="body2" color="warning.main">
            {targetYear}년 업무일을 다시 만듭니다. 직접 수정한 날짜와 메모도 초기화됩니다.
          </Typography>
        ) : null}
      </Stack>
      {confirmDialog}
    </CommonDialog>
  );
}

import { Button, MenuItem, Stack, TextField } from '@mui/material';
import { useState } from 'react';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import type { WorkdayItem, WorkdayType } from '../types/workday.types';
import { WORKDAY_TYPES } from '../utils/workdayRules';

type Props = {
  item: WorkdayItem;
  typeNames: Record<WorkdayType, string>;
  readOnly: boolean;
  onApply: (item: WorkdayItem) => void;
  onClose: () => void;
};

/** 확인은 화면의 값만 바꾼다. 서버 반영은 상단 저장 버튼으로 한다. */
export function WorkdayEditDialog({ item, typeNames, readOnly, onApply, onClose }: Props) {
  const [draft, setDraft] = useState(item);
  const changed = draft.dayType !== item.dayType || draft.dayName !== item.dayName || draft.memo !== item.memo;
  const textSlotProps = { htmlInput: { maxLength: 100 }, input: { readOnly } };

  return (
    <CommonDialog
      open
      onClose={onClose}
      title={`${item.workdayDate} 업무일`}
      size="xs"
      actions={(
        <>
          {readOnly ? null : (
            <Button
              variant="contained"
              onClick={() => { if (changed) onApply(draft); onClose(); }}
            >
              확인
            </Button>
          )}
          <Button onClick={onClose}>{readOnly ? '닫기' : '취소'}</Button>
        </>
      )}
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField
          select
          size="small"
          label="유형"
          value={draft.dayType}
          slotProps={{ input: { readOnly } }}
          onChange={(event) => setDraft({ ...draft, dayType: event.target.value as WorkdayType })}
        >
          {WORKDAY_TYPES.map((type) => <MenuItem key={type} value={type}>{typeNames[type]}</MenuItem>)}
        </TextField>
        <TextField
          size="small" label="휴일명" value={draft.dayName} slotProps={textSlotProps}
          onChange={(event) => setDraft({ ...draft, dayName: event.target.value })}
        />
        <TextField
          size="small" label="메모" value={draft.memo} slotProps={textSlotProps}
          onChange={(event) => setDraft({ ...draft, memo: event.target.value })}
        />
      </Stack>
    </CommonDialog>
  );
}

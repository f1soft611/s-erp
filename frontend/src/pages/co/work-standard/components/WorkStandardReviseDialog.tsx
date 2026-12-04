import { Alert, Box, Button, MenuItem, TextField } from '@mui/material';
import { useState } from 'react';
import { AppSaveButton } from '../../../../shared/components/AppSaveButton';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import type { F1GridOption } from '../../../../shared/components/f1-grid';
import { CHANGE_REASON_MAX_LENGTH } from '../services/workStandardRules';

export type WorkStandardReviseValues = { changeTypeCode: string; changeReason: string };

type Props = {
  open: boolean;
  /** 버전 갱신에서 고를 수 있는 변경구분. 신규등록(NEW)은 상위에서 제외한다. */
  options: F1GridOption[];
  pending: boolean;
  /** 버전 갱신 실패 문구. 대화상자 안에만 표시하고 입력값은 유지한다. */
  error: string;
  onConfirm: (values: WorkStandardReviseValues) => void;
  onClose: () => void;
};

const EMPTY_VALUES: WorkStandardReviseValues = { changeTypeCode: '', changeReason: '' };

/** 버전 갱신: 변경구분과 변경사유를 받아 현재 작업표준서 내용으로 새 Revision을 만든다. */
export function WorkStandardReviseDialog({ open, options, pending, error, onConfirm, onClose }: Props) {
  const [values, setValues] = useState<WorkStandardReviseValues>(EMPTY_VALUES);
  const [previousOpen, setPreviousOpen] = useState(open);

  // 새로 열 때마다 입력을 비운다. 실패로 열린 채 남아 있는 동안에는 입력을 유지한다.
  if (previousOpen !== open) {
    setPreviousOpen(open);
    if (open) setValues(EMPTY_VALUES);
  }

  const handleClose = () => {
    if (!pending) onClose();
  };

  return (
    <CommonDialog
      open={open}
      onClose={handleClose}
      title="버전 갱신"
      description="현재 화면의 작업표준서 내용으로 새 Revision을 만듭니다. 화면의 관리번호와 적용시작일로 새 버전을 만듭니다."
      size="sm"
      actions={
        <>
          <AppSaveButton
            variant="contained"
            saving={pending}
            disabled={pending || !values.changeTypeCode}
            onClick={() => onConfirm({ ...values, changeReason: values.changeReason.trim() })}
          >
            버전 갱신
          </AppSaveButton>
          <Button onClick={handleClose} disabled={pending}>
            취소
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <TextField
          select
          required
          size="small"
          label="변경구분"
          value={values.changeTypeCode}
          disabled={pending}
          onChange={(event) => setValues((current) => ({ ...current, changeTypeCode: event.target.value }))}
        >
          <MenuItem value="">
            <em>선택</em>
          </MenuItem>
          {options.map((option) => (
            <MenuItem key={String(option.value)} value={String(option.value)}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="변경사유"
          size="small"
          multiline
          minRows={3}
          value={values.changeReason}
          disabled={pending}
          helperText={`${values.changeReason.length}/${CHANGE_REASON_MAX_LENGTH}`}
          slotProps={{ htmlInput: { maxLength: CHANGE_REASON_MAX_LENGTH } }}
          onChange={(event) => setValues((current) => ({ ...current, changeReason: event.target.value }))}
        />
      </Box>
    </CommonDialog>
  );
}

import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { CommonDialog } from '../CommonDialog';
import {
  newDraftOption,
  newDraftQuestion,
  newPollDraft,
  POLL_LOCKED_MESSAGE,
  POLL_OPTION_MAX,
  POLL_OPTION_MAX_COUNT,
  POLL_OPTION_MIN_COUNT,
  POLL_QUESTION_MAX,
  POLL_QUESTION_TYPE_LABELS,
  POLL_SURVEY_QUESTION_MAX_COUNT,
  POLL_TITLE_MAX,
  POLL_TYPE_LABELS,
  toPollDateTimeInput,
  validatePollDraft,
} from './pollUtils';
import type { PollDraft, PollDraftOption, PollDraftQuestion, PollQuestionType, PollType } from './types';

export type PollEditorDialogProps = {
  open: boolean;
  /** 새로 만들 종류. `initial`이 있으면 그 종류를 쓴다. */
  pollType: PollType;
  /** 수정할 항목. 없으면 새로 만든다. */
  initial?: PollDraft | null;
  onClose: () => void;
  /** 검증을 통과한 결과. 호출한 쪽에서 목록에 반영하고 창을 닫는다. */
  onApply: (draft: PollDraft) => void;
};

type OptionsEditorProps = {
  options: PollDraftOption[];
  disabled: boolean;
  labelPrefix?: string;
  onChange: (options: PollDraftOption[]) => void;
};

function OptionsEditor({ options, disabled, labelPrefix = '', onChange }: OptionsEditorProps) {
  return (
    <Stack spacing={1}>
      {options.map((option, index) => (
        <Stack key={option.key} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <TextField
            size="small"
            fullWidth
            label={`${labelPrefix}선택지 ${index + 1}`}
            value={option.optionText}
            disabled={disabled}
            slotProps={{ htmlInput: { maxLength: POLL_OPTION_MAX } }}
            onChange={(event) =>
              onChange(options.map((item) => (item.key === option.key ? { ...item, optionText: event.target.value } : item)))
            }
          />
          <IconButton
            size="small"
            aria-label={`${labelPrefix}선택지 ${index + 1} 삭제`}
            disabled={disabled || options.length <= POLL_OPTION_MIN_COUNT}
            onClick={() => onChange(options.filter((item) => item.key !== option.key))}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Stack>
      ))}
      <Box>
        <Button
          size="small"
          startIcon={<AddIcon />}
          disabled={disabled || options.length >= POLL_OPTION_MAX_COUNT}
          onClick={() => onChange([...options, newDraftOption()])}
        >
          {labelPrefix}선택지 추가
        </Button>
      </Box>
    </Stack>
  );
}

type SurveyQuestionEditorProps = {
  question: PollDraftQuestion;
  index: number;
  count: number;
  disabled: boolean;
  onChange: (question: PollDraftQuestion) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
};

function SurveyQuestionEditor({ question, index, count, disabled, onChange, onMove, onRemove }: SurveyQuestionEditorProps) {
  const label = `${index + 1}번 문항`;
  const changeType = (questionType: PollQuestionType) => {
    const options =
      questionType === 'TEXT'
        ? []
        : question.options.length >= POLL_OPTION_MIN_COUNT
          ? question.options
          : [...question.options, newDraftOption(), newDraftOption()].slice(0, POLL_OPTION_MIN_COUNT);
    onChange({ ...question, questionType, options });
  };
  return (
    <Box
      component="fieldset"
      sx={{ m: 0, p: 1.5, minWidth: 0, border: 1, borderColor: 'divider', borderRadius: 1, display: 'grid', gap: 1.5 }}
    >
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <Typography component="legend" variant="subtitle2" sx={{ flex: 1, float: 'left', p: 0 }}>
          {label}
        </Typography>
        <IconButton size="small" aria-label={`${label} 위로`} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
          <ArrowUpwardIcon fontSize="small" />
        </IconButton>
        <IconButton
          size="small"
          aria-label={`${label} 아래로`}
          disabled={disabled || index === count - 1}
          onClick={() => onMove(1)}
        >
          <ArrowDownwardIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" aria-label={`${label} 삭제`} disabled={disabled || count <= 1} onClick={onRemove}>
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
        <TextField
          select
          size="small"
          label={`${label} 종류`}
          value={question.questionType}
          disabled={disabled}
          onChange={(event) => changeType(event.target.value as PollQuestionType)}
          sx={{ minWidth: 140 }}
        >
          {(Object.keys(POLL_QUESTION_TYPE_LABELS) as PollQuestionType[]).map((type) => (
            <MenuItem key={type} value={type}>
              {POLL_QUESTION_TYPE_LABELS[type]}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              checked={question.requiredYn === 'Y'}
              disabled={disabled}
              onChange={(event) => onChange({ ...question, requiredYn: event.target.checked ? 'Y' : 'N' })}
            />
          }
          label="필수"
        />
      </Stack>
      <TextField
        size="small"
        fullWidth
        multiline
        label={`${label} 내용`}
        value={question.questionText}
        disabled={disabled}
        slotProps={{ htmlInput: { maxLength: POLL_QUESTION_MAX } }}
        onChange={(event) => onChange({ ...question, questionText: event.target.value })}
      />
      {question.questionType !== 'TEXT' ? (
        <OptionsEditor
          options={question.options}
          disabled={disabled}
          labelPrefix={`${index + 1}번 `}
          onChange={(options) => onChange({ ...question, options })}
        />
      ) : null}
    </Box>
  );
}

/** 투표·설문 편집 창(사양 8.1). 입력 오류는 창 안 `Alert`로 표시하고, 응답이 있는 항목은 종료일시만 바꿀 수 있다. */
export function PollEditorDialog({ open, pollType, initial, onClose, onApply }: PollEditorDialogProps) {
  const [form, setForm] = useState<PollDraft>(() => initial ?? newPollDraft(pollType));
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setForm(initial ?? newPollDraft(pollType));
    setErrors([]);
  }, [open, initial, pollType]);

  const type = form.pollType;
  const typeLabel = POLL_TYPE_LABELS[type];
  const isEdit = Boolean(initial);
  const locked = form.locked;
  const question = form.questions[0];

  const setQuestions = (questions: PollDraftQuestion[]) => setForm((current) => ({ ...current, questions }));
  const updateQuestion = (next: PollDraftQuestion) =>
    setQuestions(form.questions.map((item) => (item.key === next.key ? next : item)));
  const moveQuestion = (index: number, offset: -1 | 1) => {
    const next = [...form.questions];
    const [moved] = next.splice(index, 1);
    next.splice(index + offset, 0, moved);
    setQuestions(next);
  };

  const apply = () => {
    const found = validatePollDraft(form, { initialEndAt: initial?.endAt ?? null });
    if (found.length) {
      setErrors(found);
      return;
    }
    onApply({ ...form, title: form.title.trim() });
  };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      size="sm"
      title={`${typeLabel} ${isEdit ? '수정' : '추가'}`}
      description="본문 아래에 카드로 표시됩니다."
      actions={
        <>
          <Button variant="contained" onClick={apply}>
            {isEdit ? '적용' : '추가'}
          </Button>
          <Button variant="outlined" onClick={onClose}>
            취소
          </Button>
        </>
      }
    >
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        {errors.length ? (
          <Alert severity="error" role="alert">
            {errors.length === 1 ? (
              errors[0]
            ) : (
              <Box component="ul" sx={{ m: 0, pl: 2 }}>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </Box>
            )}
          </Alert>
        ) : null}
        {locked ? (
          <Alert severity="info">
            {POLL_LOCKED_MESSAGE} (응답 {form.respondentCount}명)
          </Alert>
        ) : null}
        <TextField
          size="small"
          fullWidth
          required
          multiline={type === 'VOTE'}
          label={type === 'VOTE' ? '질문' : '제목'}
          value={form.title}
          disabled={locked}
          slotProps={{ htmlInput: { maxLength: POLL_TITLE_MAX } }}
          onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
        />
        {type === 'VOTE' && question ? (
          <>
            <OptionsEditor
              options={question.options}
              disabled={locked}
              onChange={(options) => updateQuestion({ ...question, options })}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={question.questionType === 'MULTIPLE'}
                  disabled={locked}
                  onChange={(event) =>
                    updateQuestion({ ...question, questionType: event.target.checked ? 'MULTIPLE' : 'SINGLE' })
                  }
                />
              }
              label="복수 선택 허용"
            />
          </>
        ) : null}
        {type === 'SURVEY' ? (
          <Stack spacing={1.5}>
            {form.questions.map((item, index) => (
              <SurveyQuestionEditor
                key={item.key}
                question={item}
                index={index}
                count={form.questions.length}
                disabled={locked}
                onChange={updateQuestion}
                onMove={(offset) => moveQuestion(index, offset)}
                onRemove={() => setQuestions(form.questions.filter((questionItem) => questionItem.key !== item.key))}
              />
            ))}
            <Box>
              <Button
                size="small"
                startIcon={<AddIcon />}
                disabled={locked || form.questions.length >= POLL_SURVEY_QUESTION_MAX_COUNT}
                onClick={() => setQuestions([...form.questions, newDraftQuestion('SINGLE')])}
              >
                문항 추가
              </Button>
            </Box>
          </Stack>
        ) : null}
        <TextField
          size="small"
          fullWidth
          required
          type="datetime-local"
          label="종료일시"
          value={form.endAt}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: toPollDateTimeInput(new Date()) } }}
          onChange={(event) => setForm((current) => ({ ...current, endAt: event.target.value }))}
        />
        <Box>
          <FormLabel id="poll-anonymous-label" sx={{ typography: 'subtitle2', color: 'text.primary' }}>
            공개 방식
          </FormLabel>
          <RadioGroup
            aria-labelledby="poll-anonymous-label"
            value={form.anonymousYn}
            onChange={(event) =>
              setForm((current) => ({ ...current, anonymousYn: event.target.value === 'Y' ? 'Y' : 'N' }))
            }
          >
            <FormControlLabel
              value="N"
              disabled={locked}
              control={<Radio size="small" />}
              label={type === 'VOTE' ? '기명 · 누가 무엇을 골랐는지 공개' : '기명 · 작성자가 응답자별 답변을 확인'}
            />
            <FormControlLabel
              value="Y"
              disabled={locked}
              control={<Radio size="small" />}
              label={type === 'VOTE' ? '익명 · 인원과 결과만 공개' : '익명 · 응답자 이름 없이 결과만 확인'}
            />
          </RadioGroup>
        </Box>
        <Typography variant="body2" color="text.secondary">
          종료일시가 지나면 응답할 수 없고 결과만 볼 수 있습니다.
        </Typography>
      </Stack>
    </CommonDialog>
  );
}

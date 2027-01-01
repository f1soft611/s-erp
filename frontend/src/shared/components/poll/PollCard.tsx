import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useNotification } from '../../context/notification';
import { respondPoll } from './poll.service';
import { PollResultBars } from './PollResultBars';
import { formatPollDeadline, getErrorMessage, POLL_TEXT_ANSWER_MAX, POLL_TYPE_LABELS } from './pollUtils';
import type { PollAnswer, PollQuestionVO, PollVO } from './types';

export type PollCardProps = {
  poll: PollVO;
  /** 응답 저장 뒤 서버가 돌려준 최신 투표·설문 */
  onChange: (poll: PollVO) => void;
};

type Selection = Record<number, { optionIds: number[]; answerText: string }>;

export const POLL_AWAITING_MESSAGE = '결재신청 후 응답할 수 있습니다.';

function selectionFromMine(poll: PollVO): Selection {
  const selection: Selection = {};
  poll.questions.forEach((question) => {
    const mine = poll.myAnswers.find((answer) => answer.questionId === question.questionId);
    selection[question.questionId] = { optionIds: mine?.optionIds ?? [], answerText: mine?.answerText ?? '' };
  });
  return selection;
}

function myOptionIds(poll: PollVO, questionId: number): number[] {
  return poll.myAnswers.find((answer) => answer.questionId === questionId)?.optionIds ?? [];
}

function privacyNote(poll: PollVO): string {
  if (poll.anonymousYn === 'Y') return '익명 · 누가 응답했는지 작성자를 포함해 아무도 볼 수 없습니다.';
  return poll.pollType === 'VOTE'
    ? '기명 · 참여자는 선택지별 투표자 이름을 볼 수 있습니다.'
    : '기명 · 작성자는 응답자별 답변을 볼 수 있습니다.';
}

type QuestionInputProps = {
  question: PollQuestionVO;
  value: Selection[number];
  readOnly: boolean;
  showLegend: boolean;
  onChange: (value: Selection[number]) => void;
};

function QuestionInput({ question, value, readOnly, showLegend, onChange }: QuestionInputProps) {
  const legend = `${question.questionText}${question.requiredYn === 'Y' && showLegend ? ' *' : ''}`;
  const optionLabel = (text: string) => <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{text}</Typography>;
  return (
    <FormControl component="fieldset" disabled={readOnly} sx={{ minWidth: 0, width: '100%' }}>
      <FormLabel
        component="legend"
        sx={showLegend ? { mb: 0.5, fontWeight: 700, color: 'text.primary', overflowWrap: 'anywhere' } : { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {legend}
      </FormLabel>
      {question.questionType === 'TEXT' ? (
        <TextField
          size="small"
          fullWidth
          multiline
          minRows={2}
          value={value.answerText}
          placeholder="답변을 입력하세요."
          slotProps={{ htmlInput: { maxLength: POLL_TEXT_ANSWER_MAX, 'aria-label': question.questionText } }}
          onChange={(event) => onChange({ ...value, answerText: event.target.value })}
        />
      ) : question.questionType === 'SINGLE' ? (
        <RadioGroup
          value={value.optionIds[0] !== undefined ? String(value.optionIds[0]) : ''}
          onChange={(event) => onChange({ ...value, optionIds: [Number(event.target.value)] })}
        >
          {question.options.map((option) => (
            <FormControlLabel
              key={option.optionId}
              value={String(option.optionId)}
              control={<Radio size="small" />}
              label={optionLabel(option.optionText)}
              sx={{ mr: 0, alignItems: 'flex-start', '& .MuiRadio-root': { pt: 0.5 } }}
            />
          ))}
        </RadioGroup>
      ) : (
        <FormGroup>
          {question.options.map((option) => (
            <FormControlLabel
              key={option.optionId}
              control={
                <Checkbox
                  size="small"
                  checked={value.optionIds.includes(option.optionId)}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      optionIds: event.target.checked
                        ? [...value.optionIds, option.optionId]
                        : value.optionIds.filter((id) => id !== option.optionId),
                    })
                  }
                />
              }
              label={optionLabel(option.optionText)}
              sx={{ mr: 0, alignItems: 'flex-start', '& .MuiCheckbox-root': { pt: 0.5 } }}
            />
          ))}
        </FormGroup>
      )}
    </FormControl>
  );
}

function SurveyResults({ poll }: { poll: PollVO }) {
  return (
    <Stack spacing={1.5} data-testid="poll-survey-results">
      {poll.questions.map((question, index) => (
        <Box key={question.questionId} sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5, overflowWrap: 'anywhere' }}>
            {index + 1}. {question.questionText}
          </Typography>
          {question.questionType === 'TEXT' ? (
            question.textAnswers?.length ? (
              <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>
                {question.textAnswers.map((answer, answerIndex) => (
                  <Typography key={answerIndex} component="li" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {answer.respondentName ? `${answer.respondentName}: ` : ''}
                    {answer.answerText}
                  </Typography>
                ))}
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                답변이 없습니다.
              </Typography>
            )
          ) : (
            <PollResultBars
              question={question}
              respondentCount={poll.respondentCount}
              myOptionIds={myOptionIds(poll, question.questionId)}
              showVoters={poll.anonymousYn === 'N'}
              unit="명"
            />
          )}
        </Box>
      ))}
    </Stack>
  );
}

/** 상세 화면의 투표·설문 카드(사양 8.2). 응답·재응답·결과 보기를 제공하고 실패는 카드 안 `Alert`로 보인다. */
export function PollCard({ poll, onChange }: PollCardProps) {
  const { showSuccess } = useNotification();
  const [selection, setSelection] = useState<Selection>(() => selectionFromMine(poll));
  const [editing, setEditing] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [showSurveyResults, setShowSurveyResults] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelection(selectionFromMine(poll));
  }, [poll]);

  const isVote = poll.pollType === 'VOTE';
  const hasMine = Boolean(poll.myRespondedAt) || poll.myAnswers.length > 0;
  const awaiting = !poll.ended && !poll.canRespond;
  const answering = poll.canRespond && !poll.ended && (!hasMine || editing);
  const voteQuestion = poll.questions[0];
  const showVoteBars = isVote && !awaiting && (poll.ended || (hasMine && !editing) || peeking);

  const submit = async () => {
    const answers: PollAnswer[] = [];
    for (const question of poll.questions) {
      const value = selection[question.questionId] ?? { optionIds: [], answerText: '' };
      const text = value.answerText.trim();
      const answered = question.questionType === 'TEXT' ? text.length > 0 : value.optionIds.length > 0;
      if (!answered && question.requiredYn === 'Y') {
        setError(isVote ? '선택지를 골라 주세요.' : '필수 문항에 응답해 주세요.');
        return;
      }
      if (text.length > POLL_TEXT_ANSWER_MAX) {
        setError(`주관식 답변은 ${POLL_TEXT_ANSWER_MAX}자 이하로 입력해 주세요.`);
        return;
      }
      if (answered) {
        answers.push({
          questionId: question.questionId,
          optionIds: question.questionType === 'TEXT' ? [] : value.optionIds,
          answerText: question.questionType === 'TEXT' ? text : null,
        });
      }
    }
    if (!answers.length) {
      setError(isVote ? '선택지를 골라 주세요.' : '하나 이상의 문항에 응답해 주세요.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await respondPoll(poll.pollId, answers);
      setEditing(false);
      setPeeking(false);
      onChange(result.poll);
      showSuccess(result.message || (isVote ? '투표가 저장되었습니다.' : '설문 응답이 저장되었습니다.'));
    } catch (cause) {
      setError(getErrorMessage(cause, '응답을 저장하지 못했습니다.'));
    } finally {
      setSubmitting(false);
    }
  };

  const count = poll.respondentCount;
  let status = '';
  if (awaiting) status = POLL_AWAITING_MESSAGE;
  else if (isVote && poll.ended) status = `투표가 종료되었습니다. 최종 결과 · 참여 ${count}명`;
  else if (isVote && showVoteBars && hasMine) status = `투표 완료 · 현재 참여 ${count}명 · 종료 전까지 변경할 수 있습니다.`;
  else if (isVote && peeking) status = `현재 결과 · 참여 ${count}명 · 아직 투표하지 않았습니다.`;
  else if (isVote && editing) status = '다른 선택지를 고른 뒤 변경 저장을 누르세요.';
  else if (!isVote && poll.ended) {
    status = hasMine ? '설문이 종료되었습니다. 제출한 응답이 최종 반영되었습니다.' : '설문이 종료되어 응답할 수 없습니다.';
  } else if (!isVote && hasMine && !editing) status = '설문 제출 완료 · 종료 전까지 응답을 수정할 수 있습니다.';

  const cancelEdit = () => {
    setEditing(false);
    setError('');
    setSelection(selectionFromMine(poll));
  };

  return (
    <Box
      component="section"
      aria-label={`${POLL_TYPE_LABELS[poll.pollType]} ${poll.title}`}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, display: 'grid', gap: 1.25, minWidth: 0 }}
    >
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Chip
          size="small"
          color="primary"
          variant="outlined"
          label={`${POLL_TYPE_LABELS[poll.pollType]} · ${poll.anonymousYn === 'Y' ? '익명' : '기명'}`}
        />
        <Typography variant="body2" color={poll.ended ? 'text.disabled' : 'text.secondary'}>
          {formatPollDeadline(poll.endAt, poll.ended)}
        </Typography>
      </Stack>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
        {poll.title}
      </Typography>

      {isVote && voteQuestion ? (
        showVoteBars ? (
          <PollResultBars
            question={voteQuestion}
            respondentCount={poll.respondentCount}
            myOptionIds={myOptionIds(poll, voteQuestion.questionId)}
            showVoters={poll.anonymousYn === 'N'}
            unit="표"
          />
        ) : (
          <QuestionInput
            question={voteQuestion}
            value={selection[voteQuestion.questionId] ?? { optionIds: [], answerText: '' }}
            readOnly={!answering || submitting}
            showLegend={false}
            onChange={(value) => setSelection((current) => ({ ...current, [voteQuestion.questionId]: value }))}
          />
        )
      ) : null}

      {!isVote ? (
        <Stack spacing={1.5}>
          {poll.questions.map((question, index) => (
            <QuestionInput
              key={question.questionId}
              question={{ ...question, questionText: `${index + 1}. ${question.questionText}` }}
              value={selection[question.questionId] ?? { optionIds: [], answerText: '' }}
              readOnly={!answering || submitting}
              showLegend
              onChange={(value) => setSelection((current) => ({ ...current, [question.questionId]: value }))}
            />
          ))}
        </Stack>
      ) : null}

      <Typography variant="caption" color="text.secondary">
        {privacyNote(poll)}
      </Typography>

      {error ? (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      ) : null}

      {status ? (
        <Typography variant="body2" role="status" color={hasMine && !poll.ended ? 'success.main' : 'text.secondary'} sx={{ fontWeight: 600 }}>
          {status}
        </Typography>
      ) : null}

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {answering && !(isVote && peeking) ? (
          <>
            <Button variant="contained" size="small" disabled={submitting} onClick={() => void submit()}>
              {isVote ? (editing ? '변경 저장' : '투표하기') : editing ? '수정 제출' : '설문 제출'}
            </Button>
            {editing ? (
              <Button variant="outlined" size="small" disabled={submitting} onClick={cancelEdit}>
                취소
              </Button>
            ) : isVote ? (
              <Button variant="outlined" size="small" onClick={() => setPeeking(true)}>
                현재 결과 보기
              </Button>
            ) : null}
          </>
        ) : null}
        {isVote && peeking && answering ? (
          <Button variant="contained" size="small" onClick={() => setPeeking(false)}>
            투표하러 가기
          </Button>
        ) : null}
        {hasMine && !editing && poll.canRespond && !poll.ended ? (
          <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
            {isVote ? '다시 투표' : '응답 수정'}
          </Button>
        ) : null}
        {!isVote && poll.creator && poll.resultVisible ? (
          <Button variant="outlined" size="small" onClick={() => setShowSurveyResults((current) => !current)}>
            {showSurveyResults ? '결과 닫기' : `결과 보기 (응답 ${count}명)`}
          </Button>
        ) : null}
      </Stack>

      {!isVote && showSurveyResults && poll.creator && poll.resultVisible ? <SurveyResults poll={poll} /> : null}
    </Box>
  );
}

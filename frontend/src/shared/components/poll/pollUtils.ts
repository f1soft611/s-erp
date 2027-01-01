import type {
  PollDraft,
  PollDraftOption,
  PollDraftQuestion,
  PollQuestionType,
  PollSaveVO,
  PollType,
  PollVO,
} from './types';

export const POLL_MAX_PER_OWNER = 10;
export const POLL_TITLE_MAX = 200;
export const POLL_QUESTION_MAX = 300;
export const POLL_OPTION_MAX = 100;
export const POLL_OPTION_MIN_COUNT = 2;
export const POLL_OPTION_MAX_COUNT = 20;
export const POLL_SURVEY_QUESTION_MAX_COUNT = 30;
export const POLL_TEXT_ANSWER_MAX = 1000;

export const POLL_TYPE_LABELS: Record<PollType, string> = { VOTE: '투표', SURVEY: '설문' };
export const POLL_QUESTION_TYPE_LABELS: Record<PollQuestionType, string> = {
  SINGLE: '단일 선택',
  MULTIPLE: '복수 선택',
  TEXT: '주관식',
};
export const POLL_LOCKED_MESSAGE = '응답이 있는 투표·설문은 종료일시만 변경할 수 있습니다.';

let keySeed = 0;
export const nextPollKey = (prefix: string) => {
  keySeed += 1;
  return `${prefix}-${keySeed}`;
};

const pad = (value: number) => String(value).padStart(2, '0');

export function toPollDateTimeInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 기본 종료일시: 7일 뒤 18:00 */
export function defaultPollEndAt(now: Date = new Date()): string {
  const date = new Date(now);
  date.setDate(date.getDate() + 7);
  date.setHours(18, 0, 0, 0);
  return toPollDateTimeInput(date);
}

export function parsePollDateTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const date = new Date(y, mo - 1, d, h, mi, 0, 0);
  return date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
}

export const formatPollDateTime = (value: string) => value.replace('T', ' ');

/** `D-n · YYYY-MM-DD HH:mm 마감` 또는 `종료됨`. 마감 당일은 `오늘`. */
export function formatPollDeadline(endAt: string, ended: boolean, now: Date = new Date()): string {
  const end = parsePollDateTime(endAt);
  if (ended || !end || end.getTime() <= now.getTime()) return `종료됨 · ${formatPollDateTime(endAt)}`;
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(end) - startOfDay(now)) / 86400000);
  return `${days > 0 ? `D-${days}` : '오늘'} · ${formatPollDateTime(endAt)} 마감`;
}

export const newDraftOption = (optionText = ''): PollDraftOption => ({ key: nextPollKey('option'), optionText });

export function newDraftQuestion(questionType: PollQuestionType = 'SINGLE'): PollDraftQuestion {
  return {
    key: nextPollKey('question'),
    questionType,
    questionText: '',
    requiredYn: 'Y',
    options: questionType === 'TEXT' ? [] : [newDraftOption(), newDraftOption()],
  };
}

export function newPollDraft(pollType: PollType, now: Date = new Date()): PollDraft {
  return {
    key: nextPollKey('poll'),
    pollId: null,
    pollType,
    title: '',
    anonymousYn: 'N',
    endAt: defaultPollEndAt(now),
    questions: [newDraftQuestion('SINGLE')],
    locked: false,
    respondentCount: 0,
  };
}

export function pollToDraft(poll: PollVO): PollDraft {
  return {
    key: `poll-${poll.pollId}`,
    pollId: poll.pollId,
    pollType: poll.pollType,
    title: poll.title,
    anonymousYn: poll.anonymousYn,
    endAt: poll.endAt,
    questions: poll.questions.map((question) => ({
      key: `question-${question.questionId}`,
      questionType: question.questionType,
      questionText: question.questionText,
      requiredYn: question.requiredYn,
      options: question.options.map((option) => ({ key: `option-${option.optionId}`, optionText: option.optionText })),
    })),
    locked: poll.locked,
    respondentCount: poll.respondentCount,
  };
}

/** 저장 요청 형식. 투표는 질문을 제목과 문항 내용에 함께 쓴다. */
export function draftToSaveVO(draft: PollDraft): PollSaveVO {
  const title = draft.title.trim();
  return {
    pollId: draft.pollId,
    pollType: draft.pollType,
    title,
    anonymousYn: draft.anonymousYn,
    endAt: draft.endAt,
    questions: draft.questions.map((question) => ({
      questionType: question.questionType,
      questionText: draft.pollType === 'VOTE' ? title : question.questionText.trim(),
      requiredYn: draft.pollType === 'VOTE' ? 'Y' : question.requiredYn,
      options:
        question.questionType === 'TEXT'
          ? []
          : question.options.map((option) => ({ optionText: option.optionText.trim() })),
    })),
  };
}

type ValidateOptions = { now?: Date; initialEndAt?: string | null };

/** 편집 창 입력 검증. 오류 문구 목록을 돌려준다(없으면 빈 배열). */
export function validatePollDraft(draft: PollDraft, options: ValidateOptions = {}): string[] {
  const errors: string[] = [];
  const now = options.now ?? new Date();
  const titleLabel = draft.pollType === 'VOTE' ? '질문' : '제목';
  const title = draft.title.trim();
  if (draft.locked) {
    /* 응답이 있는 항목은 정의를 바꿀 수 없으므로 종료일시만 검증한다. */
  } else if (!title) errors.push(`${titleLabel}을 입력해 주세요.`);
  else if (title.length > POLL_TITLE_MAX) errors.push(`${titleLabel}은 ${POLL_TITLE_MAX}자 이하로 입력해 주세요.`);

  if (!draft.endAt) {
    errors.push('종료일시를 입력해 주세요.');
  } else {
    const end = parsePollDateTime(draft.endAt);
    const changed = options.initialEndAt === undefined || options.initialEndAt === null
      || draft.endAt !== options.initialEndAt;
    const nowMinute = Math.floor(now.getTime() / 60000) * 60000;
    if (!end) errors.push('종료일시 형식이 올바르지 않습니다.');
    else if (changed && end.getTime() <= nowMinute) errors.push('종료일시는 현재 이후여야 합니다.');
  }
  if (draft.locked) return errors;

  if (draft.pollType === 'VOTE' && draft.questions.length !== 1) errors.push('투표 문항이 올바르지 않습니다.');
  if (draft.pollType === 'SURVEY') {
    if (draft.questions.length < 1) errors.push('문항을 1개 이상 추가해 주세요.');
    if (draft.questions.length > POLL_SURVEY_QUESTION_MAX_COUNT) {
      errors.push(`문항은 ${POLL_SURVEY_QUESTION_MAX_COUNT}개 이하로 추가해 주세요.`);
    }
  }
  draft.questions.forEach((question, index) => {
    const label = draft.pollType === 'VOTE' ? '' : `${index + 1}번 문항: `;
    if (draft.pollType === 'SURVEY') {
      const text = question.questionText.trim();
      if (!text) errors.push(`${label}문항 내용을 입력해 주세요.`);
      else if (text.length > POLL_QUESTION_MAX) errors.push(`${label}문항 내용은 ${POLL_QUESTION_MAX}자 이하로 입력해 주세요.`);
    }
    if (question.questionType === 'TEXT') return;
    const texts = question.options.map((option) => option.optionText.trim());
    if (texts.length < POLL_OPTION_MIN_COUNT || texts.length > POLL_OPTION_MAX_COUNT) {
      errors.push(`${label}선택지는 ${POLL_OPTION_MIN_COUNT}~${POLL_OPTION_MAX_COUNT}개여야 합니다.`);
    }
    if (texts.some((text) => !text)) errors.push(`${label}비어 있는 선택지를 입력하거나 삭제해 주세요.`);
    if (texts.some((text) => text.length > POLL_OPTION_MAX)) {
      errors.push(`${label}선택지는 ${POLL_OPTION_MAX}자 이하로 입력해 주세요.`);
    }
    if (new Set(texts.filter(Boolean)).size !== texts.filter(Boolean).length) {
      errors.push(`${label}같은 선택지가 있습니다.`);
    }
  });
  return errors;
}

/** 작성 창 카드 요약: 투표는 선택지, 설문은 문항 수 */
export function summarizePollDraft(draft: PollDraft): string {
  if (draft.pollType === 'VOTE') {
    const question = draft.questions[0];
    const options = (question?.options ?? []).map((option) => option.optionText.trim()).filter(Boolean);
    const multiple = question?.questionType === 'MULTIPLE' ? '복수 선택 · ' : '';
    return `${multiple}${options.join(' · ')}`;
  }
  return `문항 ${draft.questions.length}개`;
}

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** 작성 창 동기화 실패 문구(사양 8.1) */
export function formatPollSyncError(error: unknown, subject = '문서는'): string {
  return `${subject} 저장되었지만 투표·설문을 저장하지 못했습니다. (${getErrorMessage(error, '알 수 없는 오류')})`;
}

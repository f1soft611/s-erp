import { apiGet, apiPut } from '../../services/apiClient';
import type {
  PollAnswer,
  PollOptionVO,
  PollOwnerType,
  PollQuestionType,
  PollQuestionVO,
  PollSaveVO,
  PollTextAnswerVO,
  PollVO,
  PollYn,
} from './types';

const BASE_PATH = '/api/v1/groupware/polls';
/** 서버 묶음 조회 한도(대상 ID 1~50개) */
export const POLL_OWNER_CHUNK = 50;

type Raw = Record<string, unknown>;

const asRecord = (value: unknown): Raw => (value && typeof value === 'object' ? (value as Raw) : {});
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const asNullableNumber = (value: unknown): number | null =>
  value === null || value === undefined || value === '' ? null : asNumber(value);
const asText = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const asYn = (value: unknown): PollYn => (value === 'Y' || value === true ? 'Y' : 'N');

/** 서버의 `YYYY-MM-DD HH:mm:ss`, `YYYY-MM-DDTHH:mm:ss` 등을 화면 형식 `YYYY-MM-DDTHH:mm`로 맞춘다. */
export function normalizePollDateTime(value: unknown): string {
  const text = asText(value).trim().replace(' ', 'T');
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(text);
  return match ? `${match[1]}T${match[2]}` : text;
}

function voterName(value: unknown): string {
  if (typeof value === 'string') return value;
  const record = asRecord(value);
  return asText(record.userName ?? record.name ?? record.employeeName ?? record.displayName);
}

function normalizeOption(value: unknown): PollOptionVO {
  const raw = asRecord(value);
  return {
    optionId: asNumber(raw.optionId),
    optionOrder: asNumber(raw.optionOrder),
    optionText: asText(raw.optionText),
    voteCount: asNullableNumber(raw.voteCount),
    voters: Array.isArray(raw.voters) ? raw.voters.map(voterName).filter(Boolean) : null,
  };
}

function normalizeTextAnswer(value: unknown): PollTextAnswerVO {
  if (typeof value === 'string') return { answerText: value, respondentName: null };
  const raw = asRecord(value);
  const name = raw.respondentName ?? raw.userName ?? raw.name;
  return { answerText: asText(raw.answerText), respondentName: name ? asText(name) : null };
}

function normalizeQuestion(value: unknown): PollQuestionVO {
  const raw = asRecord(value);
  const type = asText(raw.questionType);
  return {
    questionId: asNumber(raw.questionId),
    questionOrder: asNumber(raw.questionOrder),
    questionType: (['SINGLE', 'MULTIPLE', 'TEXT'].includes(type) ? type : 'SINGLE') as PollQuestionType,
    questionText: asText(raw.questionText),
    requiredYn: asYn(raw.requiredYn),
    options: asArray(raw.options).map(normalizeOption).sort((a, b) => a.optionOrder - b.optionOrder),
    textAnswers: Array.isArray(raw.textAnswers) ? raw.textAnswers.map(normalizeTextAnswer) : null,
  };
}

/** 내 응답은 문항별 1건(`optionIds`) 또는 선택지별 행(`optionId`) 어느 쪽이든 문항별로 묶는다. */
function normalizeMyAnswers(value: unknown): PollAnswer[] {
  const byQuestion = new Map<number, PollAnswer>();
  asArray(value).forEach((item) => {
    const raw = asRecord(item);
    const questionId = asNumber(raw.questionId);
    const answer = byQuestion.get(questionId) ?? { questionId, optionIds: [], answerText: null };
    asArray(raw.optionIds).forEach((id) => answer.optionIds.push(asNumber(id)));
    if (raw.optionId !== null && raw.optionId !== undefined) answer.optionIds.push(asNumber(raw.optionId));
    if (raw.answerText !== null && raw.answerText !== undefined && raw.answerText !== '') {
      answer.answerText = asText(raw.answerText);
    }
    byQuestion.set(questionId, answer);
  });
  return Array.from(byQuestion.values());
}

export function normalizePoll(value: unknown): PollVO {
  const raw = asRecord(value);
  return {
    pollId: asNumber(raw.pollId),
    ownerType: asText(raw.ownerType) as PollOwnerType,
    ownerId: asNumber(raw.ownerId),
    pollType: raw.pollType === 'SURVEY' ? 'SURVEY' : 'VOTE',
    title: asText(raw.title),
    anonymousYn: asYn(raw.anonymousYn),
    endAt: normalizePollDateTime(raw.endAt),
    ended: Boolean(raw.ended),
    canRespond: Boolean(raw.canRespond),
    creator: Boolean(raw.creator),
    locked: Boolean(raw.locked),
    resultVisible: Boolean(raw.resultVisible),
    respondentCount: asNumber(raw.respondentCount),
    questions: asArray(raw.questions).map(normalizeQuestion).sort((a, b) => a.questionOrder - b.questionOrder),
    myAnswers: normalizeMyAnswers(raw.myAnswers),
    myRespondedAt: raw.myRespondedAt ? asText(raw.myRespondedAt) : null,
  };
}

function validOwnerIds(ownerIds: number[]): number[] {
  return Array.from(new Set(ownerIds.filter((id) => Number.isSafeInteger(id) && id > 0)));
}

/** 여러 대상의 투표·설문을 묶어 조회한다. 50개씩 나눠 요청한다. */
export async function fetchPolls(ownerType: PollOwnerType, ownerIds: number[]): Promise<PollVO[]> {
  const ids = validOwnerIds(ownerIds);
  const chunks: number[][] = [];
  for (let start = 0; start < ids.length; start += POLL_OWNER_CHUNK) {
    chunks.push(ids.slice(start, start + POLL_OWNER_CHUNK));
  }
  const responses = await Promise.all(
    chunks.map((chunk) => {
      const query = new URLSearchParams({ ownerType, ownerIds: chunk.join(',') });
      return apiGet<{ resultList?: unknown[] }>(`${BASE_PATH}?${query.toString()}`);
    }),
  );
  return responses.flatMap((response) => asArray(response.resultList).map(normalizePoll));
}

/** 대상의 투표·설문 전체 목록을 저장한다. 목록에 없는 기존 항목은 서버가 삭제한다. */
export async function savePolls(
  ownerType: PollOwnerType,
  ownerId: number,
  polls: PollSaveVO[],
): Promise<PollVO[]> {
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0) {
    throw new Error('대상 번호가 올바르지 않습니다.');
  }
  const query = new URLSearchParams({ ownerType, ownerId: String(ownerId) });
  const response = await apiPut<{ resultList?: unknown[] }>(`${BASE_PATH}?${query.toString()}`, { polls });
  return asArray(response.resultList).map(normalizePoll);
}

/** 응답을 제출(또는 덮어쓰기)하고 최신 투표·설문과 서버 메시지를 돌려준다. */
export async function respondPoll(
  pollId: number,
  answers: PollAnswer[],
): Promise<{ poll: PollVO; message: string }> {
  const response = await apiPut<{ item?: unknown; message?: string }>(`${BASE_PATH}/${pollId}/response`, {
    answers,
  });
  return { poll: normalizePoll(response.item), message: asText(response.message) };
}

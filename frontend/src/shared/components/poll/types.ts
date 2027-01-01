/** 투표·설문이 붙는 글의 종류. 서버 `PollOwnerPolicy` 등록 대상과 같다(`WORKSPACE_POST`는 Works 글). */
export type PollOwnerType = 'DOCUMENT' | 'NOTICE' | 'WORKSPACE_POST';
export type PollType = 'VOTE' | 'SURVEY';
export type PollQuestionType = 'SINGLE' | 'MULTIPLE' | 'TEXT';
export type PollYn = 'Y' | 'N';

export type PollOptionVO = {
  optionId: number;
  optionOrder: number;
  optionText: string;
  /** 공개 규칙상 볼 수 없으면 null */
  voteCount: number | null;
  /** 기명이고 공개 대상일 때만 이름 목록, 아니면 null */
  voters: string[] | null;
};

export type PollTextAnswerVO = {
  answerText: string;
  /** 익명이면 null */
  respondentName: string | null;
};

export type PollQuestionVO = {
  questionId: number;
  questionOrder: number;
  questionType: PollQuestionType;
  questionText: string;
  requiredYn: PollYn;
  options: PollOptionVO[];
  /** 작성자에게만 내려오는 주관식 답변. 그 외 null */
  textAnswers: PollTextAnswerVO[] | null;
};

export type PollAnswer = {
  questionId: number;
  optionIds: number[];
  answerText: string | null;
};

export type PollVO = {
  pollId: number;
  ownerType: PollOwnerType;
  ownerId: number;
  pollType: PollType;
  title: string;
  anonymousYn: PollYn;
  /** `YYYY-MM-DDTHH:mm` */
  endAt: string;
  ended: boolean;
  canRespond: boolean;
  /** 현재 사용자가 작성자인지 */
  creator: boolean;
  /** 응답이 1건 이상이면 true. 종료일시만 바꿀 수 있다. */
  locked: boolean;
  resultVisible: boolean;
  respondentCount: number;
  questions: PollQuestionVO[];
  myAnswers: PollAnswer[];
  myRespondedAt: string | null;
};

export type PollOptionSaveVO = { optionText: string };

export type PollQuestionSaveVO = {
  questionType: PollQuestionType;
  questionText: string;
  requiredYn: PollYn;
  options: PollOptionSaveVO[];
};

export type PollSaveVO = {
  pollId: number | null;
  pollType: PollType;
  title: string;
  anonymousYn: PollYn;
  /** `YYYY-MM-DDTHH:mm` */
  endAt: string;
  questions: PollQuestionSaveVO[];
};

/** 작성 창에서 편집 중인 선택지. `key`는 화면 목록용이다. */
export type PollDraftOption = { key: string; optionText: string };

export type PollDraftQuestion = {
  key: string;
  questionType: PollQuestionType;
  questionText: string;
  requiredYn: PollYn;
  options: PollDraftOption[];
};

/** 작성 창의 투표·설문 한 건. 저장 전까지 화면에만 있다. */
export type PollDraft = {
  key: string;
  pollId: number | null;
  pollType: PollType;
  title: string;
  anonymousYn: PollYn;
  endAt: string;
  questions: PollDraftQuestion[];
  /** 응답이 있어 종료일시만 바꿀 수 있는 항목 */
  locked: boolean;
  respondentCount: number;
};

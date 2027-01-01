import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

import { NotificationContext } from '../src/shared/context/notification';
import {
  defaultPollEndAt,
  loadPollsForOwner,
  POLL_AWAITING_MESSAGE,
  PollCard,
  PollEditorDialog,
  PollSection,
  subscribePollsChanged,
  usePollDrafts,
  validatePollDraft,
} from '../src/shared/components/poll';
import type { PollDraft, PollVO } from '../src/shared/components/poll';
import { newPollDraft, toPollDateTimeInput } from '../src/shared/components/poll/pollUtils';

const future = toPollDateTimeInput(new Date(Date.now() + 3 * 86400000));
const past = toPollDateTimeInput(new Date(Date.now() - 86400000));

function votePoll(overrides: Partial<PollVO> = {}): PollVO {
  return {
    pollId: 10,
    ownerType: 'NOTICE',
    ownerId: 1,
    pollType: 'VOTE',
    title: '워크숍 날짜는?',
    anonymousYn: 'N',
    endAt: future,
    ended: false,
    canRespond: true,
    creator: false,
    locked: true,
    resultVisible: true,
    respondentCount: 5,
    questions: [
      {
        questionId: 100,
        questionOrder: 1,
        questionType: 'SINGLE',
        questionText: '워크숍 날짜는?',
        requiredYn: 'Y',
        options: [
          { optionId: 1, optionOrder: 1, optionText: '1월 20일', voteCount: 3, voters: ['김민수', '이서연', '박지훈'] },
          { optionId: 2, optionOrder: 2, optionText: '1월 22일', voteCount: 2, voters: ['최유진', '정하늘'] },
        ],
        textAnswers: null,
      },
    ],
    myAnswers: [],
    myRespondedAt: null,
    ...overrides,
  };
}

function surveyPoll(overrides: Partial<PollVO> = {}): PollVO {
  return {
    ...votePoll(),
    pollId: 20,
    pollType: 'SURVEY',
    title: '워크숍 설문',
    creator: true,
    questions: [
      {
        questionId: 200,
        questionOrder: 1,
        questionType: 'SINGLE',
        questionText: '선호 방식',
        requiredYn: 'Y',
        options: [
          { optionId: 21, optionOrder: 1, optionText: '실습', voteCount: 4, voters: ['김민수'] },
          { optionId: 22, optionOrder: 2, optionText: '강연', voteCount: 1, voters: ['이서연'] },
        ],
        textAnswers: null,
      },
      {
        questionId: 201,
        questionOrder: 2,
        questionType: 'TEXT',
        questionText: '다뤘으면 하는 주제',
        requiredYn: 'N',
        options: [],
        textAnswers: [{ answerText: '협업 도구', respondentName: '김민수' }],
      },
    ],
    ...overrides,
  };
}

const notify = { showSuccess: vi.fn(), showWarning: vi.fn(), showError: vi.fn() };

function CardHarness({ initial }: { initial: PollVO }) {
  const [poll, setPoll] = useState(initial);
  return (
    <NotificationContext.Provider value={notify}>
      <PollCard poll={poll} onChange={setPoll} />
    </NotificationContext.Provider>
  );
}

beforeEach(() => {
  api.apiGet.mockReset();
  api.apiPut.mockReset();
  notify.showSuccess.mockReset();
});

describe('poll service and batching loader', () => {
  it('batches owner requests in the same tick into one grouped GET and splits the result', async () => {
    api.apiGet.mockResolvedValue({
      resultList: [
        { ...votePoll({ pollId: 1, ownerId: 1 }), anonymousYn: 'Y', endAt: '2027-02-01 18:00:00' },
        votePoll({ pollId: 2, ownerId: 2 }),
      ],
    });

    const [first, second] = await Promise.all([loadPollsForOwner('DOCUMENT', 1), loadPollsForOwner('DOCUMENT', 2)]);

    expect(api.apiGet).toHaveBeenCalledTimes(1);
    const url = new URL(api.apiGet.mock.calls[0][0], 'http://x');
    expect(url.pathname).toBe('/api/v1/groupware/polls');
    expect(url.searchParams.get('ownerType')).toBe('DOCUMENT');
    expect(url.searchParams.get('ownerIds')).toBe('1,2');
    expect(first.map((poll) => poll.pollId)).toEqual([1]);
    expect(first[0].endAt).toBe('2027-02-01T18:00');
    expect(second.map((poll) => poll.pollId)).toEqual([2]);
  });

  it('dedupes owner ids and splits requests into chunks of 50', async () => {
    api.apiGet.mockResolvedValue({ resultList: [] });
    const ids = Array.from({ length: 51 }, (_, index) => index + 1);

    await Promise.all([...ids, 1].map((id) => loadPollsForOwner('NOTICE', id)));

    expect(api.apiGet).toHaveBeenCalledTimes(2);
    const sizes = api.apiGet.mock.calls.map(
      ([path]) => new URL(path, 'http://x').searchParams.get('ownerIds')!.split(',').length,
    );
    expect(sizes).toEqual([50, 1]);
  });

  it('renders nothing when the owner has no polls', async () => {
    api.apiGet.mockResolvedValue({ resultList: [] });
    const { container } = render(<PollSection ownerType="NOTICE" ownerId={7} />);
    await waitFor(() => expect(api.apiGet).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});

describe('validatePollDraft', () => {
  const vote = (patch: Partial<PollDraft> = {}) => {
    const draft = newPollDraft('VOTE');
    draft.title = '질문';
    draft.questions[0].options = [
      { key: 'a', optionText: 'A' },
      { key: 'b', optionText: 'B' },
    ];
    return { ...draft, ...patch };
  };

  it('requires a future end date and 2+ unique options', () => {
    expect(validatePollDraft(vote())).toEqual([]);
    expect(validatePollDraft(vote({ endAt: '' }))).toContain('종료일시를 입력해 주세요.');
    expect(validatePollDraft(vote({ endAt: past }))).toContain('종료일시는 현재 이후여야 합니다.');
    const single = vote();
    single.questions[0].options = [{ key: 'a', optionText: 'A' }];
    expect(validatePollDraft(single)).toContain('선택지는 2~20개여야 합니다.');
    const duplicate = vote();
    duplicate.questions[0].options = [
      { key: 'a', optionText: 'A' },
      { key: 'b', optionText: ' A ' },
    ];
    expect(validatePollDraft(duplicate)).toContain('같은 선택지가 있습니다.');
  });

  it('checks only the end date for locked polls and allows an unchanged past value', () => {
    const locked = vote({ locked: true, title: '', endAt: past });
    locked.questions[0].options = [];
    expect(validatePollDraft(locked, { initialEndAt: past })).toEqual([]);
    expect(validatePollDraft({ ...locked, endAt: toPollDateTimeInput(new Date(Date.now() - 7200000)) }, { initialEndAt: past }))
      .toContain('종료일시는 현재 이후여야 합니다.');
  });

  it('defaults the end date to 7 days later at 18:00', () => {
    const now = new Date(2027, 0, 1, 9, 30);
    expect(defaultPollEndAt(now)).toBe('2027-01-08T18:00');
  });
});

describe('PollEditorDialog', () => {
  it('shows in-dialog errors and applies a valid vote with defaults', async () => {
    const onApply = vi.fn();
    render(<PollEditorDialog open pollType="VOTE" onClose={vi.fn()} onApply={onApply} />);

    fireEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('질문을 입력해 주세요.');
    expect(onApply).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('textbox', { name: /질문/ }), { target: { value: ' 날짜는? ' } });
    fireEvent.change(screen.getByRole('textbox', { name: '선택지 1' }), { target: { value: 'A' } });
    fireEvent.change(screen.getByRole('textbox', { name: '선택지 2' }), { target: { value: 'B' } });
    const endInput = screen.getByLabelText(/종료일시/);
    expect(endInput).toHaveValue(defaultPollEndAt());
    fireEvent.change(endInput, { target: { value: past } });
    fireEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('종료일시는 현재 이후여야 합니다.');

    fireEvent.change(endInput, { target: { value: future } });
    fireEvent.click(screen.getByRole('radio', { name: /익명/ }));
    fireEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toMatchObject({ title: '날짜는?', endAt: future, anonymousYn: 'Y', pollType: 'VOTE' });
  });

  it('locks the definition of a responded poll but keeps the end date editable', () => {
    const draft = { ...newPollDraft('VOTE'), title: '질문', locked: true, respondentCount: 3 };
    render(<PollEditorDialog open pollType="VOTE" initial={draft} onClose={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByText(/종료일시만 변경할 수 있습니다/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /질문/ })).toBeDisabled();
    expect(screen.getByLabelText(/종료일시/)).toBeEnabled();
    expect(screen.getByRole('button', { name: '적용' })).toBeInTheDocument();
  });
});

describe('PollCard', () => {
  it('shows current results before voting, then votes and allows re-voting', async () => {
    const poll = votePoll();
    const voted = votePoll({
      respondentCount: 6,
      myRespondedAt: '2027-01-01T10:00',
      myAnswers: [{ questionId: 100, optionIds: [2], answerText: null }],
      questions: [
        {
          ...poll.questions[0],
          options: [
            poll.questions[0].options[0],
            { ...poll.questions[0].options[1], voteCount: 3, voters: ['최유진', '정하늘', '홍길동'] },
          ],
        },
      ],
    });
    api.apiPut.mockResolvedValue({ item: voted, message: '투표했습니다.' });
    render(<CardHarness initial={poll} />);

    fireEvent.click(screen.getByRole('button', { name: '현재 결과 보기' }));
    expect(screen.getByText('3표 · 60%')).toBeInTheDocument();
    expect(screen.getByText('김민수, 이서연, 박지훈')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '투표하러 가기' }));

    fireEvent.click(screen.getByRole('button', { name: '투표하기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('선택지를 골라 주세요.');
    expect(api.apiPut).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: '1월 22일' }));
    fireEvent.click(screen.getByRole('button', { name: '투표하기' }));

    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalledWith('투표했습니다.'));
    expect(api.apiPut).toHaveBeenCalledWith('/api/v1/groupware/polls/10/response', {
      answers: [{ questionId: 100, optionIds: [2], answerText: null }],
    });
    expect(screen.getByText('✓ 1월 22일', { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText('3표 · 50%')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('투표 완료 · 현재 참여 6명');

    fireEvent.click(screen.getByRole('button', { name: '다시 투표' }));
    expect(screen.getByRole('radio', { name: '1월 22일' })).toBeChecked();
    expect(screen.getByRole('button', { name: '변경 저장' })).toBeInTheDocument();
  });

  it('keeps the selection and shows the server error inside the card', async () => {
    api.apiPut.mockRejectedValue(new Error('종료된 투표입니다.'));
    render(<CardHarness initial={votePoll()} />);
    fireEvent.click(screen.getByRole('radio', { name: '1월 20일' }));
    fireEvent.click(screen.getByRole('button', { name: '투표하기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('종료된 투표입니다.');
    expect(screen.getByRole('radio', { name: '1월 20일' })).toBeChecked();
    expect(notify.showSuccess).not.toHaveBeenCalled();
  });

  it('hides voter names for anonymous polls', () => {
    const poll = votePoll({ anonymousYn: 'Y' });
    poll.questions[0].options = poll.questions[0].options.map((option) => ({ ...option, voters: null }));
    render(<CardHarness initial={poll} />);
    fireEvent.click(screen.getByRole('button', { name: '현재 결과 보기' }));
    expect(screen.getByText('3표 · 60%')).toBeInTheDocument();
    expect(screen.queryByText(/김민수/)).not.toBeInTheDocument();
    expect(screen.getByText(/투표 · 익명/)).toBeInTheDocument();
  });

  it('locks an ended poll to final results without response buttons', () => {
    render(<CardHarness initial={votePoll({ ended: true, canRespond: false, endAt: past })} />);
    expect(screen.getByText(/종료됨/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('투표가 종료되었습니다. 최종 결과 · 참여 5명');
    expect(screen.queryByRole('button', { name: '투표하기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 투표' })).not.toBeInTheDocument();
  });

  it('tells users they can respond after the approval request', () => {
    render(<CardHarness initial={votePoll({ canRespond: false })} />);
    expect(screen.getByRole('status')).toHaveTextContent(POLL_AWAITING_MESSAGE);
    expect(screen.getByRole('radio', { name: '1월 20일' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '투표하기' })).not.toBeInTheDocument();
  });

  it('requires mandatory survey questions and shows creator results', async () => {
    render(<CardHarness initial={surveyPoll()} />);
    fireEvent.click(screen.getByRole('button', { name: '설문 제출' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('필수 문항에 응답해 주세요.');
    expect(api.apiPut).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /결과 보기/ }));
    const results = screen.getByTestId('poll-survey-results');
    expect(within(results).getByText('4명 · 80%')).toBeInTheDocument();
    expect(within(results).getByText('김민수: 협업 도구')).toBeInTheDocument();
  });
});

describe('usePollDrafts', () => {
  it('syncs only when changed and notifies detail cards', async () => {
    api.apiGet.mockResolvedValue({ resultList: [votePoll({ ownerType: 'DOCUMENT', ownerId: 5, locked: false })] });
    const { result } = renderHook(() => usePollDrafts({ ownerType: 'DOCUMENT', ownerId: 5 }));
    await waitFor(() => expect(result.current.drafts).toHaveLength(1));
    expect(result.current.dirty).toBe(false);

    await act(async () => {
      expect(await result.current.sync(5)).toEqual({ changed: false, polls: null });
    });
    expect(api.apiPut).not.toHaveBeenCalled();

    act(() => result.current.updateDraft({ ...result.current.drafts[0], endAt: future.replace(/\d\d:\d\d$/, '09:00') }));
    expect(result.current.dirty).toBe(true);

    const saved = votePoll({ ownerType: 'DOCUMENT', ownerId: 5 });
    api.apiPut.mockResolvedValue({ resultList: [saved] });
    const listener = vi.fn();
    const unsubscribe = subscribePollsChanged(listener);
    await act(async () => {
      await result.current.sync(5);
    });
    unsubscribe();
    expect(api.apiPut.mock.calls[0][0]).toBe('/api/v1/groupware/polls?ownerType=DOCUMENT&ownerId=5');
    expect(api.apiPut.mock.calls[0][1].polls[0]).toMatchObject({ pollId: 10, pollType: 'VOTE', anonymousYn: 'N' });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ ownerType: 'DOCUMENT', ownerId: 5 }));
    expect(result.current.dirty).toBe(false);
  });

  it('discards edits when the composer closes', async () => {
    const { result, rerender } = renderHook(({ enabled }) => usePollDrafts({ ownerType: 'NOTICE', ownerId: null, enabled }), {
      initialProps: { enabled: true },
    });
    act(() => result.current.addDraft({ ...newPollDraft('VOTE'), title: '질문' }));
    expect(result.current.drafts).toHaveLength(1);
    rerender({ enabled: false });
    expect(result.current.drafts).toHaveLength(0);
  });
});

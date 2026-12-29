import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toOwnerCommentTree } from '../src/shared/comments/ownerCommentTree';
import { CommentTime, formatRelativeTime } from '../src/shared/components/feed/CommentTime';

const NOW = new Date(2026, 11, 29, 15, 0, 0);
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('formatRelativeTime', () => {
  it.each([
    [-5 * MINUTE, '방금 전'],
    [59 * SECOND, '방금 전'],
    [MINUTE, '1분 전'],
    [59 * MINUTE, '59분 전'],
    [HOUR, '1시간 전'],
    [23 * HOUR, '23시간 전'],
    [DAY, '1일 전'],
    [6 * DAY, '6일 전'],
    [7 * DAY, '2026.12.22 15:00'],
  ])('경과 %i ms는 %s', (elapsed, expected) => {
    expect(formatRelativeTime(new Date(NOW.getTime() - elapsed), NOW)).toBe(expected);
  });
});

describe('CommentTime', () => {
  it('상대 시간을 보여 주고 마우스를 올리면 정확한 일시를 안내한다', () => {
    render(<CommentTime createdAt={ago(5 * MINUTE)} fallback="원래 문자열" />);

    expect(screen.getByText('5분 전')).toHaveAttribute('title', '2026.12.29 14:55');
  });

  it('화면을 열어 두면 시간이 지난 만큼 다시 계산한다', () => {
    render(<CommentTime createdAt={ago(0)} fallback="원래 문자열" />);

    act(() => {
      vi.advanceTimersByTime(2 * MINUTE);
    });

    expect(screen.getByText('2분 전')).toBeInTheDocument();
  });

  it.each([undefined, '', '잘못된 값'])('작성일시가 %s이면 기존 문자열을 보여 준다', (createdAt) => {
    render(<CommentTime createdAt={createdAt} fallback="원래 문자열" />);

    expect(screen.getByText('원래 문자열')).not.toHaveAttribute('title');
  });
});

describe('toOwnerCommentTree', () => {
  it('원본 작성일시를 넘긴다', () => {
    const createdAt = ago(MINUTE);

    expect(toOwnerCommentTree([{ commentId: 1, createdAt }])[0].createdAt).toBe(createdAt);
  });
});

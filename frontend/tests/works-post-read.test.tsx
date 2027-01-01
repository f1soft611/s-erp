import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ markPostRead: vi.fn() }));
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => api);

import { usePostReadCount } from '../src/pages/groupware/community/workspace/hooks/usePostReadCount';

let show: (visible: boolean) => void = () => undefined;

class FakeObserver {
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    show = (visible) => callback([{ isIntersecting: visible }]);
  }
  observe() {}
  disconnect() {
    show = () => undefined;
  }
}

function Card() {
  const { ref, readCount } = usePostReadCount('12');
  return <div ref={ref}>{readCount === null ? '없음' : `읽음 ${readCount}`}</div>;
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('Works 글 읽음', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    api.markPostRead.mockReset().mockResolvedValue(4);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('화면에 1초 머물면 한 번 읽음으로 남기고 숫자를 보여 준다', async () => {
    render(<Card />);
    act(() => show(true));
    await wait(999);
    expect(api.markPostRead).not.toHaveBeenCalled();
    await wait(1);
    expect(api.markPostRead).toHaveBeenCalledWith('12');
    expect(screen.getByText('읽음 4')).toBeInTheDocument();

    act(() => show(false));
    act(() => show(true));
    await wait(2000);
    expect(api.markPostRead).toHaveBeenCalledTimes(1);
  });

  it('스쳐 지나간 글은 남기지 않고, 실패하면 숫자를 숨긴다', async () => {
    api.markPostRead.mockRejectedValue(new Error('no table'));
    render(<Card />);
    act(() => show(true));
    await wait(500);
    act(() => show(false));
    await wait(2000);
    expect(api.markPostRead).not.toHaveBeenCalled();

    act(() => show(true));
    await wait(1000);
    expect(screen.getByText('없음')).toBeInTheDocument();
  });
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useInitialLoadTracker } from '../src/shared/hooks/useInitialLoadTracker';
import { useServerDateDefault } from '../src/shared/hooks/useServerDateDefault';
import { ApiNetworkError, ApiResponseError } from '../src/shared/services/apiErrors';
import { getSystemDate } from '../src/shared/services/systemDateService';

vi.mock('../src/shared/services/systemDateService', () => ({ getSystemDate: vi.fn() }));
const getSystemDateMock = vi.mocked(getSystemDate);

describe('useInitialLoadTracker', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reports success only after every tracked load settled', async () => {
    const { result } = renderHook(() => useInitialLoadTracker());
    let first!: ReturnType<typeof result.current.begin>;
    let second!: ReturnType<typeof result.current.begin>;
    act(() => { first = result.current.begin(); second = result.current.begin(); });
    expect(result.current.loading).toBe(true);
    act(() => first.ok());
    expect(result.current.loading).toBe(true);
    act(() => second.ok());
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('shows the page error when any load fails to connect, even if another succeeded first', () => {
    const { result } = renderHook(() => useInitialLoadTracker());
    let first!: ReturnType<typeof result.current.begin>;
    let second!: ReturnType<typeof result.current.begin>;
    act(() => { first = result.current.begin(); second = result.current.begin(); });
    act(() => first.ok());
    act(() => second.fail(new ApiNetworkError()));
    expect(result.current.error).toBe('network');
  });

  it('leaves non-connection failures to the screen message', () => {
    const { result } = renderHook(() => useInitialLoadTracker());
    let task!: ReturnType<typeof result.current.begin>;
    act(() => { task = result.current.begin(); });
    act(() => task.fail(new ApiResponseError('서버 오류', 500)));
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('retry changes the version so loads run again', () => {
    const { result } = renderHook(() => useInitialLoadTracker());
    const before = result.current.version;
    act(() => result.current.retry());
    expect(result.current.version).toBe(before + 1);
  });
});

describe('useServerDateDefault with a tracker', () => {
  beforeEach(() => vi.clearAllMocks());

  it('turns a connection failure into the page error and still reports the message, and retry fetches again', async () => {
    getSystemDateMock.mockRejectedValueOnce(new ApiNetworkError()).mockResolvedValueOnce('2031-02-03');
    const onDate = vi.fn();
    const onError = vi.fn();
    const { result } = renderHook(() => {
      const tracker = useInitialLoadTracker();
      useServerDateDefault({ enabled: true, onDate, onError, tracker });
      return tracker;
    });
    await waitFor(() => expect(result.current.error).toBe('network'));
    // 연결 실패여도 메시지는 항상 저장한다(오류 화면이 보이는 동안은 메시지 영역이 가려진다).
    expect(onError).toHaveBeenCalledTimes(1);
    act(() => result.current.retry());
    await waitFor(() => expect(onDate).toHaveBeenCalledWith('2031-02-03'));
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});

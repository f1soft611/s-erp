import { useCallback, useMemo, useRef, useState } from 'react';
import { isApiNetworkError } from '../services/apiErrors';
import { useInitialLoadState } from './useInitialLoadState';

/** 초기 조회 하나의 결과를 알리는 핸들. ok()는 성공, fail(cause)는 실패다. */
export type InitialLoadTask = {
  ok: () => void;
  fail: (cause: unknown) => void;
};

/**
 * 한 화면에서 병렬로 시작하는 여러 초기 조회(옵션 목록, 서버 날짜, 저장된 자료 등)를 하나의
 * 페이지 오류 상태(`useInitialLoadState({ networkOnly: true })`)로 묶는다.
 * 모두 끝났을 때 서버 연결 실패가 하나라도 있으면 오류 화면을, 없으면 성공을 알린다.
 * 연결 실패가 아닌 오류는 각 화면의 기존 오류 메시지가 맡으므로 성공처럼 끝난 것으로 센다.
 * retry()를 부르면 version이 바뀌므로, 조회 effect는 version을 의존성에 넣어 다시 실행한다.
 */
export function useInitialLoadTracker() {
  const { start, succeed, fail, ...state } = useInitialLoadState({ networkOnly: true });
  const pending = useRef(0);
  const networkCause = useRef<unknown>(null);
  const [version, setVersion] = useState(0);

  const settle = useCallback(() => {
    pending.current = Math.max(0, pending.current - 1);
    if (pending.current > 0) return;
    if (networkCause.current !== null) fail(networkCause.current);
    else succeed();
  }, [fail, succeed]);

  const begin = useCallback((): InitialLoadTask => {
    if (pending.current === 0) {
      networkCause.current = null;
      start();
    }
    pending.current += 1;
    let settled = false;
    const finish = (cause?: unknown) => {
      if (settled) return;
      settled = true;
      if (cause !== undefined && isApiNetworkError(cause)) networkCause.current = cause;
      settle();
    };
    return { ok: () => finish(), fail: (cause) => finish(cause ?? new Error('initial load failed')) };
  }, [settle, start]);

  const retry = useCallback(() => setVersion((value) => value + 1), []);

  /** 조회 Promise를 초기 조회로 등록하고 같은 Promise를 돌려준다. 호출한 쪽의 then·catch는 그대로 쓴다. */
  const track = useCallback(<T,>(promise: Promise<T>): Promise<T> => {
    const task = begin();
    promise.then(() => task.ok(), (cause: unknown) => task.fail(cause));
    return promise;
  }, [begin]);

  return useMemo(() => ({ ...state, begin, track, retry, version }), [state, begin, track, retry, version]);
}

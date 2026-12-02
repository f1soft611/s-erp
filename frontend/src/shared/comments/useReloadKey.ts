import { useState } from 'react';

/**
 * 같은 scopeId의 값 객체가 새 인스턴스로 교체될 때마다 1씩 증가하는 버전을 돌려준다.
 * 최초 로드(null -> 값)와 scopeId 변경에서는 0으로 유지해 불필요한 재조회를 막는다.
 * 저장 후 본문 재조회 시 댓글(시스템 댓글)도 다시 조회하게 하는 `reloadKey` 용도다.
 */
export function useReloadKey(value: unknown, scopeId: unknown): number {
  const [state, setState] = useState({ value, scopeId, version: 0 });
  if (state.value !== value) {
    const sameDocument =
      state.value !== null && state.value !== undefined && state.scopeId === scopeId;
    setState({ value, scopeId, version: sameDocument ? state.version + 1 : 0 });
  }
  return state.value !== value ? 0 : state.version;
}

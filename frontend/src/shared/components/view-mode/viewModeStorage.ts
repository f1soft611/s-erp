import { useCallback, useState } from 'react';
import { getStoredAuth } from '../../services/authService';
import type { CommonViewMode } from './commonViewTypes';

const VIEW_MODES: readonly CommonViewMode[] = ['kanban', 'feed', 'list', 'file'];

const storageKey = (scope: string) => `view-mode:${getStoredAuth()?.userId ?? ''}:${scope}`;

/** 저장된 보기 방식을 읽는다. 없거나 허용 목록에 없으면 null. */
export function readStoredViewMode(
  scope: string,
  allowed: readonly CommonViewMode[] = VIEW_MODES,
): CommonViewMode | null {
  try {
    const raw = localStorage.getItem(storageKey(scope));
    return raw && allowed.includes(raw as CommonViewMode) ? (raw as CommonViewMode) : null;
  } catch {
    return null;
  }
}

export function writeStoredViewMode(scope: string, mode: CommonViewMode): void {
  try {
    localStorage.setItem(storageKey(scope), mode);
  } catch {
    // 저장소를 쓸 수 없어도 보기 전환 자체는 동작해야 한다.
  }
}

/** 사용자별로 마지막에 선택한 보기 방식을 기억하는 상태. 다음 방문 때 이어서 보여준다. */
export function usePersistedViewMode(
  scope: string,
  fallback: CommonViewMode,
  allowed: readonly CommonViewMode[] = VIEW_MODES,
) {
  const [mode, setMode] = useState<CommonViewMode>(() => readStoredViewMode(scope, allowed) ?? fallback);
  const update = useCallback(
    (next: CommonViewMode) => {
      setMode(next);
      writeStoredViewMode(scope, next);
    },
    [scope],
  );
  return [mode, update] as const;
}

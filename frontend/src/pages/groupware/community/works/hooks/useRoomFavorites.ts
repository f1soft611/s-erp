import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFavorites, setFavorite } from '../../workspace/services/workspace.service';
import { navKey, type NavItem } from '../data/roomNav';

const LOAD_FAILED = '관심 목록을 불러오지 못했습니다.';
const SAVE_FAILED = '관심 설정을 저장하지 못했습니다.';

/** 사용자별 관심 방·업무 표. 실패해도 목록은 쓸 수 있어야 하므로 오류는 문구로만 알린다. */
export function useRoomFavorites(enabled: boolean) {
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(enabled);
  // 저장 실패가 조회 실패의 재시도 버튼을 덮지 않도록 따로 둔다.
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // 저장 중인 값. 같은 별을 또 누르지 못하게 하고, 그 사이에 다시 읽어도 누른 값을 유지한다.
  const pending = useRef(new Map<string, boolean>());

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setSaveFailed(false);
    try {
      const next = new Set((await fetchFavorites()).map(navKey));
      pending.current.forEach((on, key) => (on ? next.add(key) : next.delete(key)));
      setFavorites(next);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

  const toggle = useCallback(
    async (item: NavItem) => {
      const key = navKey(item);
      if (pending.current.has(key)) return;
      const next = !favorites.has(key);
      pending.current.set(key, next);
      const apply = (on: boolean) =>
        setFavorites((current) => {
          const copy = new Set(current);
          if (on) copy.add(key);
          else copy.delete(key);
          return copy;
        });
      apply(next);
      setSaveFailed(false);
      try {
        await setFavorite(item.type, item.id, next);
      } catch {
        apply(!next);
        setSaveFailed(true);
      } finally {
        pending.current.delete(key);
      }
    },
    [favorites],
  );

  const error = loadFailed
    ? { text: LOAD_FAILED, retry: true }
    : saveFailed ? { text: SAVE_FAILED, retry: false } : null;

  return { favorites, loading, error, reload: load, toggle };
}

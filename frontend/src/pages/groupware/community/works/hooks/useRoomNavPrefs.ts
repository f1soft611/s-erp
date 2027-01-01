import { useCallback, useEffect, useState } from 'react';
import { getStoredAuth } from '../../../../../shared/services/authService';
import { loadNavPrefs, pushRecent, saveNavPrefs, type NavPrefs } from '../data/roomNavPrefs';

/** 최근 연 방·표와 접은 구역. 목록이 서랍 안에 있어 닫혀도 기록되도록 화면에서 호출한다. */
export function useRoomNavPrefs(userId: string, selectedKey: string | null) {
  const [tenantCode] = useState(() => getStoredAuth()?.tenantCode ?? '');
  const [prefs, setPrefs] = useState<NavPrefs>(() => loadNavPrefs(tenantCode, userId));

  const update = useCallback(
    (change: (current: NavPrefs) => NavPrefs) =>
      setPrefs((current) => {
        const next = change(current);
        saveNavPrefs(tenantCode, userId, next);
        return next;
      }),
    [tenantCode, userId],
  );

  useEffect(() => {
    if (!selectedKey) return;
    update((current) => ({ ...current, recent: pushRecent(current.recent, selectedKey) }));
  }, [selectedKey, update]);

  const toggleSection = useCallback(
    (sectionId: string) =>
      update((current) => ({
        ...current,
        collapsed: current.collapsed.includes(sectionId)
          ? current.collapsed.filter((id) => id !== sectionId)
          : [...current.collapsed, sectionId],
      })),
    [update],
  );

  return { recent: prefs.recent, collapsed: prefs.collapsed, toggleSection };
}

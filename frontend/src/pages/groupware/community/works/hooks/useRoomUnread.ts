import { useCallback, useEffect, useState } from 'react';
import { fetchUnread, markRoomRead } from '../../workspace/services/workspace.service';

const REFRESH_MS = 60_000;

/**
 * 방별 안 읽은 글 수. 보조 표시라 실패하면 숫자만 감춘다.
 * 지금 연 방은 읽은 것으로 남기고 숫자를 보이지 않는다.
 */
export function useRoomUnread(enabled: boolean, openRoomId: string | null) {
  const [counts, setCounts] = useState<Map<string, number>>(() => new Map());

  const load = useCallback(async () => {
    try {
      setCounts(new Map((await fetchUnread()).map((item) => [item.roomId, item.count])));
    } catch {
      setCounts(new Map());
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    // 읽음을 먼저 남긴 뒤 세어야 방금 연 방이 다시 잡히지 않는다.
    void (openRoomId ? markRoomRead(openRoomId).catch(() => {}) : Promise.resolve()).then(() => {
      if (active) void load();
    });
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [enabled, openRoomId, load]);

  const unread = new Map(counts);
  if (openRoomId) unread.delete(openRoomId);
  return unread;
}

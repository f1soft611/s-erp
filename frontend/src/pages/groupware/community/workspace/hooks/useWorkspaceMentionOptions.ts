import { useEffect, useState } from 'react';
import type { CommentMentionOption } from '../../../../../shared/components/feed/CommentThread';
import { listMentionCandidates, listMentionUserIds } from '../services/workspace.service';

/** 방을 읽을 수 있는 사용자만 멘션 후보로 만든다(문서 피드와 같은 방식). 실패하면 멘션만 쓰지 못한다. */
export function useWorkspaceMentionOptions(roomId: string | null, enabled: boolean): CommentMentionOption[] {
  const [options, setOptions] = useState<CommentMentionOption[]>([]);

  useEffect(() => {
    if (!enabled || roomId === null) {
      setOptions([]);
      return undefined;
    }
    let active = true;
    void Promise.all([listMentionCandidates(), listMentionUserIds(roomId)])
      .then(([users, userIds]) => {
        if (!active) return;
        const allowed = new Set(userIds);
        setOptions(users.filter((user) => allowed.has(user.userId)));
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [roomId, enabled]);

  return options;
}

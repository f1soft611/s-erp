import { useCallback, useEffect, useState } from 'react';
import { loadPollsForOwner, subscribePollsChanged } from './pollLoader';
import { getErrorMessage } from './pollUtils';
import type { PollOwnerType, PollVO } from './types';

/** 상세 화면용: 대상의 투표·설문을 묶음 조회로 불러오고, 작성 창 저장 알림에 맞춰 갱신한다. */
export function usePolls(ownerType: PollOwnerType, ownerId: number | null | undefined) {
  const [polls, setPolls] = useState<PollVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!ownerId) {
      setPolls([]);
      setError('');
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    loadPollsForOwner(ownerType, ownerId)
      .then((loaded) => {
        if (active) setPolls(loaded);
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause, '투표·설문을 불러오지 못했습니다.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ownerType, ownerId, reloadKey]);

  useEffect(
    () =>
      subscribePollsChanged((detail) => {
        if (detail.ownerType !== ownerType || detail.ownerId !== ownerId) return;
        if (detail.polls) {
          setPolls(detail.polls);
          setError('');
        } else {
          setReloadKey((key) => key + 1);
        }
      }),
    [ownerType, ownerId],
  );

  const replacePoll = useCallback((next: PollVO) => {
    setPolls((current) => current.map((poll) => (poll.pollId === next.pollId ? next : poll)));
  }, []);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { polls, loading, error, replacePoll, reload };
}

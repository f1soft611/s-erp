import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { savePolls } from './poll.service';
import { loadPollsForOwner, notifyPollsChanged } from './pollLoader';
import { draftToSaveVO, getErrorMessage, pollToDraft, POLL_MAX_PER_OWNER } from './pollUtils';
import type { PollDraft, PollOwnerType, PollVO } from './types';

export type UsePollDraftsOptions = {
  ownerType: PollOwnerType;
  /** 기존 글이면 ID, 새 글이면 null */
  ownerId: number | null | undefined;
  /** 작성 창이 열려 있는지. false가 되면 편집 내용을 버린다. 기본 true */
  enabled?: boolean;
};

export type PollSyncResult = { changed: boolean; polls: PollVO[] | null };

const serialize = (drafts: PollDraft[]) => JSON.stringify(drafts.map(draftToSaveVO));

/**
 * 작성 창의 투표·설문 편집 상태. 기존 글이면 불러오고, `sync(ownerId)`로 글 저장 뒤 한 번에 동기화한다.
 * 창을 닫으면(`enabled=false`) 편집 내용을 버린다.
 */
export function usePollDrafts({ ownerType, ownerId, enabled = true }: UsePollDraftsOptions) {
  const [drafts, setDrafts] = useState<PollDraft[]>([]);
  const [baseline, setBaseline] = useState(() => serialize([]));
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [syncing, setSyncing] = useState(false);
  /** 지금 편집 중인 목록이 속한 대상. 저장으로 새 ID가 생겨도 다시 불러오지 않게 한다. */
  const loadedOwnerRef = useRef<number | null>(null);
  const requestRef = useRef(0);

  const applyLoaded = useCallback((polls: PollVO[]) => {
    const next = polls.map(pollToDraft);
    setDrafts(next);
    setBaseline(serialize(next));
  }, []);

  const reset = useCallback(() => {
    requestRef.current += 1;
    loadedOwnerRef.current = null;
    setDrafts([]);
    setBaseline(serialize([]));
    setLoadError('');
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      reset();
      return;
    }
    const id = ownerId ?? null;
    if (id === null || id === loadedOwnerRef.current) return;
    loadedOwnerRef.current = id;
    const request = ++requestRef.current;
    setLoading(true);
    setLoadError('');
    loadPollsForOwner(ownerType, id)
      .then((polls) => {
        if (request === requestRef.current) applyLoaded(polls);
      })
      .catch((error: unknown) => {
        if (request === requestRef.current) {
          setLoadError(getErrorMessage(error, '투표·설문을 불러오지 못했습니다.'));
        }
      })
      .finally(() => {
        if (request === requestRef.current) setLoading(false);
      });
  }, [enabled, ownerType, ownerId, reset, applyLoaded]);

  const dirty = useMemo(() => serialize(drafts) !== baseline, [drafts, baseline]);

  const addDraft = useCallback((draft: PollDraft) => {
    setDrafts((current) => (current.length >= POLL_MAX_PER_OWNER ? current : [...current, draft]));
  }, []);

  const updateDraft = useCallback((draft: PollDraft) => {
    setDrafts((current) => current.map((item) => (item.key === draft.key ? draft : item)));
  }, []);

  const removeDraft = useCallback((key: string) => {
    setDrafts((current) => current.filter((item) => item.key !== key || item.locked));
  }, []);

  /**
   * 글 저장 뒤 호출한다. 바뀐 내용이 없으면 요청하지 않는다. 실패하면 예외를 그대로 던지므로
   * 호출한 쪽에서 `formatPollSyncError`로 창 안 오류를 표시한다.
   */
  const sync = useCallback(
    async (targetOwnerId: number): Promise<PollSyncResult> => {
      const sameOwner = loadedOwnerRef.current === targetOwnerId;
      if (!dirty && (sameOwner || drafts.length === 0)) return { changed: false, polls: null };
      if (loading || loadError) throw new Error('투표·설문을 불러오지 못해 저장할 수 없습니다.');
      setSyncing(true);
      try {
        const polls = await savePolls(ownerType, targetOwnerId, drafts.map(draftToSaveVO));
        requestRef.current += 1;
        loadedOwnerRef.current = targetOwnerId;
        applyLoaded(polls);
        notifyPollsChanged(ownerType, targetOwnerId, polls);
        return { changed: true, polls };
      } finally {
        setSyncing(false);
      }
    },
    [applyLoaded, dirty, drafts, loadError, loading, ownerType],
  );

  return {
    ownerType,
    drafts,
    dirty,
    loading,
    loadError,
    syncing,
    canAdd: !loading && !loadError && drafts.length < POLL_MAX_PER_OWNER,
    addDraft,
    updateDraft,
    removeDraft,
    sync,
    reset,
  };
}

export type PollDraftsController = ReturnType<typeof usePollDrafts>;

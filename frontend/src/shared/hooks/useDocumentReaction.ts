import { useCallback, useEffect, useState } from 'react';
import { useNotification } from '../context/notification';
import {
  fetchReactionSummaries,
  setReaction,
  type ReactionKind,
  type ReactionState,
  type ReactionTargetType,
} from '../services/reaction.service';

const EMPTY_STATE: ReactionState = { likeCount: 0, liked: false, bookmarked: false };

type UseDocumentReactionOptions = {
  targetType: ReactionTargetType;
  targetId: number | null | undefined;
  /** 목록 응답으로 이미 받은 서버 상태. 없으면 대상이 바뀔 때 한 번 조회한다. */
  initial?: ReactionState;
  onSuccess?: (kind: ReactionKind) => void;
};

/**
 * 단일 문서(협업공간 글 카드, 문서작성 상세)의 좋아요·북마크.
 * 화면은 먼저 바꾸고 서버에 목표 상태를 저장하며, 실패하면 되돌리고 `error`를 채운다.
 */
export function useDocumentReaction({
  targetType,
  targetId,
  initial,
  onSuccess,
}: UseDocumentReactionOptions) {
  const { showSuccess } = useNotification();
  const [state, setState] = useState<ReactionState>(initial ?? EMPTY_STATE);
  const [error, setError] = useState<string | null>(null);
  const initialLikeCount = initial?.likeCount;
  const initialLiked = initial?.liked;
  const initialBookmarked = initial?.bookmarked;
  const hasInitial = initial !== undefined;

  useEffect(() => {
    setError(null);
    if (hasInitial) {
      setState({
        likeCount: initialLikeCount ?? 0,
        liked: Boolean(initialLiked),
        bookmarked: Boolean(initialBookmarked),
      });
      return undefined;
    }
    setState(EMPTY_STATE);
    if (!targetId) return undefined;
    let active = true;
    void fetchReactionSummaries(targetType, [targetId]).then((summaries) => {
      if (active && summaries[targetId]) setState(summaries[targetId]);
    });
    return () => {
      active = false;
    };
  }, [targetType, targetId, hasInitial, initialLikeCount, initialLiked, initialBookmarked]);

  const toggle = useCallback(
    async (kind: ReactionKind) => {
      if (!targetId) return;
      const before = state;
      const active = kind === 'LIKE' ? !before.liked : !before.bookmarked;
      setState(
        kind === 'LIKE'
          ? {
              ...before,
              liked: active,
              likeCount: Math.max(0, before.likeCount + (active ? 1 : -1)),
            }
          : { ...before, bookmarked: active },
      );
      try {
        setState(await setReaction(targetType, targetId, kind, active));
        setError(null);
        showSuccess(
          kind === 'LIKE'
            ? '좋아요 상태가 반영되었습니다.'
            : '북마크 상태가 반영되었습니다.',
        );
        onSuccess?.(kind);
      } catch {
        setState(before);
        setError(
          kind === 'LIKE'
            ? '좋아요를 저장하지 못했습니다. 다시 시도해 주세요.'
            : '북마크를 저장하지 못했습니다. 다시 시도해 주세요.',
        );
      }
    },
    [onSuccess, showSuccess, state, targetId, targetType],
  );

  const toggleLike = useCallback(() => toggle('LIKE'), [toggle]);
  const toggleBookmark = useCallback(() => toggle('BOOKMARK'), [toggle]);

  return { state, error, toggleLike, toggleBookmark };
}

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  setReaction,
  type ReactionKind,
} from '../../../../../shared/services/reaction.service';
import { fetchNoticePostDetail } from '../services/noticeBoardService';
import { mapNoticePost } from '../data/noticePostAdapter';
import type { NoticeFeedItem } from '../types/community.types';

type UseNoticeInteractionsOptions = {
  noticeItems?: NoticeFeedItem[];
  setNoticeItems: Dispatch<SetStateAction<NoticeFeedItem[]>>;
  pinnedNoticeItems?: NoticeFeedItem[];
  setPinnedNoticeItems?: Dispatch<SetStateAction<NoticeFeedItem[]>>;
  noticeGubunNamesRef?: { current: Map<string, string> };
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
};

export function useNoticeInteractions({
  noticeItems = [],
  setNoticeItems,
  pinnedNoticeItems = [],
  setPinnedNoticeItems,
  noticeGubunNamesRef,
  showError,
  showSuccess,
}: UseNoticeInteractionsOptions) {
  const [expandedNoticeId, setExpandedNoticeId] = useState<number | null>(null);
  const [selectedNoticeId, setSelectedNoticeId] = useState<number | null>(null);
  const [selectedNoticeLoadingId, setSelectedNoticeLoadingId] = useState<
    number | null
  >(null);
  const noticeDetailRequests = useRef(new Map<number, Promise<void>>());
  const noticeItemsRef = useRef({ noticeItems, pinnedNoticeItems });
  useLayoutEffect(() => {
    noticeItemsRef.current = { noticeItems, pinnedNoticeItems };
  }, [noticeItems, pinnedNoticeItems]);
  const selectedNotice = useMemo(
    () =>
      [...noticeItems, ...pinnedNoticeItems].find(
        (item) => item.id === selectedNoticeId,
      ) ?? null,
    [noticeItems, pinnedNoticeItems, selectedNoticeId],
  );

  const loadNoticeDetail = useCallback(
    (noticeId: number, expand: boolean, appendMissing = false) => {
      const pendingRequest = noticeDetailRequests.current.get(noticeId);
      if (pendingRequest) {
        if (expand) setExpandedNoticeId(noticeId);
        return pendingRequest;
      }
      const itemAtRequestStart = [
        ...noticeItemsRef.current.noticeItems,
        ...(noticeItemsRef.current.pinnedNoticeItems ?? []),
      ].find((item) => item.id === noticeId);
      const commentsAtRequestStart = itemAtRequestStart?.comments;
      const commentCountAtRequestStart = itemAtRequestStart?.commentCount;
      if (expand) setExpandedNoticeId(noticeId);
      const request = Promise.resolve()
        .then(() => fetchNoticePostDetail(noticeId))
        .then((detail) => {
          const detailItem = mapNoticePost(detail, noticeGubunNamesRef?.current);
          const mergeDetail = (item: NoticeFeedItem) => {
            const commentsChangedDuringRequest =
              item.comments !== commentsAtRequestStart ||
              item.commentCount !== commentCountAtRequestStart;
            return {
              ...item,
              ...detailItem,
              ...(commentsChangedDuringRequest
                ? {
                    comments: item.comments,
                    commentCount: item.commentCount,
                  }
                : {}),
              liked: item.liked,
              likeCount: item.likeCount,
              bookmarked: item.bookmarked,
            };
          };
          setNoticeItems((current) =>
            appendMissing && !current.some((item) => item.id === noticeId)
              ? [detailItem, ...current]
              : current.map((item) =>
              item.id === noticeId ? mergeDetail(item) : item,
            ),
          );
          setPinnedNoticeItems?.((current) =>
            current.map((item) =>
              item.id === noticeId ? mergeDetail(item) : item,
            ),
          );
        })
        .catch(() => {
          showError('공지사항 상세 정보를 불러오지 못했습니다.');
        })
        .finally(() => {
          noticeDetailRequests.current.delete(noticeId);
        });
      noticeDetailRequests.current.set(noticeId, request);
      return request;
    },
    [noticeGubunNamesRef, setNoticeItems, setPinnedNoticeItems, showError],
  );

  const handleToggleNoticeExpand = useCallback(
    async (noticeId: number) => {
      if (expandedNoticeId === noticeId) {
        setExpandedNoticeId(null);
        return;
      }
      await loadNoticeDetail(noticeId, true);
    },
    [expandedNoticeId, loadNoticeDetail],
  );

  const handleNoticeInteract = useCallback(
    async (noticeId: number) => loadNoticeDetail(noticeId, false),
    [loadNoticeDetail],
  );

  const handleSelectNotice = useCallback(
    async (item: { id: string | number; appendMissing?: boolean }) => {
      const noticeId = Number(item.id);
      if (!noticeId) return;
      setSelectedNoticeId(noticeId);
      setSelectedNoticeLoadingId(noticeId);
      try {
        await loadNoticeDetail(noticeId, true, item.appendMissing);
      } finally {
        setSelectedNoticeLoadingId((current) =>
          current === noticeId ? null : current,
        );
      }
    },
    [loadNoticeDetail],
  );

  const handleCloseNoticeDetail = useCallback(() => {
    setSelectedNoticeId(null);
    setSelectedNoticeLoadingId(null);
  }, []);

  const patchReaction = useCallback(
    (
      noticeId: number,
      patch: Pick<NoticeFeedItem, 'liked' | 'likeCount' | 'bookmarked'>,
    ) => {
      const apply = (items: NoticeFeedItem[]) =>
        items.map((item) => (item.id === noticeId ? { ...item, ...patch } : item));
      setNoticeItems(apply);
      setPinnedNoticeItems?.(apply);
    },
    [setNoticeItems, setPinnedNoticeItems],
  );

  /** 좋아요·북마크를 목표 상태로 서버에 저장한다. 화면은 먼저 바꾸고 실패하면 되돌린다. */
  const toggleReaction = useCallback(
    async (noticeId: number, kind: ReactionKind) => {
      const { noticeItems: listed, pinnedNoticeItems: pinned } =
        noticeItemsRef.current;
      const current = [...listed, ...pinned].find((item) => item.id === noticeId);
      if (!current) return;
      const before = {
        liked: Boolean(current.liked),
        likeCount: current.likeCount ?? 0,
        bookmarked: Boolean(current.bookmarked),
      };
      const active = kind === 'LIKE' ? !before.liked : !before.bookmarked;
      patchReaction(
        noticeId,
        kind === 'LIKE'
          ? {
              ...before,
              liked: active,
              likeCount: Math.max(0, before.likeCount + (active ? 1 : -1)),
            }
          : { ...before, bookmarked: active },
      );
      try {
        const saved = await setReaction('NOTICE', noticeId, kind, active);
        patchReaction(noticeId, {
          liked: saved.liked,
          likeCount: saved.likeCount,
          bookmarked: saved.bookmarked,
        });
        showSuccess(
          kind === 'LIKE'
            ? '좋아요 상태가 반영되었습니다.'
            : '북마크 상태가 반영되었습니다.',
        );
      } catch {
        patchReaction(noticeId, before);
        showError(
          kind === 'LIKE'
            ? '좋아요를 저장하지 못했습니다. 다시 시도해 주세요.'
            : '북마크를 저장하지 못했습니다. 다시 시도해 주세요.',
        );
      }
    },
    [patchReaction, showError, showSuccess],
  );

  const handleToggleLike = useCallback(
    (noticeId: number) => toggleReaction(noticeId, 'LIKE'),
    [toggleReaction],
  );

  const handleToggleBookmark = useCallback(
    (noticeId: number) => toggleReaction(noticeId, 'BOOKMARK'),
    [toggleReaction],
  );

  return {
    expandedNoticeId,
    selectedNoticeId,
    selectedNoticeLoadingId,
    selectedNotice,
    handleToggleLike,
    handleToggleBookmark,
    handleToggleNoticeExpand,
    handleNoticeInteract,
    handleSelectNotice,
    handleCloseNoticeDetail,
  };
}

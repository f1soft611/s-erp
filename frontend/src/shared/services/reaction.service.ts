import { apiGet, apiPut } from './apiClient';

/** 서버 `CommonReactionService`의 대상 종류. 공유 링크 contentType과 같은 이름을 쓴다. */
export type ReactionTargetType = 'DOCUMENT' | 'NOTICE' | 'WORKSPACE_POST' | 'ARCHIVE_FILE';
/** 내 북마크 모아보기(공통 화면)에서 다루는 대상 종류. 자료실 파일은 자료실 즐겨찾기 보기에서만 쓴다. */
export type BookmarkListTargetType = Exclude<ReactionTargetType, 'ARCHIVE_FILE'>;
export type ReactionKind = 'LIKE' | 'BOOKMARK';

export type ReactionState = {
  likeCount: number;
  liked: boolean;
  bookmarked: boolean;
};

const SUMMARY_CHUNK = 100;

function normalize(item?: Partial<ReactionState> | null): ReactionState {
  return {
    likeCount: Number(item?.likeCount ?? 0),
    liked: Boolean(item?.liked),
    bookmarked: Boolean(item?.bookmarked),
  };
}

/** 목표 상태(active)로 설정한다. 서버가 돌려준 최신 상태를 반환한다. */
export async function setReaction(
  targetType: ReactionTargetType,
  targetId: number,
  reactionType: ReactionKind,
  active: boolean,
): Promise<ReactionState> {
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    throw new Error('대상 번호가 올바르지 않습니다.');
  }
  const response = await apiPut<{ item?: Partial<ReactionState> }>(
    '/api/v1/common/reactions',
    { targetType, targetId, reactionType, active },
  );
  return normalize(response.item);
}

/**
 * 여러 대상의 좋아요 수·내 상태를 묶어 조회한다. 100개씩 나눠 요청한다.
 * 실패해도 화면을 막지 않도록 빈 결과(= 0/false)를 돌려준다.
 */
export async function fetchReactionSummaries(
  targetType: ReactionTargetType,
  ids: number[],
): Promise<Record<number, ReactionState>> {
  const unique = Array.from(new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0)));
  const result: Record<number, ReactionState> = {};
  for (let start = 0; start < unique.length; start += SUMMARY_CHUNK) {
    const chunk = unique.slice(start, start + SUMMARY_CHUNK);
    try {
      const response = await apiGet<{ items?: Record<string, Partial<ReactionState>> }>(
        `/api/v1/common/reactions/summary?targetType=${targetType}&ids=${encodeURIComponent(chunk.join(','))}`,
      );
      Object.entries(response.items ?? {}).forEach(([id, state]) => {
        result[Number(id)] = normalize(state);
      });
    } catch {
      /* 요약 실패는 기본값(0/false)으로 표시한다. */
    }
  }
  return result;
}

export type BookmarkItem = {
  reactionId: number;
  targetType: BookmarkListTargetType;
  targetId: number;
  /** 삭제되었거나 열람 권한이 없으면 null */
  title: string | null;
  available: boolean;
  createdAt: string;
};

export type BookmarkPage = {
  items: BookmarkItem[];
  hasNext: boolean;
  nextBeforeReactionId: number | null;
};

const TARGET_TYPES: BookmarkListTargetType[] = ['DOCUMENT', 'NOTICE', 'WORKSPACE_POST'];

function isBookmarkItem(value: unknown): value is BookmarkItem {
  const item = value as Partial<BookmarkItem> | null;
  return !!item && typeof item === 'object'
    && Number.isSafeInteger(item.reactionId) && Number.isSafeInteger(item.targetId)
    && TARGET_TYPES.includes(item.targetType as BookmarkListTargetType)
    && typeof item.available === 'boolean'
    && (item.title === null || typeof item.title === 'string')
    && typeof item.createdAt === 'string';
}

/** 내 북마크를 북마크한 순서 최신순으로 한 쪽 조회한다. `beforeReactionId`로 다음 쪽을 이어 받는다. */
export async function listBookmarks(beforeReactionId?: number | null): Promise<BookmarkPage> {
  const query = new URLSearchParams({ limit: '20' });
  if (beforeReactionId) query.set('beforeReactionId', String(beforeReactionId));
  const response = await apiGet<{
    resultList?: unknown[];
    hasNext?: boolean;
    nextBeforeReactionId?: number | null;
  }>(`/api/v1/common/reactions/bookmarks?${query.toString()}`);
  if (!Array.isArray(response.resultList) || !response.resultList.every(isBookmarkItem)
    || typeof response.hasNext !== 'boolean') {
    throw new Error('북마크 목록 응답을 확인할 수 없습니다.');
  }
  return {
    items: response.resultList,
    hasNext: response.hasNext,
    nextBeforeReactionId: response.hasNext ? Number(response.nextBeforeReactionId) : null,
  };
}

const BOOKMARK_DESTINATIONS: Record<BookmarkListTargetType, { pathname: string; paramName: string }> = {
  DOCUMENT: { pathname: '/groupware/doc/write', paramName: 'documentId' },
  NOTICE: { pathname: '/groupware/community/notice', paramName: 'dashboardPostId' },
  WORKSPACE_POST: { pathname: '/groupware/community/workspace', paramName: 'workspacePostId' },
};

/** 공유 링크(`InternalShortLinkPage`)가 문서를 열 때와 같은 이동 목적지. */
export function resolveBookmarkTarget(targetType: BookmarkListTargetType, targetId: number) {
  const { pathname, paramName } = BOOKMARK_DESTINATIONS[targetType];
  return {
    pathname,
    state: { shortLinkDetail: { contentType: targetType, contentId: targetId, paramName } },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Box, Divider, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNotification } from '../../context/notification';
import { AppLoadingSpinner } from '../AppLoadingSpinner';
import { CommentThread } from './CommentThread';
import type { CommentMentionOption, FeedCommentItem } from './CommentThread';
import { FEED_COMMENT_LIST_SX } from './FeedEngagementSection';
import { FeedCommentsSection } from './FeedCommentsSection';
import { toOwnerCommentTree } from '../../comments/ownerCommentTree';
import type { OwnerCommentItem } from '../../comments/ownerCommentTree';
import { useOwnerComments } from '../../comments/useOwnerComments';
import type { OwnerCommentHost } from '../../comments/useOwnerComments';
import {
  fetchCommonComments,
  fetchCommonMentionUsers,
} from '../../services/commonContentApi';
import type {
  CommonOwnerType,
  CommonDocumentCommentOwnerType,
} from '../../services/commonContentApi';

export type { CommonDocumentCommentOwnerType };

type OwnerCommentsSectionProps = {
  ownerType: CommonDocumentCommentOwnerType;
  ownerId: number;
  renderContentPreview?: (html: string) => ReactNode;
  /** 해당 ownerId의 댓글 조회가 성공/실패로 끝나면 호출한다. 주어지면 섹션 자체 스피너는 표시하지 않는다. */
  onSettled?: (ownerId: number) => void;
  /** 값이 바뀌면(최초 마운트 제외) 같은 owner의 댓글을 스피너 없이 조용히 다시 조회한다(저장 후 시스템 댓글 갱신). */
  reloadKey?: number | string;
};

const countComments = (comments: OwnerCommentItem[]): number =>
  comments.reduce(
    (sum, comment) =>
      sum + (comment.isDeleted ? 0 : 1) + countComments(comment.replies ?? []),
    0,
  );

export function OwnerCommentsSection({
  ownerType,
  ownerId,
  renderContentPreview,
  onSettled,
  reloadKey,
}: OwnerCommentsSectionProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { showSuccess } = useNotification();
  const [items, setItems] = useState<OwnerCommentHost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mentionOptions, setMentionOptions] = useState<CommentMentionOption[]>(
    [],
  );
  const [previous, setPrevious] = useState<{
    hasPrevious: boolean;
    cursor?: number | string | null;
    loading: boolean;
  }>({ hasPrevious: false, loading: false });

  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  const reloadKeyRef = useRef(reloadKey);
  reloadKeyRef.current = reloadKey;
  const handledReloadKeyRef = useRef(reloadKey);
  const ownerKeyRef = useRef(`${ownerType}:${ownerId}`);

  const showError = useCallback(
    (message: string) => setActionError(message),
    [],
  );
  const notifySuccess = useCallback(
    (message: string) => {
      setActionError(null);
      showSuccess(message);
    },
    [showSuccess],
  );

  useEffect(() => {
    let cancelled = false;
    ownerKeyRef.current = `${ownerType}:${ownerId}`;
    handledReloadKeyRef.current = reloadKeyRef.current;
    setIsLoading(true);
    setLoadError(false);
    setActionError(null);
    setItems([]);
    setMentionOptions([]);
    setPrevious({ hasPrevious: false, loading: false });
    void (async () => {
      try {
        const [result, users] = await Promise.all([
          fetchCommonComments(ownerType, ownerId, { limit: 3 }),
          // 멘션 후보 조회 실패는 댓글 표시를 막지 않도록 빈 목록으로 대체한다.
          fetchCommonMentionUsers(ownerType, ownerId).catch(
            () => [] as CommentMentionOption[],
          ),
        ]);
        if (cancelled) return;
        const comments = toOwnerCommentTree(result.comments);
        setItems([
          {
            id: ownerId,
            comments,
            commentCount: result.resultCnt || countComments(comments),
          },
        ]);
        setMentionOptions(users);
        setPrevious({
          hasPrevious: result.hasPrevious,
          cursor: result.nextBeforeCommentId,
          loading: false,
        });
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
        if (!cancelled) onSettledRef.current?.(ownerId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerType, ownerId]);

  // 화면(스피너·목록)을 유지한 채 최신 첫 페이지로 조용히 교체한다. 실패하면 기존 목록을 그대로 둔다.
  const refreshQuietly = useCallback(async () => {
    const requestKey = `${ownerType}:${ownerId}`;
    try {
      const result = await fetchCommonComments(ownerType, ownerId, { limit: 3 });
      if (ownerKeyRef.current !== requestKey) return;
      const comments = toOwnerCommentTree(result.comments);
      setItems([
        {
          id: ownerId,
          comments,
          commentCount: result.resultCnt || countComments(comments),
        },
      ]);
      setPrevious({
        hasPrevious: result.hasPrevious,
        cursor: result.nextBeforeCommentId,
        loading: false,
      });
    } catch {
      // 조용한 갱신 실패는 무시한다(기존 목록 유지).
    }
  }, [ownerType, ownerId]);

  // 저장 등으로 본문이 갱신되면 최신 댓글(시스템 댓글 포함)로 조용히 교체한다.
  useEffect(() => {
    if (handledReloadKeyRef.current === reloadKey) return;
    handledReloadKeyRef.current = reloadKey;
    void refreshQuietly();
  }, [reloadKey, refreshQuietly]);

  const {
    handleAddComment,
    handleUpdateComment,
    handleDeleteComment,
    handleLoadPreviousComments,
    handleDownloadCommentAttachment,
    handleDeleteCommentAttachment,
  } = useOwnerComments<OwnerCommentHost>({
    ownerType,
    fileOwnerType: `${ownerType}_COMMENT` as CommonOwnerType,
    setItems,
    showError,
    showSuccess: notifySuccess,
    pruneDeletedWithoutReplies: true,
  });

  const item = items[0];
  const comments = item?.comments ?? [];
  const commentCount = item?.commentCount ?? 0;

  // resultCnt는 삭제되지 않은 루트 댓글 총수다. 로드된 루트(삭제 표시 제외)만 빼서 남은 수를 구한다.
  // 계산 결과가 0 이하이면(서버가 개수를 주지 않았거나 어긋난 경우) 숫자를 숨겨 버튼이 사라지지 않게 한다.
  const loadedRootCount = comments.filter((comment) => !comment.isDeleted).length;
  const computedRemaining = commentCount - loadedRootCount;
  const remainingPreviousCount =
    previous.hasPrevious && computedRemaining <= 0 ? undefined : computedRemaining;

  const loadPrevious = async () => {
    const cursor = previous.cursor ?? comments[0]?.id;
    if (cursor == null || previous.loading) return;
    const requestKey = ownerKeyRef.current;
    setPrevious((current) => ({ ...current, loading: true }));
    try {
      const result = await handleLoadPreviousComments(ownerId, cursor);
      if (ownerKeyRef.current !== requestKey) return;
      setItems((current) =>
        current.map((host) => ({
          ...host,
          comments: [...result.comments, ...(host.comments ?? [])],
        })),
      );
      setPrevious({
        hasPrevious: result.hasPrevious,
        cursor: result.nextBeforeCommentId,
        loading: false,
      });
    } catch {
      if (ownerKeyRef.current !== requestKey) return;
      setActionError('이전 댓글을 불러오지 못했습니다.');
      setPrevious((current) => ({ ...current, loading: false }));
    }
  };

  return (
    <Box
      component="section"
      aria-label="댓글"
      data-testid="owner-comments-section"
    >
      {/* 상세 카드(bordered PostDetailPanel) 안쪽 패딩을 상쇄해 구분선을 카드 양 끝까지 확장한다 */}
      <Divider sx={{ mx: { xs: -1.5, sm: -2 }, mb: 1.5 }} />
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
        {`댓글 (${commentCount})`}
      </Typography>
      {isLoading ? (
        onSettled ? null : <AppLoadingSpinner aria-label="댓글 불러오는 중" />
      ) : loadError ? (
        <Alert severity="error">댓글을 불러오지 못했습니다.</Alert>
      ) : (
        <>
          {actionError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {actionError}
            </Alert>
          )}
          <FeedCommentsSection
            showPrevious={previous.hasPrevious}
            remainingPreviousCount={remainingPreviousCount}
            isLoadingPrevious={previous.loading}
            onLoadPrevious={() => void loadPrevious()}
          >
            <CommentThread
              comments={comments as FeedCommentItem[]}
              commentListSx={FEED_COMMENT_LIST_SX}
              onSubmitComment={async (
                content,
                files,
                mentionedUserIds,
                mentionAll,
              ) => {
                await handleAddComment(
                  ownerId,
                  content,
                  undefined,
                  files,
                  undefined,
                  { mentionedUserIds, mentionAll },
                );
              }}
              onSubmitReply={async (
                commentId,
                content,
                files,
                rootCommentId,
                mentionedUserIds,
                mentionAll,
              ) => {
                await handleAddComment(
                  ownerId,
                  content,
                  rootCommentId,
                  files,
                  commentId,
                  { mentionedUserIds, mentionAll },
                );
              }}
              onEditComment={async (commentId, content, files) => {
                await handleUpdateComment(ownerId, commentId, content, files);
              }}
              onDeleteComment={async (commentId) => {
                // 삭제 성공 시 화면(목록)에서만 반영한다. 서버 재조회는 하지 않는다.
                await handleDeleteComment(ownerId, commentId);
              }}
              onDownloadAttachment={handleDownloadCommentAttachment}
              onDeleteAttachment={async (commentId, attachmentId) => {
                await handleDeleteCommentAttachment(
                  ownerId,
                  commentId,
                  attachmentId,
                );
              }}
              isDark={isDark}
              showComposer
              placeholder="줄바꿈 Shift+Enter, 입력 Enter"
              composerLabel="댓글 입력"
              submitLabel="등록"
              mentionOptions={mentionOptions}
              enableMentions
              renderContentPreview={renderContentPreview}
            />
          </FeedCommentsSection>
        </>
      )}
    </Box>
  );
}

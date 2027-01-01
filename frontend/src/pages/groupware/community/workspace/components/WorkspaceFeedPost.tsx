import { useMemo, useState } from 'react';
import MoreVert from '@mui/icons-material/MoreVert';
import { Alert, Box, Chip, Divider, IconButton, Menu, MenuItem, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { AttachmentList } from '../../../../../shared/components/feed/AttachmentList';
import { ChangeHistoryDialog } from '../../../../../shared/components/change-history/ChangeHistoryDialog';
import { CommentThread, type CommentMentionOption, type FeedCommentItem } from '../../../../../shared/components/feed/CommentThread';
import { DocumentLinkPreviews } from '../../../documents/write/components/DocumentLinkPreviews';
import { FeedBodyContent } from '../../../../../shared/components/feed/FeedBodyContent';
import { FeedCard } from '../../../../../shared/components/feed/FeedCard';
import { FEED_COMMENT_LIST_SX, FeedEngagementSection } from '../../../../../shared/components/feed/FeedEngagementSection';
import { ImageViewerDialog } from '../../../../../shared/components/ImageViewerDialog';
import { useDocumentReaction } from '../../../../../shared/hooks/useDocumentReaction';
import { formatInboxDateTime } from '../../../shared/utils/formatInboxDateTime';
import { authorLabel, buildBodyView, countComments, toFeedComments } from '../data/workspaceFeedAdapter';
import { useWorkspaceAttachmentUrls } from '../hooks/useWorkspaceAttachmentUrls';
import { columnChipProps } from './columnColorStyles';
import { PollSection } from '../../../../../shared/components/poll';
import { usePostReadCount } from '../hooks/usePostReadCount';
import { fieldText, layoutByRole } from '../data/roomFields';
import { ProgressBar } from './ProgressValue';
import type { WorkspaceAttachment, WorkspaceComment, WorkspacePost, WorkspaceRoom } from '../types/workspace.types';

// 피드 목록과 우측 상세 패널이 같은 카드를 쓴다(상세가 피드와 달라 보이지 않도록 분기를 두지 않는다).
type WorkspaceFeedPostProps = {
  room: WorkspaceRoom;
  post: WorkspacePost;
  currentUserId: string;
  canWrite: boolean;
  onAddComment: (
    postId: string,
    parentCommentId: string | null,
    html: string,
    files: File[],
    mentionedUserIds: number[],
    mentionAll: boolean,
  ) => Promise<void> | void;
  onEditComment: (postId: string, commentId: string, html: string, files: File[], mentionedUserIds?: number[], mentionAll?: boolean) => Promise<void> | void;
  onDeleteComment: (postId: string, commentId: string) => Promise<void> | void;
  onDownloadAttachment: (attachment: WorkspaceAttachment) => void;
  /** 작성자, 또는 항목이 있는 방의 작성 권한자에게 수정 버튼을 보여준다. */
  onEditPost?: (post: WorkspacePost) => void;
  /** 작성자 또는 방 관리자에게 삭제 버튼을 보여준다. */
  onDeletePost?: (post: WorkspacePost) => void;
  /** 링크 복사. 읽기 권한 구성원도 쓸 수 있어 수정 조건과 별도로 메뉴에 노출한다. */
  onSharePost?: (post: WorkspacePost) => void;
  commentError?: string;
  /** 방을 읽을 수 있는 사용자만 담긴 멘션 후보. 비어 있으면 후보 없이 입력만 된다. */
  mentionOptions?: CommentMentionOption[];
};

const INITIAL_VISIBLE_COMMENTS = 3;

/** 삭제·시스템 댓글을 뺀 댓글 수(답글 포함). */
const countFeedComments = (comments: FeedCommentItem[]): number =>
  comments.reduce(
    (sum, comment) => sum + (comment.isDeleted || comment.isSystemEvent ? 0 : 1) + countFeedComments(comment.replies ?? []),
    0,
  );

const findComment = (comments: WorkspaceComment[], id: string): WorkspaceComment | undefined => {
  for (const comment of comments) {
    if (comment.id === id) return comment;
    const nested = findComment(comment.replies, id);
    if (nested) return nested;
  }
  return undefined;
};

export function WorkspaceFeedPost({
  room,
  post,
  currentUserId,
  canWrite,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onDownloadAttachment,
  onEditPost,
  onDeletePost,
  onSharePost,
  commentError,
  mentionOptions = [],
}: WorkspaceFeedPostProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const getAttachmentUrl = useWorkspaceAttachmentUrls();
  const [isBodyExpanded, setIsBodyExpanded] = useState(false);
  const reaction = useDocumentReaction({
    targetType: 'WORKSPACE_POST',
    targetId: Number(post.id),
    initial: {
      likeCount: post.likeCount ?? 0,
      liked: Boolean(post.liked),
      bookmarked: Boolean(post.bookmarked),
    },
  });
  const { ref: readRef, readCount } = usePostReadCount(post.id);
  const [showAllComments, setShowAllComments] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [selectedImage, setSelectedImage] = useState<{ src: string; alt: string } | null>(null);

  const bodyView = useMemo(() => buildBodyView(post.body), [post.body]);
  const postColumn = room.columns.find((column) => column.id === post.columnId);
  const columnName = postColumn?.name;
  const columnChip = columnChipProps(postColumn?.color);
  // 문서작성·공지사항 상단 칩과 같은 높이·모서리·굵기를 쓴다.
  const statusChip = columnName ? (
    <Chip size="small" variant="outlined" label={columnName} {...columnChip} sx={{ ...columnChip.sx, height: 28, borderRadius: '4px', fontWeight: 700 }} />
  ) : null;
  const commentCount = countComments(post.comments);
  const author = authorLabel(post.authorName);
  const date = formatInboxDateTime(post.createdAt);
  const allFeedComments = toFeedComments(post.comments, { currentUserId, canEdit: canWrite, getAttachmentUrl });
  // 공지사항과 같게: 최근 댓글 3개만 먼저 보이고, '이전 댓글 보기 (남은 개수)'로 나머지를 펼친다.
  const feedComments =
    showAllComments || allFeedComments.length <= INITIAL_VISIBLE_COMMENTS
      ? allFeedComments
      : allFeedComments.slice(-INITIAL_VISIBLE_COMMENTS);
  const remainingPreviousCount = countFeedComments(allFeedComments) - countFeedComments(feedComments);

  const attachmentFiles = post.attachments.map((attachment, index) => ({
    id: String(index),
    name: attachment.name,
    size: attachment.size,
    mimeType: attachment.type,
    previewUrl: getAttachmentUrl(attachment),
  }));
  // 이미지 첨부는 문서작성의 본문 이미지처럼 보인다: 접으면 미리보기 줄, 펼치면 본문 아래에 크게.
  const imageFiles = attachmentFiles.filter((file) => file.mimeType.startsWith('image/'));
  const hasImageFiles = imageFiles.length > 0;
  const largeImages = hasImageFiles ? (
    <Stack data-testid="workspace-attachment-images" spacing={1.5} useFlexGap sx={{ mb: 1.5, alignItems: 'flex-start' }}>
      {imageFiles.map((file) =>
        file.previewUrl ? (
          <Box
            key={file.id}
            component="button"
            type="button"
            aria-label={`첨부 이미지 크게 보기: ${file.name}`}
            onClick={() => setSelectedImage({ src: file.previewUrl ?? '', alt: file.name })}
            sx={{
              display: 'block',
              maxWidth: '100%',
              p: 0,
              border: 0,
              bgcolor: 'transparent',
              cursor: 'zoom-in',
            }}
          >
            <Box component="img" src={file.previewUrl} alt={file.name} sx={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
          </Box>
        ) : null,
      )}
    </Stack>
  ) : null;

  const fieldLayout = layoutByRole(room.fields ?? [], room);
  const fieldLines = fieldLayout.fields
    .map((field) => ({ key: field.key, name: field.name, text: fieldText(field, post.values ?? {}, post.labels ?? {}), progress: field.type === 'PROGRESS' }))
    .filter((line) => line.text !== '');
  const isAuthor = post.authorId === currentUserId;
  const canEditPost = Boolean(onEditPost) && canWrite && (isAuthor || (room.fields?.length ?? 0) > 0);
  const canDeletePost = Boolean(onDeletePost) && canWrite && (isAuthor || room.myLevel === 'admin');

  // spacing 대신 useFlexGap(gap)을 써야 아래 구분선에 준 음수 여백이 Stack의 margin 규칙에 덮어써지지 않는다.
  const content = (
    <Stack ref={readRef} spacing={1.5} useFlexGap sx={{ minWidth: 0 }}>
      {fieldLines.length > 0 ? (
        <Box component="dl" data-testid="workspace-post-fields" sx={{ display: 'grid', gridTemplateColumns: { xs: 'max-content minmax(0, 1fr)', sm: 'repeat(2, max-content minmax(0, 1fr))' }, alignItems: 'center', columnGap: 1.5, rowGap: 0.5, m: 0 }}>
          {fieldLines.map((line) => (
            <Box key={line.key} sx={{ display: 'contents' }}>
              <Typography component="dt" variant="body2" color="text.secondary" sx={{ gridColumnStart: fieldLayout.rowStarts.has(line.key) ? 1 : undefined }}>{line.name}</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {line.progress ? <Box sx={{ maxWidth: 320 }}><ProgressBar label={line.name} value={Number(line.text)} color={postColumn?.color} /></Box> : line.text}
              </Typography>
            </Box>
          ))}
        </Box>
      ) : null}
      {bodyView.expandedHtml || hasImageFiles ? (
        <FeedBodyContent
          hasMore={bodyView.hasMore || hasImageFiles}
          expandedExtra={largeImages}
          isExpanded={isBodyExpanded}
          onToggleExpand={() => setIsBodyExpanded((expanded) => !expanded)}
          contentTestId="workspace-post-body"
          richText={{
            collapsedHtml: bodyView.collapsedHtml,
            expandedHtml: bodyView.expandedHtml,
            images: [
              ...bodyView.images,
              ...imageFiles.flatMap((file) => (file.previewUrl ? [{ src: file.previewUrl, alt: file.name }] : [])),
            ],
            onOpenImage: setSelectedImage,
          }}
        />
      ) : null}
      <DocumentLinkPreviews html={post.body} testId="workspace-post-link-previews" />
      <PollSection ownerType="WORKSPACE_POST" ownerId={Number(post.id)} />
      <AttachmentList
        testId="workspace-attachment-list"
        files={attachmentFiles}
        showActions
        showImagePreview={false}
        onDownload={(id) => {
          const attachment = post.attachments[Number(id)];
          if (attachment) onDownloadAttachment(attachment);
        }}
      />
      {/* 반응 줄 → 좌우 끝까지 닿는 구분선 → 댓글. 문서관리·공지사항과 같은 공통 컴포넌트를 쓴다. 위쪽은 Stack gap(12px) 때문에 4px 줄여 8px로 맞춘다. */}
      <FeedEngagementSection
        sx={{ mt: -0.5 }}
        reaction={{
          liked: reaction.state.liked,
          likeCount: reaction.state.likeCount,
          bookmarked: reaction.state.bookmarked,
          commentCount,
          onToggleLike: () => void reaction.toggleLike(),
          onToggleBookmark: () => void reaction.toggleBookmark(),
          isDark,
        }}
        comments={{
          showPrevious: remainingPreviousCount > 0,
          remainingPreviousCount,
          onLoadPrevious: () => setShowAllComments(true),
        }}
      >
        {reaction.error ? (
          <Alert severity="error" sx={{ mb: 1 }}>
            {reaction.error}
          </Alert>
        ) : null}
        {commentError ? (
          <Alert severity="error" sx={{ mb: 1 }}>
            {commentError}
          </Alert>
        ) : null}
        <CommentThread
          comments={feedComments}
          showComposer={canWrite}
          enableMentions
          mentionOptions={mentionOptions}
          renderContentPreview={(html) => <DocumentLinkPreviews html={html} testId="workspace-comment-link-previews" />}
          onSubmitComment={(html, files, mentionedUserIds = [], mentionAll = false) =>
            onAddComment(post.id, null, html, files, mentionedUserIds, mentionAll)
          }
          onSubmitReply={(commentId, html, files, _rootCommentId, mentionedUserIds = [], mentionAll = false) =>
            onAddComment(post.id, String(commentId), html, files, mentionedUserIds, mentionAll)
          }
          onEditComment={(commentId, html, files, mentionedUserIds, mentionAll) =>
            onEditComment(post.id, String(commentId), html, files, mentionedUserIds, mentionAll)
          }
          onDeleteComment={(commentId) => onDeleteComment(post.id, String(commentId))}
          onDownloadAttachment={(commentId, attachmentId) => {
            const attachment = findComment(post.comments, String(commentId))?.attachments?.[Number(attachmentId)];
            if (attachment) onDownloadAttachment(attachment);
          }}
          onOpenAttachmentImage={setSelectedImage}
          commentListSx={FEED_COMMENT_LIST_SX}
        />
      </FeedEngagementSection>
      <ChangeHistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        docType="WORKSPACE_POST"
        docId={Number(post.id)}
        description={post.docNo ? `문서번호: ${post.docNo}` : undefined}
      />
      <ImageViewerDialog
        open={selectedImage !== null}
        src={selectedImage?.src ?? ''}
        alt={selectedImage?.alt}
        onClose={() => setSelectedImage(null)}
      />
    </Stack>
  );

  return (
    <FeedCard
      author={author}
      authorProfileImageUrl={post.authorProfileImage}
      meta={readCount === null ? date : `${date} · 읽음 ${readCount}`}
      badges={statusChip}
      actions={
        (
          <>
            <IconButton aria-label="글 더보기" size="small" onClick={(event) => setMenuAnchor(event.currentTarget)}>
              <MoreVert fontSize="small" />
            </IconButton>
            <Menu anchorEl={menuAnchor} open={menuAnchor !== null} onClose={() => setMenuAnchor(null)}>
              {onSharePost ? (
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null);
                    onSharePost(post);
                  }}
                >
                  문서 공유하기
                </MenuItem>
              ) : null}
              {onSharePost && (canEditPost || canDeletePost) ? <Divider /> : null}
              {canEditPost && onEditPost ? (
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null);
                    onEditPost(post);
                  }}
                >
                  글 수정
                </MenuItem>
              ) : null}
              {canDeletePost && onDeletePost ? (
                <MenuItem
                  sx={{ color: 'error.main' }}
                  onClick={() => {
                    setMenuAnchor(null);
                    onDeletePost(post);
                  }}
                >
                  삭제
                </MenuItem>
              ) : null}
              <MenuItem
                onClick={() => {
                  setMenuAnchor(null);
                  setHistoryOpen(true);
                }}
              >
                이력보기
              </MenuItem>
            </Menu>
          </>
        )
      }
      title={post.title}
      isDark={isDark}
      testId="workspace-feed-card"
    >
      {content}
    </FeedCard>
  );
}

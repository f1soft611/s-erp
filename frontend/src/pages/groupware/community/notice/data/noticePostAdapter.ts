import {
  toOwnerCommentTree,
  toPlainText,
} from '../../../../../shared/comments/ownerCommentTree';
import { getStoredAuth } from '../../../../../shared/services/authService';
import type {
  NoticeCommentItem,
  NoticeFeedItem,
  NoticeBoardPostApi,
} from '../types/community.types';

export { toPlainText };
export const toNoticeCommentTree = toOwnerCommentTree;

const formatNoticeMeta = (post: NoticeBoardPostApi): string => {
  const writerName = post.writerName || '관리자';
  const createdAt = post.createdAt
    ? new Date(post.createdAt).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    : '날짜 미상';
  const viewCount = Number(post.viewCount ?? 0);
  return `${writerName} · ${createdAt} · 조회 ${viewCount}`;
};

const countNestedComments = (comments: NoticeCommentItem[] = []): number =>
  comments.filter((comment) => !comment.isDeleted).length;

export function mapNoticePost(
  post: NoticeBoardPostApi,
  noticeGubunNames = new Map<string, string>(),
): NoticeFeedItem {
  const editorHtml = post.contentsHtml ?? post.contents ?? '';
  const bodyText = toPlainText(editorHtml || post.contentsText || '');
  const summaryText =
    bodyText.replace(/\s+/g, ' ').trim() || '공지 내용을 확인해 주세요.';
  const bodyHtml = editorHtml.trim();
  const attachments = (post.attachments ?? [])
    .filter((attachment) => attachment.fileUsageType !== 'EMBEDDED')
    .map((attachment) => ({
      id: String(
        attachment.boardFileId ??
          attachment.fileName ??
          attachment.objectKey ??
          Math.random(),
      ),
      name: attachment.fileName ?? '첨부파일',
      size: Number(attachment.fileSize ?? 0) || undefined,
      boardFileId: attachment.boardFileId,
      objectKey: attachment.objectKey,
      bucketName: attachment.bucketName,
    }));
  const comments = toOwnerCommentTree(post.comments ?? []);
  const categoryName =
    (post.noticeGubunCode
      ? noticeGubunNames.get(post.noticeGubunCode)
      : undefined) ??
    post.noticeGubunCode ??
    '공지';

  return {
    id: Number(post.postId ?? 0),
    docNo: post.docNo ?? undefined,
    writerId: post.writerId ?? undefined,
    writerProfileImage: post.writerProfileImage,
    isPostOwner: Boolean(
      post.writerId &&
      getStoredAuth()?.userId &&
      String(post.writerId) === String(getStoredAuth()?.userId),
    ),
    title: post.title ?? '제목 없음',
    viewCount: Number(post.viewCount ?? 0) || 0,
    createdAt: post.createdAt,
    noticeGubunCode: post.noticeGubunCode ?? undefined,
    noticeGubunName: categoryName,
    meta: formatNoticeMeta(post),
    state: categoryName,
    summary: summaryText,
    summaryHtml: bodyHtml,
    body: bodyText || '공지 내용을 확인해 주세요.',
    bodyHtml,
    attachments: attachments.map((attachment) => attachment.name),
    attachmentDetails: attachments,
    comments,
    commentCount:
      post.commentCount == null
        ? countNestedComments(comments)
        : Number(post.commentCount) || 0,
    hasPreviousComments: post.hasPreviousComments,
    nextBeforeCommentId: post.nextBeforeCommentId,
    likeCount: Number(post.likeCount ?? 0) || 0,
    liked: Boolean(post.liked),
    bookmarked: Boolean(post.bookmarked),
    isPinned: post.isPinned ?? 'N',
    loginPopupYn: post.loginPopupYn ?? 'N',
    popupEndDate: post.popupEndDate,
  };
}

import { getStoredAuth } from '../services/authService';
import type { CommonFileItem } from '../services/commonContentApi';
import {
  CHANGE_ACTION_COLORS,
  CHANGE_ACTION_LABELS,
  type ChangeActionCd,
} from '../types/changeHistory';

export type OwnerCommentItem = {
  id: number;
  author: string;
  authorProfileImageUrl?: string | null;
  time: string;
  createdAt?: string;
  content: string;
  isDeleted?: boolean;
  isEditable?: boolean;
  isSystemEvent?: boolean;
  systemEventBadge?: {
    label: string;
    color: 'success' | 'warning' | 'error';
    variant?: undefined;
  };
  attachments?: Array<{
    id: string;
    name: string;
    size?: number;
    mimeType?: string;
    previewUrl?: string;
    previewError?: string;
  }>;
  replies?: OwnerCommentItem[];
};

export const toPlainText = (value = '') =>
  value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?p\s*>/gi, '\n')
    .replace(/<\/?li\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// 변경 이력 패널(ChangeHistoryPanel)과 같은 라벨·색상·채움형 Chip으로 통일한다.
const SYSTEM_EVENT_ACTIONS: Record<string, ChangeActionCd> = {
  DOC_CREATED: 'CREATE',
  DOC_UPDATED: 'UPDATE',
  DOC_DELETED: 'DELETE',
};

export const toSystemEventBadge = (
  eventType: string,
): OwnerCommentItem['systemEventBadge'] => {
  const action = SYSTEM_EVENT_ACTIONS[eventType];
  return action
    ? { label: CHANGE_ACTION_LABELS[action], color: CHANGE_ACTION_COLORS[action] }
    : undefined;
};

const formatCommentTime = (value: string | Date | null | undefined): string => {
  if (!value) return '방금';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '방금';
  return date.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const toOwnerCommentTree = (
  records: Array<{
    commentId?: number | string | null;
    parentCommentId?: number | string | null;
    commentType?: string | null;
    eventType?: string | null;
    deletedYn?: string | null;
    writerName?: string | null;
    writerId?: string | null;
    writerProfileImage?: string | null;
    content?: string | null;
    createdAt?: string | Date | null;
    attachments?: CommonFileItem[];
  }> = [],
): OwnerCommentItem[] => {
  const commentMap = new Map<number, OwnerCommentItem>();
  const roots: OwnerCommentItem[] = [];

  records.forEach((record) => {
    const commentId = Number(record.commentId ?? 0);
    if (!commentId) return;
    commentMap.set(commentId, {
      id: commentId,
      author:
        record.deletedYn === 'Y'
          ? '삭제된 댓글'
          : record.writerName || record.writerId || '사용자',
      authorProfileImageUrl:
        record.deletedYn === 'Y' ? null : record.writerProfileImage,
      time: formatCommentTime(record.createdAt),
      createdAt:
        typeof record.createdAt === 'string'
          ? record.createdAt
          : record.createdAt?.toJSON() ?? undefined,
      content:
        record.deletedYn === 'Y'
          ? '[작성자에 의해 삭제 되었습니다.]'
          : (record.content ?? ''),
      isDeleted: record.deletedYn === 'Y',
      isEditable:
        record.commentType !== 'SYSTEM' &&
        record.deletedYn !== 'Y' &&
        Boolean(record.writerId) &&
        record.writerId === getStoredAuth()?.userId,
      ...(record.commentType === 'SYSTEM'
        ? {
            isSystemEvent: true,
            systemEventBadge: toSystemEventBadge(record.eventType ?? ''),
          }
        : {}),
      attachments: (record.attachments ?? []).map((file) => ({
        id: String(file.fileId ?? file.objectKey ?? file.fileName ?? ''),
        name: file.fileName ?? '첨부파일',
        size: Number(file.fileSize ?? 0) || undefined,
        mimeType: file.mimeType ?? file.contentType ?? undefined,
      })),
      replies: [],
    });
  });

  records.forEach((record) => {
    const item = commentMap.get(Number(record.commentId ?? 0));
    if (!item) return;
    const parentCommentId =
      record.parentCommentId == null ? null : Number(record.parentCommentId);
    if (parentCommentId && commentMap.has(parentCommentId)) {
      const parent = commentMap.get(parentCommentId);
      if (parent) {
        parent.replies = [...(parent.replies ?? []), item];
        return;
      }
    }
    roots.push(item);
  });

  return roots;
};

export const appendCommentToTree = (
  comments: OwnerCommentItem[] = [],
  parentCommentId: number | string | null | undefined,
  comment: OwnerCommentItem,
): OwnerCommentItem[] => {
  if (parentCommentId == null) return [...comments, comment];
  return comments.map((current) =>
    String(current.id) === String(parentCommentId)
      ? { ...current, replies: [...(current.replies ?? []), comment] }
      : {
          ...current,
          replies: appendCommentToTree(
            current.replies ?? [],
            parentCommentId,
            comment,
          ),
        },
  );
};

export const insertReplyAfter = (
  comments: OwnerCommentItem[] = [],
  targetCommentId: number | string,
  comment: OwnerCommentItem,
): OwnerCommentItem[] => {
  const nextComments: OwnerCommentItem[] = [];
  comments.forEach((current) => {
    nextComments.push(current);
    if (String(current.id) === String(targetCommentId)) {
      nextComments.push({ ...comment, replies: [] });
      return;
    }
    if (current.replies?.length) {
      nextComments[nextComments.length - 1] = {
        ...current,
        replies: insertReplyAfter(current.replies, targetCommentId, comment),
      };
    }
  });
  return nextComments;
};

export const updateCommentInTree = (
  comments: OwnerCommentItem[] = [],
  commentId: number | string,
  content: string,
  attachments?: OwnerCommentItem['attachments'],
): OwnerCommentItem[] =>
  comments.map((comment) =>
    String(comment.id) === String(commentId)
      ? {
          ...comment,
          content,
          ...(attachments
            ? { attachments: [...(comment.attachments ?? []), ...attachments] }
            : {}),
        }
      : {
          ...comment,
          replies: updateCommentInTree(
            comment.replies ?? [],
            commentId,
            content,
            attachments,
          ),
        },
  );

/** 재시도로 올라간 첨부 한 건을 해당 댓글에 붙인다. */
export const appendAttachmentInCommentTree = (
  comments: OwnerCommentItem[] = [],
  commentId: number | string,
  attachment: NonNullable<OwnerCommentItem['attachments']>[number],
): OwnerCommentItem[] =>
  comments.map((comment) =>
    String(comment.id) === String(commentId)
      ? { ...comment, attachments: [...(comment.attachments ?? []), attachment] }
      : { ...comment, replies: appendAttachmentInCommentTree(comment.replies ?? [], commentId, attachment) },
  );

export const deleteCommentFromTree = (
  comments: OwnerCommentItem[] = [],
  commentId: number | string,
  options: { pruneWhenNoReplies?: boolean } = {},
): OwnerCommentItem[] => {
  const targetId = String(commentId);
  // 서버는 답글이 없는 삭제 댓글을 목록에서 제외한다. 같은 결과를 미리 반영해 '삭제됨' 문구가 깜빡이지 않게 한다.
  const source = options.pruneWhenNoReplies
    ? comments.filter(
        (comment) =>
          String(comment.id) !== targetId ||
          (comment.replies ?? []).length > 0,
      )
    : comments;
  const mapped = source.map((comment) => {
    if (String(comment.id) === targetId) {
      return {
        ...comment,
        author: '삭제된 댓글',
        content: '[작성자에 의해 삭제 되었습니다.]',
        isDeleted: true,
        isEditable: false,
        attachments: [],
      };
    }
    return {
      ...comment,
      replies: deleteCommentFromTree(comment.replies ?? [], commentId, options),
    };
  });
  // 삭제된 부모의 마지막 답글이 지워지면 서버 목록에서 스레드 전체가 사라지므로 같은 결과를 미리 반영한다.
  return options.pruneWhenNoReplies
    ? mapped.filter(
        (comment) =>
          !(comment.isDeleted && (comment.replies ?? []).length === 0) ||
          String(comment.id) === targetId,
      )
    : mapped;
};

export const removeAttachmentFromCommentTree = (
  comments: OwnerCommentItem[] = [],
  commentId: number | string,
  attachmentId: string,
): OwnerCommentItem[] =>
  comments.map((comment) =>
    String(comment.id) === String(commentId)
      ? {
          ...comment,
          attachments: (comment.attachments ?? []).filter(
            (attachment) => String(attachment.id) !== String(attachmentId),
          ),
        }
      : {
          ...comment,
          replies: removeAttachmentFromCommentTree(
            comment.replies ?? [],
            commentId,
            attachmentId,
          ),
        },
  );

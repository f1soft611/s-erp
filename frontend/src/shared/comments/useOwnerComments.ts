import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  createCommonComment,
  deleteCommonComment,
  deleteCommonFile,
  downloadCommonFile,
  fetchCommonComments,
  uploadCommonFile,
  updateCommonComment,
} from '../services/commonContentApi';
import type {
  CommonCommentMentions,
  CommonFileItem,
  CommonOwnerType,
} from '../services/commonContentApi';
import {
  appendAttachmentInCommentTree,
  appendCommentToTree,
  deleteCommentFromTree,
  insertReplyAfter,
  removeAttachmentFromCommentTree,
  toOwnerCommentTree,
  toPlainText,
  updateCommentInTree,
} from './ownerCommentTree';
import type { OwnerCommentItem } from './ownerCommentTree';
import { uploadEach } from '../components/feed/attachmentUpload';

export type OwnerCommentHost = {
  id: number;
  comments?: OwnerCommentItem[];
  commentCount?: number | null;
};

type UseOwnerCommentsOptions<T extends OwnerCommentHost> = {
  ownerType: CommonOwnerType;
  fileOwnerType: CommonOwnerType;
  setItems: Dispatch<SetStateAction<T[]>>;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
  /** true면 답글이 없는 삭제 댓글을 즉시 목록에서 제거한다(서버 목록과 동일). 기본은 '삭제됨' 문구 유지. */
  pruneDeletedWithoutReplies?: boolean;
};

const adjustCommentCount = (item: OwnerCommentHost, delta: number): number => {
  const currentCount =
    item.commentCount == null
      ? (item.comments ?? []).filter((comment) => !comment.isDeleted).length
      : Number(item.commentCount) || 0;
  return Math.max(0, currentCount + delta);
};

const toAttachment = (file: CommonFileItem) => ({
  id: String(file.fileId ?? file.objectKey ?? file.fileName ?? ''),
  name: file.fileName ?? '첨부파일',
  size: Number(file.fileSize ?? 0) || undefined,
  mimeType: file.mimeType ?? file.contentType ?? undefined,
});

const toOwnerCommentItem = (
  comment: NonNullable<Parameters<typeof toOwnerCommentTree>[0]>[number],
): OwnerCommentItem | undefined => toOwnerCommentTree([comment])[0];

export function useOwnerComments<T extends OwnerCommentHost>({
  ownerType,
  fileOwnerType,
  setItems,
  showError,
  showSuccess,
  pruneDeletedWithoutReplies = false,
}: UseOwnerCommentsOptions<T>) {
  // 첨부는 글·댓글이 저장된 뒤 한 건씩 올린다. 실패한 파일만 입력창에 남아 재시도한다.
  const uploadCommentFiles = useCallback(
    (noticeId: number, commentId: number | string, files: File[]) =>
      uploadEach(
        files,
        (file) => uploadCommonFile(fileOwnerType, commentId, file),
        (uploaded) =>
          setItems((current) =>
            current.map((item) =>
              item.id === noticeId
                ? { ...item, comments: appendAttachmentInCommentTree(item.comments ?? [], commentId, toAttachment(uploaded)) }
                : item,
            ),
          ),
      ),
    [fileOwnerType, setItems],
  );

  const handleAddComment = useCallback(
    async (
      noticeId: number,
      content: string,
      parentCommentId?: number | string,
      files: File[] = [],
      displayParentCommentId?: number | string,
      mentions?: CommonCommentMentions,
    ) => {
      if (!toPlainText(content).trim()) return;
      try {
        const created = mentions
          ? await createCommonComment(
              ownerType,
              noticeId,
              content,
              parentCommentId,
              mentions,
            )
          : await createCommonComment(
              ownerType,
              noticeId,
              content,
              parentCommentId,
            );
        const createdId = Number(created.commentId ?? 0);
        const { uploaded: uploadedFiles, failed } = await uploadCommentFiles(
          noticeId,
          createdId,
          createdId > 0 ? files : [],
        );
        const nextComment = toOwnerCommentItem({
          ...created,
          attachments: uploadedFiles,
        });
        if (nextComment) {
          setItems((current) =>
            current.map((item) => {
              if (item.id !== noticeId) return item;
              const comments =
                displayParentCommentId != null &&
                String(displayParentCommentId) !== String(parentCommentId)
                  ? insertReplyAfter(
                      item.comments ?? [],
                      displayParentCommentId,
                      nextComment,
                    )
                  : appendCommentToTree(
                      item.comments ?? [],
                      parentCommentId,
                      nextComment,
                    );
              return {
                ...item,
                comments,
                commentCount: adjustCommentCount(item, 1),
              };
            }),
          );
        }
        if (failed.length > 0) {
          showError(`저장했지만 첨부파일 ${failed.length}건을 올리지 못했습니다. 재시도해 주세요.`);
        } else {
          showSuccess(
            parentCommentId != null
              ? '답글이 등록되었습니다.'
              : '댓글이 등록되었습니다.',
          );
        }
        return nextComment;
      } catch (error) {
        showError(
          parentCommentId != null
            ? '답글 저장에 실패했습니다.'
            : '댓글 저장에 실패했습니다.',
        );
        throw error;
      }
    },
    [ownerType, setItems, showError, showSuccess, uploadCommentFiles],
  );

  const handleUpdateComment = useCallback(
    async (
      noticeId: number,
      commentId: number | string,
      content: string,
      files: File[] = [],
      mentions?: CommonCommentMentions,
    ) => {
      if (!toPlainText(content).trim()) return;
      try {
        const updated = mentions
          ? await updateCommonComment(ownerType, noticeId, commentId, content, mentions)
          : await updateCommonComment(ownerType, noticeId, commentId, content);
        const { uploaded, failed } = await uploadCommentFiles(noticeId, commentId, files);
        const nextAttachments = uploaded.map(toAttachment);
        const nextContent = updated.content ?? content;
        setItems((current) =>
          current.map((item) =>
            item.id === noticeId
              ? {
                  ...item,
                  comments: updateCommentInTree(
                    item.comments ?? [],
                    commentId,
                    nextContent,
                    nextAttachments,
                  ),
                }
              : item,
          ),
        );
        if (failed.length > 0) {
          showError(`저장했지만 첨부파일 ${failed.length}건을 올리지 못했습니다. 재시도해 주세요.`);
        } else {
          showSuccess('댓글이 수정되었습니다.');
        }
      } catch (error) {
        showError('댓글 수정에 실패했습니다.');
        throw error;
      }
    },
    [ownerType, setItems, showError, showSuccess, uploadCommentFiles],
  );

  const handleDeleteComment = useCallback(
    async (noticeId: number, commentId: number | string) => {
      try {
        await deleteCommonComment(ownerType, noticeId, commentId);
        setItems((current) =>
          current.map((item) =>
            item.id === noticeId
              ? {
                  ...item,
                  comments: deleteCommentFromTree(
                    item.comments ?? [],
                    commentId,
                    { pruneWhenNoReplies: pruneDeletedWithoutReplies },
                  ),
                  commentCount: adjustCommentCount(item, -1),
                }
              : item,
          ),
        );
        showSuccess('댓글이 삭제되었습니다.');
      } catch (error) {
        showError('댓글 삭제에 실패했습니다.');
        throw error;
      }
    },
    [ownerType, setItems, showError, showSuccess, pruneDeletedWithoutReplies],
  );

  const handleLoadPreviousComments = useCallback(
    async (noticeId: number, beforeCommentId: number | string) => {
      const records = await fetchCommonComments(ownerType, noticeId, {
        limit: 100,
        beforeCommentId,
      });
      return {
        comments: toOwnerCommentTree(records.comments),
        hasPrevious: records.hasPrevious,
        nextBeforeCommentId: records.nextBeforeCommentId,
      };
    },
    [ownerType],
  );

  const handleDownloadCommentAttachment = useCallback(
    (commentId: number | string, attachmentId: string, fileName?: string) => {
      void downloadCommonFile(fileOwnerType, commentId, attachmentId, fileName);
    },
    [fileOwnerType],
  );

  const handleDeleteCommentAttachment = useCallback(
    async (
      noticeId: number,
      commentId: number | string,
      attachmentId: string,
    ) => {
      try {
        await deleteCommonFile(fileOwnerType, commentId, attachmentId);
        setItems((current) =>
          current.map((item) =>
            item.id === noticeId
              ? {
                  ...item,
                  comments: removeAttachmentFromCommentTree(
                    item.comments ?? [],
                    commentId,
                    attachmentId,
                  ),
                }
              : item,
          ),
        );
        showSuccess('댓글 첨부파일이 삭제되었습니다.');
      } catch (error) {
        showError('댓글 첨부파일 삭제에 실패했습니다.');
        throw error;
      }
    },
    [ownerType, fileOwnerType, setItems, showError, showSuccess],
  );

  return {
    handleAddComment,
    handleUpdateComment,
    handleDeleteComment,
    handleLoadPreviousComments,
    handleDownloadCommentAttachment,
    handleDeleteCommentAttachment,
  };
}

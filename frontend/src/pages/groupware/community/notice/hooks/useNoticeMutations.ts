import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  createNoticePost,
  deleteNoticeAttachment,
  deleteNoticePost,
  updateNoticePinned,
  updateNoticePost,
  uploadNoticeAttachment,
} from '../services/noticeBoardService';
import { uploadEach } from '../../../../../shared/components/feed/attachmentUpload';
import { formatPollSyncError } from '../../../../../shared/components/poll';
import type {
  NoticeBoardPostApi,
  NoticeBoardPostSavePayload,
  NoticeComposerSubmitPayload,
  NoticeEditorDraft,
  NoticeFeedItem,
} from '../types/community.types';
import { mapNoticePost, toPlainText } from '../data/noticePostAdapter';
import { sanitizeNoticeBodyHtml } from '../utils/noticeHtml';

type UseNoticeMutationsOptions = {
  setNoticeItems: Dispatch<SetStateAction<NoticeFeedItem[]>>;
  setPinnedNoticeItems?: Dispatch<SetStateAction<NoticeFeedItem[]>>;
  setServerItemRevision: Dispatch<SetStateAction<number>>;
  loadNoticePosts: (options?: {
    silent?: boolean;
    quiet?: boolean;
  }) => Promise<void>;
  noticeGubunNamesRef: { current: Map<string, string> };
  editorDraft: NoticeEditorDraft;
  setEditorDraft: Dispatch<SetStateAction<NoticeEditorDraft>>;
  closeComposer: () => void;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
};

const toNoticeAttachmentApi = (
  attachment: NonNullable<NoticeFeedItem['attachmentDetails']>[number],
): NonNullable<NoticeBoardPostApi['attachments']>[number] => ({
  boardFileId: attachment.boardFileId,
  fileName: attachment.name,
  fileSize: attachment.size,
  objectKey: attachment.objectKey,
  bucketName: attachment.bucketName,
});

export function useNoticeMutations({
  setNoticeItems,
  setPinnedNoticeItems,
  setServerItemRevision,
  loadNoticePosts,
  noticeGubunNamesRef,
  editorDraft,
  setEditorDraft,
  closeComposer,
  showError,
  showSuccess,
}: UseNoticeMutationsOptions) {
  const handleSaveNotice = useCallback(
    async ({
      title,
      body,
      bodyJson,
      bodyText,
      noticeGubunCode,
      loginPopupYn,
      popupEndDate,
      notifyAllYn,
      attachments,
      removedAttachmentIds,
      embeddedImages,
      temporaryImages,
      syncPolls,
    }: NoticeComposerSubmitPayload) => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) return;

      const safeHtml = sanitizeNoticeBodyHtml(body || '<p></p>');
      const safeJson = bodyJson || JSON.stringify({ type: 'doc', content: [] });
      const safeText = (bodyText ?? toPlainText(safeHtml)).trim();
      const updatedDraft = { title: trimmedTitle, body: safeHtml, attachments };
      const existingId = editorDraft.id;
      let attachmentDeletionFailed = false;
      let failedUploadCount = 0;
      let pollSyncError: unknown = null;
      const syncNoticePolls = async (postId: number) => {
        if (!syncPolls) return;
        try {
          await syncPolls(postId);
        } catch (error) {
          pollSyncError = error;
          await loadNoticePosts({ silent: true });
          throw error;
        }
      };
      // 일부가 실패하면 창을 유지한다. 다시 저장하면 같은 글에 실패한 파일만 올린다.
      const uploadNoticeFiles = async (postId: number) => {
        const { uploaded, failed } = await uploadEach(
          attachments
            .map((attachment) => attachment.file)
            .filter((file): file is File => Boolean(file)),
          (file) => uploadNoticeAttachment(postId, file),
        );
        failedUploadCount = failed.length;
        if (failed.length > 0) {
          await loadNoticePosts({ silent: true });
          throw new Error('공지 첨부파일 업로드 실패');
        }
        return uploaded;
      };
      const noticePayload: NoticeBoardPostSavePayload = {
        title: trimmedTitle,
        contents: safeHtml,
        contentsHtml: safeHtml,
        contentsJson: safeJson,
        contentsText: safeText,
        noticeGubunCode,
        loginPopupYn,
        popupEndDate,
        embeddedImages,
        temporaryImages,
      };

      try {
        if (existingId) {
          const updated = await updateNoticePost(existingId, {
            ...noticePayload,
            isPinned: editorDraft.isPinned,
          });
          const uploadedAttachments = await uploadNoticeFiles(existingId);
          // 첨부 삭제는 다시 시도하면 404가 나므로, 실패해도 다시 저장할 수 있는 동기화를 먼저 한다.
          await syncNoticePolls(existingId);
          try {
            for (const boardFileId of removedAttachmentIds) {
              await deleteNoticeAttachment(boardFileId, existingId);
            }
          } catch (error) {
            attachmentDeletionFailed = true;
            throw error;
          }
          const mergeUpdatedNotice = (item: NoticeFeedItem) => {
            if (item.id !== existingId) return item;
            const nextPost: NoticeBoardPostApi = {
              ...updated,
              postId: existingId,
              attachments: [
                ...attachments
                  .filter((attachment) => !attachment.file)
                  .map(toNoticeAttachmentApi),
                ...uploadedAttachments,
              ],
              comments: updated.comments,
              commentCount: updated.commentCount ?? item.commentCount,
              isPinned: updated.isPinned ?? item.isPinned,
            };
            const nextItem = mapNoticePost(
              nextPost,
              noticeGubunNamesRef.current,
            );
            return {
              ...nextItem,
              comments: updated.comments ? nextItem.comments : item.comments,
              commentCount: updated.comments
                ? nextItem.commentCount
                : item.commentCount,
            };
          };
          setNoticeItems((current) => current.map(mergeUpdatedNotice));
          setPinnedNoticeItems?.((current) => current.map(mergeUpdatedNotice));
          setServerItemRevision((revision) => revision + 1);
          showSuccess('공지사항이 수정되었습니다.');
        } else {
          const created = await createNoticePost({ ...noticePayload, notifyAllYn });
          const createdId = Number(created.postId ?? 0);
          if (createdId > 0) {
            // 첨부가 실패해도 글은 남는다. 다시 저장할 때 새 글이 생기지 않게 ID를 기억한다.
            setEditorDraft((current) => ({ ...current, id: createdId }));
            await uploadNoticeFiles(createdId);
            await syncNoticePolls(createdId);
          }
          if (createdId > 0) await loadNoticePosts({ silent: true });
          showSuccess('공지사항이 등록되었습니다.');
        }
      } catch (error) {
        showError(
          pollSyncError
            ? formatPollSyncError(pollSyncError, '공지사항은')
            : failedUploadCount > 0
            ? `저장했지만 첨부파일 ${failedUploadCount}건을 올리지 못했습니다. 다시 저장하면 실패한 파일만 올립니다.`
            : attachmentDeletionFailed
            ? '공지사항 첨부파일 삭제에 실패했습니다.'
            : '공지사항 저장에 실패했습니다.',
        );
        throw error;
      }

      setEditorDraft({
        title: '',
        body: '',
        noticeGubunCode: '',
        attachments: [],
      });
      closeComposer();
      return updatedDraft;
    },
    [
      closeComposer,
      editorDraft.id,
      editorDraft.isPinned,
      loadNoticePosts,
      noticeGubunNamesRef,
      setPinnedNoticeItems,
      setEditorDraft,
      setNoticeItems,
      setServerItemRevision,
      showError,
      showSuccess,
    ],
  );

  const handleDeleteNotice = useCallback(
    async (noticeId: number) => {
      try {
        await deleteNoticePost(noticeId);
        setNoticeItems((current) =>
          current.filter((item) => item.id !== noticeId),
        );
        setPinnedNoticeItems?.((current) =>
          current.filter((item) => item.id !== noticeId),
        );
        showSuccess('공지가 삭제되었습니다.');
      } catch {
        showError('공지 삭제에 실패했습니다.');
      }
    },
    [setNoticeItems, setPinnedNoticeItems, showError, showSuccess],
  );

  const handleConfirmTogglePinned = useCallback(
    async (item: NoticeFeedItem | null) => {
      if (!item) return;
      try {
        await updateNoticePinned(item.id, item.isPinned === 'Y' ? 'N' : 'Y');
        await loadNoticePosts({ silent: true, quiet: true });
        showSuccess(
          item.isPinned === 'Y'
            ? '상단 고정이 해제되었습니다.'
            : '상단 고정으로 설정되었습니다.',
        );
      } catch {
        showError('상단 고정 상태 변경에 실패했습니다.');
      }
    },
    [loadNoticePosts, showError, showSuccess],
  );

  return {
    handleSaveNotice,
    handleDeleteNotice,
    handleConfirmTogglePinned,
  };
}

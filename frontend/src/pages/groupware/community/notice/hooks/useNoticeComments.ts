import type { Dispatch, SetStateAction } from 'react';
import { useOwnerComments } from '../../../../../shared/comments/useOwnerComments';
import type { NoticeFeedItem } from '../types/community.types';

type UseNoticeCommentsOptions = {
  setNoticeItems: Dispatch<SetStateAction<NoticeFeedItem[]>>;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
};

export function useNoticeComments({
  setNoticeItems,
  showError,
  showSuccess,
}: UseNoticeCommentsOptions) {
  return useOwnerComments<NoticeFeedItem>({
    ownerType: 'NOTICE',
    fileOwnerType: 'NOTICE_COMMENT',
    setItems: setNoticeItems,
    showError,
    showSuccess,
  });
}

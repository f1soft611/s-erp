import { Box } from '@mui/material';
import { useState } from 'react';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { validateAttachment } from '../data/attachmentPolicy';
import { sendAttachment } from '../services/messageService';

type Options = {
  onError: (threadId: number, message: string) => void;
  onSent: (threadId: number) => Promise<void>;
};

/** 선택·드롭한 파일을 검사하고, 확인을 받은 뒤 순서대로 보낸다. */
export function useMessageAttachmentSender({ onError, onSent }: Options) {
  const { confirm, dialog } = useCommonConfirmDialog();
  const [uploading, setUploading] = useState(false);

  const sendFiles = async (threadId: number, files: File[]) => {
    if (uploading) return;
    onError(threadId, '');
    const invalid = files.map(validateAttachment).find((message) => message !== null);
    if (invalid) {
      onError(threadId, invalid);
      return;
    }
    const confirmed = await confirm({
      title: '파일을 전송하시겠습니까?',
      description: files.map((file, index) => (
        <Box component="span" key={`${file.name}-${index}`} sx={{ display: 'block', overflowWrap: 'anywhere' }}>
          {file.name}
        </Box>
      )),
    });
    if (!confirmed) return;
    setUploading(true);
    let sent = 0;
    try {
      for (const file of files) {
        try {
          await sendAttachment(threadId, file);
          sent += 1;
        } catch (error) {
          onError(threadId, `${file.name}: ${error instanceof Error ? error.message : '파일을 보내지 못했습니다.'}`);
          break;
        }
      }
      if (sent > 0) await onSent(threadId);
    } catch {
      onError(threadId, '파일은 전송했지만 대화를 새로 불러오지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  return { sendFiles, uploading, dialog };
}

import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import { Box, Button, ButtonBase, CircularProgress, IconButton, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { useNotification } from '../../../../shared/context/notification';
import { formatFileSize, previewMimeType } from '../data/attachmentPolicy';
import { downloadAttachment } from '../services/messageService';
import type { MessageAttachmentInfo } from '../types/message.types';

type MessageAttachmentProps = {
  attachment: MessageAttachmentInfo;
  previewUrl?: string;
  previewFailed: boolean;
};

export function MessageAttachment({ attachment, previewUrl, previewFailed }: MessageAttachmentProps) {
  const { showError } = useNotification();
  const [zoomed, setZoomed] = useState(false);
  const { fileId, fileName, fileSize } = attachment;

  const download = async () => {
    try {
      await downloadAttachment(fileId, fileName);
    } catch {
      showError('첨부파일을 내려받지 못했습니다.');
    }
  };

  if (previewMimeType(fileName) && !previewFailed) {
    if (!previewUrl) {
      return (
        <Box sx={{ width: 160, height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CircularProgress size={20} aria-label={`${fileName} 불러오는 중`} />
        </Box>
      );
    }
    return (
      <>
        <ButtonBase
          aria-label={`${fileName} 크게 보기`}
          onClick={() => setZoomed(true)}
          sx={{ borderRadius: 1, overflow: 'hidden', border: 1, borderColor: 'divider', minWidth: 0 }}
        >
          <Box
            component="img"
            src={previewUrl}
            alt={fileName}
            sx={{ display: 'block', maxWidth: { xs: 200, sm: 260 }, maxHeight: 260 }}
          />
        </ButtonBase>
        <CommonDialog
          open={zoomed}
          onClose={() => setZoomed(false)}
          title={fileName}
          size="lg"
          actions={
            <>
              <Button variant="contained" onClick={() => void download()}>내려받기</Button>
              <Button variant="outlined" onClick={() => setZoomed(false)}>닫기</Button>
            </>
          }
        >
          <Box component="img" src={previewUrl} alt="" sx={{ display: 'block', maxWidth: '100%', mx: 'auto' }} />
        </CommonDialog>
      </>
    );
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center', minWidth: 0, maxWidth: '100%', px: 1.25, py: 1,
        bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1,
      }}
    >
      <InsertDriveFileOutlined color="action" />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{fileName}</Typography>
        <Typography variant="caption" color="text.secondary">{formatFileSize(fileSize)}</Typography>
      </Box>
      <IconButton size="small" aria-label={`${fileName} 내려받기`} onClick={() => void download()}>
        <DownloadOutlined fontSize="small" />
      </IconButton>
    </Stack>
  );
}

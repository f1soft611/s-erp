import { Box, Button, Chip } from '@mui/material';
import { useUploadState, type UploadStatus } from './attachmentUpload';

const PRESENTATION = {
  pending: { label: '대기', color: 'default' },
  uploading: { label: '업로드 중', color: 'info' },
  uploaded: { label: '완료', color: 'success' },
  failed: { label: '실패', color: 'error' },
} as const;

type UploadStatusBadgeProps = {
  /** 올릴 파일. 저장된 첨부는 file 없이 status="uploaded" 를 준다. */
  file?: File;
  status?: UploadStatus;
  /** 화면에 자체 재시도가 있으면 false. */
  retryable?: boolean;
};

export function UploadStatusBadge({ file, status, retryable = true }: UploadStatusBadgeProps) {
  const state = useUploadState(file);
  const current = status ?? state.status;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, ml: 1 }}>
      <Chip
        size="small"
        label={PRESENTATION[current].label}
        color={PRESENTATION[current].color}
        sx={{ height: 22, '& .MuiChip-label': { px: 0.75 } }}
      />
      {retryable && current === 'failed' && state.retry ? (
        <Button
          size="small"
          aria-label={`${file?.name} 업로드 재시도`}
          onClick={() => void state.retry?.()}
          sx={{ minWidth: 0, px: 0.75 }}
        >
          재시도
        </Button>
      ) : null}
    </Box>
  );
}

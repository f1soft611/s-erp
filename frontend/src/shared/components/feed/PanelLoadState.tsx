import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { Box, IconButton, Typography } from '@mui/material';
import type { PanelLoadError } from '../../hooks/useInitialLoadState';
import { PANEL_LOAD_ERROR_MESSAGES } from '../loadErrorMessages';

type PanelLoadStateProps = {
  error: PanelLoadError;
  label: string;
  onRetry?: () => void;
};

/** 상세 패널 안에서 문서를 표시할 수 없을 때 보여 주는 공통 중앙 정렬 상태. 다시 시도는 network·server에만 노출한다. */
export function PanelLoadState({ error, label, onRetry }: PanelLoadStateProps) {
  const retryable = (error === 'network' || error === 'server') && Boolean(onRetry);
  return (
    <Box
      role="alert"
      sx={{
        flex: 1, minHeight: 240, minWidth: 0, width: '100%', boxSizing: 'border-box', p: 2,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 2, color: 'text.primary',
      }}
    >
      <Typography variant="body2" align="center" sx={{ overflowWrap: 'anywhere' }}>
        {PANEL_LOAD_ERROR_MESSAGES[error]}
      </Typography>
      {retryable ? (
        <IconButton aria-label={`${label} 다시 불러오기`} onClick={onRetry}>
          <ReplayOutlined />
        </IconButton>
      ) : null}
    </Box>
  );
}

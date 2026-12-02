import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { Box, IconButton, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { PageLoadError } from '../hooks/useInitialLoadState';
import { PAGE_LOAD_ERROR_MESSAGES } from './loadErrorMessages';

type PageLoadBoundaryProps = {
  error: PageLoadError | null;
  loading: boolean;
  label: string;
  onRetry: () => void;
  children?: ReactNode;
};

export function PageLoadBoundary({
  error, loading, label, onRetry, children,
}: PageLoadBoundaryProps) {
  if (!error) return children;

  return (
    <Box
      role="alert"
      aria-busy={loading}
      sx={{
        flex: 1, minHeight: 240, minWidth: 0, width: '100%',
        boxSizing: 'border-box', p: { xs: 2, sm: 3 },
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', gap: 2, bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      <Typography variant="body2" align="center" sx={{ overflowWrap: 'anywhere' }}>
        {PAGE_LOAD_ERROR_MESSAGES[error]}
      </Typography>
      <IconButton
        aria-label={`${label} 다시 불러오기`}
        disabled={loading}
        onClick={onRetry}
      >
        <ReplayOutlined />
      </IconButton>
    </Box>
  );
}

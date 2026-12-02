import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { Box, IconButton, Typography } from '@mui/material';

type CenteredErrorStateProps = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
};

export function CenteredErrorState({ message, onRetry, retryLabel = '다시 시도' }: CenteredErrorStateProps) {
  return (
    <Box
      role="alert"
      sx={{
        flex: 1, minHeight: 240, minWidth: 0, width: '100%', boxSizing: 'border-box', p: 2,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 2, color: 'text.primary',
        bgcolor: (theme) => theme.palette.mode === 'light' ? theme.palette.background.default : undefined,
      }}
    >
      <Typography variant="body2" align="center" sx={{ overflowWrap: 'anywhere' }}>
        {message}
      </Typography>
      {onRetry && <IconButton aria-label={retryLabel} onClick={onRetry}><ReplayOutlined /></IconButton>}
    </Box>
  );
}

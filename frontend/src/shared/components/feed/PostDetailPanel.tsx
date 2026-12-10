import {
  Box,
  IconButton,
  Paper,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { ReactNode } from 'react';
import { AppLoadingSpinner } from '../AppLoadingSpinner';
import type { PanelLoadError } from '../../hooks/useInitialLoadState';
import { PanelLoadState } from './PanelLoadState';

const borderedContentSx = {
  minWidth: 0,
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: 1,
  p: { xs: 1.5, sm: 2 },
  bgcolor: 'background.paper',
};

type PostDetailPanelProps = {
  title?: string;
  subtitle?: string;
  onClose: () => void;
  isLoading?: boolean;
  loadingLabel?: string;
  /** true면 본문 전체를 상세 카드(1px divider border)로 감싼다. */
  bordered?: boolean;
  /** true면 로딩 중에도 children을 display:none으로 마운트 유지한다(자식의 선조회용). */
  keepChildrenMountedWhileLoading?: boolean;
  /** 설정하면 본문·스피너 대신 공통 조회 실패 상태를 표시한다(헤더는 유지). */
  loadError?: PanelLoadError | null;
  onRetry?: () => void;
  children: ReactNode;
};

export function PostDetailPanel({
  title = '게시글 상세',
  subtitle,
  onClose,
  isLoading = false,
  loadingLabel = '상세 불러오는 중',
  bordered = false,
  keepChildrenMountedWhileLoading = false,
  loadError = null,
  onRetry,
  children,
}: PostDetailPanelProps) {
  const showSpinner = isLoading && !loadError;
  return (
    <Paper
      component="section"
      aria-label={title}
      data-testid="post-detail-panel"
      data-layout="full-height-overlay"
      elevation={0}
      sx={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 0,
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 1.5,
          py: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton size="small" aria-label="상세 닫기" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      <Box
        data-testid="post-detail-panel-content"
        data-scroll-container="true"
        role={showSpinner ? 'status' : undefined}
        aria-label={showSpinner ? loadingLabel : undefined}
        sx={{
          minWidth: 0,
          minHeight: 0,
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          p: loadError ? 0 : 1.5,
          ...((showSpinner || loadError) && {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }),
          ...(loadError && { flexDirection: 'column' }),
        }}
      >
        {loadError ? (
          <PanelLoadState error={loadError} label={title} onRetry={onRetry} />
        ) : (
          <>
            {showSpinner && <AppLoadingSpinner size={40} aria-label={loadingLabel} />}
            {keepChildrenMountedWhileLoading ? (
              <Box
                data-testid={bordered ? 'post-detail-panel-card' : undefined}
                sx={{
                  ...(bordered ? borderedContentSx : {}),
                  ...(showSpinner ? { display: 'none' } : {}),
                }}
              >
                {children}
              </Box>
            ) : showSpinner ? null : bordered ? (
              <Box data-testid="post-detail-panel-card" sx={borderedContentSx}>
                {children}
              </Box>
            ) : (
              children
            )}
          </>
        )}
      </Box>
    </Paper>
  );
}

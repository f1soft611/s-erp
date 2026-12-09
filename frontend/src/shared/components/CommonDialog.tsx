import { COMMON_DIALOG_BODY_PADDING } from './commonDialogLayout';
import CloseIcon from '@mui/icons-material/Close';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import type { DialogProps } from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import { useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export type CommonDialogSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export type CommonDialogBodyMode = 'content' | 'fill';

export type CommonDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  titleId?: string;
  closeButtonLabel?: string;
  description?: ReactNode;
  titleAside?: ReactNode;
  children: ReactNode;
  overlay?: ReactNode;
  footerStart?: ReactNode;
  actions?: ReactNode;
  size?: CommonDialogSize;
  bodyMode?: CommonDialogBodyMode;
  paperHeight?: CSSProperties['height'];
  surfaceBackgroundColor?: CSSProperties['backgroundColor'];
  fullScreenOnMobile?: boolean;
  /**
   * true면 본문(DialogContent) 여백을 없앤다. 자식이 자체 스크롤 영역을 가질 때 그 영역에
   * COMMON_DIALOG_BODY_PADDING을 적용하면 내용 위치는 같고 세로 스크롤바가 창 오른쪽 끝에 생긴다.
   */
  disableBodyGutters?: boolean;
  dialogProps?: Omit<
    DialogProps,
    'open' | 'onClose' | 'children' | 'fullWidth' | 'maxWidth' | 'fullScreen'
  > & { [key: `data-${string}`]: string | number | undefined };
};

export function CommonDialog({
  open,
  onClose,
  title,
  titleId: titleIdProp,
  closeButtonLabel = '닫기',
  description,
  titleAside,
  children,
  overlay,
  footerStart,
  actions,
  size = 'md',
  bodyMode = 'content',
  paperHeight,
  surfaceBackgroundColor,
  disableBodyGutters = false,
  fullScreenOnMobile = false,
  dialogProps,
}: CommonDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [maximizeState, setMaximizeState] = useState(() => ({
    open,
    size,
    maximized: false,
  }));
  if (maximizeState.open !== open || maximizeState.size !== size) {
    setMaximizeState({ open, size, maximized: false });
  }
  const maximized = maximizeState.maximized;
  const mobileFullScreen = fullScreenOnMobile && isMobile;
  const fullScreen = mobileFullScreen || (size === 'xxl' && maximized);
  const showMaximize = size === 'xxl' && (!mobileFullScreen || maximized);
  const generatedTitleId = useId();
  const titleId = titleIdProp ?? generatedTitleId;
  const descriptionId = useId();
  const maxWidth =
    size === 'xs'
      ? 480
      : size === 'sm'
        ? 600
        : size === 'lg'
          ? 990
          : size === 'xl'
            ? 1200
            : size === 'xxl'
              ? 1440
              : 820;
  const hasFooter = Boolean(footerStart || actions);
  const surfaceBackground =
    surfaceBackgroundColor ??
    (theme.palette.mode === 'dark' ? '#1e293b' : '#ffffff');
  return (
    <Dialog
      {...dialogProps}
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth={false}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      slotProps={{
        paper: {
          style: fullScreen
            ? undefined
            : {
                width: `min(${maxWidth}px, calc(100vw - 48px))`,
                maxWidth: `${maxWidth}px`,
                maxHeight: bodyMode === 'fill' ? '880px' : '85vh',
                ...(paperHeight !== undefined || bodyMode === 'fill'
                  ? { height: paperHeight ?? '90vh' }
                  : {}),
                ...(surfaceBackgroundColor !== undefined
                  ? { backgroundColor: surfaceBackgroundColor }
                  : {}),
              },
          sx: {
            bgcolor: surfaceBackground,
            border: fullScreen ? 0 : 1,
            borderColor: 'divider',
            borderRadius: fullScreen ? 0 : 1,
            boxShadow: fullScreen
              ? 'none'
              : '0 18px 50px rgba(15, 23, 42, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            width: '100%',
          },
        },
      }}
    >
      <Box
        style={
          surfaceBackgroundColor !== undefined
            ? { backgroundColor: surfaceBackgroundColor }
            : undefined
        }
        sx={{
          alignItems: 'flex-start',
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          flexShrink: 0,
          gap: 2,
          justifyContent: 'space-between',
          bgcolor: surfaceBackground,
          px: { xs: 2, sm: 3 },
          py: 1.75,
        }}
      >
        <Box sx={{
          minWidth: 0,
          width: '100%',
          ...(titleAside ? {
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto',
            alignItems: 'center',
            columnGap: 1.5,
          } : {}),
        }}>
          <DialogTitle
            component="h2"
            id={titleId}
            sx={{
              color: 'text.primary',
              fontSize: { xs: '1.1rem', sm: '1.25rem' },
              fontWeight: 700,
              lineHeight: 1.3,
              p: 0,
            }}
          >
            {title}
          </DialogTitle>
          {titleAside}
          {description && (
            <Typography
              id={descriptionId}
              component="p"
              variant="body2"
              sx={{ color: 'text.secondary', mt: 0.5, ...(titleAside ? { gridColumn: '1 / -1' } : {}) }}
            >
              {description}
            </Typography>
          )}
        </Box>
        {showMaximize && (
          <Tooltip title={maximized ? '원래 크기로 복원' : '최대화'}>
            <IconButton
              aria-label={maximized ? '원래 크기로 복원' : '최대화'}
              onClick={() =>
                setMaximizeState((current) => ({
                  ...current,
                  maximized: !current.maximized,
                }))
              }
              size="small"
              sx={{ flexShrink: 0, mt: -0.25 }}
            >
              {maximized ? (
                <FullscreenExitIcon fontSize="small" />
              ) : (
                <FullscreenIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={closeButtonLabel}>
          <IconButton
            aria-label={closeButtonLabel}
            onClick={onClose}
            size="small"
            sx={{ flexShrink: 0, mt: -0.25 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      <DialogContent
        style={{
          flex: bodyMode === 'fill' ? '1 1 auto' : '0 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          ...(surfaceBackgroundColor !== undefined
            ? { backgroundColor: surfaceBackgroundColor }
            : {}),
        }}
        sx={{
          bgcolor: surfaceBackground,
          ...(disableBodyGutters ? { px: 0, py: 0 } : COMMON_DIALOG_BODY_PADDING),
        }}
      >
        {children}
      </DialogContent>

      {hasFooter && <Divider />}
      {hasFooter && (
        <DialogActions
          style={
            surfaceBackgroundColor !== undefined
              ? { backgroundColor: surfaceBackgroundColor }
              : undefined
          }
          sx={{
            alignItems: 'center',
            bgcolor: surfaceBackground,
            flexShrink: 0,
            flexWrap: 'wrap',
            gap: 1,
            justifyContent: footerStart ? 'space-between' : 'flex-end',
            px: { xs: 2, sm: 3 },
            py: 1.5,
          }}
        >
          {footerStart && (
            <Box
              data-testid="common-dialog-footer-start"
              sx={{
                alignItems: 'center',
                display: 'flex',
                flex: '1 1 auto',
                flexWrap: 'wrap',
                gap: 1,
                minWidth: 0,
              }}
            >
              {footerStart}
            </Box>
          )}
          {actions && (
            <Box
              data-testid="common-dialog-actions"
              sx={{ display: 'flex', flexShrink: 0, gap: 1 }}
            >
              {actions}
            </Box>
          )}
        </DialogActions>
      )}
      {overlay}
    </Dialog>
  );
}

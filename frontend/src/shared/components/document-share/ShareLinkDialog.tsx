import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Alert, Box, Button, Chip, Divider, Paper, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useCallback, useEffect, useState } from 'react';
import { AppLoadingSpinner } from '../AppLoadingSpinner';
import { CommonDialog } from '../CommonDialog';
import { useNotification } from '../../context/notification';
import { useCommonConfirmDialog } from '../../hooks/useCommonConfirmDialog';
import { cancelShare, listShares } from '../../services/documentShareApi';
import { buildShareMessage, formatShareDateTime } from './shareMessage';
import type { CreatedShare, ShareListItem } from './types';

const STATUS: Record<ShareListItem['status'], { label: string; color: 'success' | 'default' | 'error' }> = {
  ACTIVE: { label: '사용 중', color: 'success' },
  EXPIRED: { label: '만료됨', color: 'default' },
  CANCELED: { label: '취소됨', color: 'error' },
};

export type ShareLinkDialogProps = {
  open: boolean;
  onClose: () => void;
  docType: string;
  docRefId: number;
  docTitle: string;
  share: CreatedShare | null;
  loading: boolean;
  error: string;
  onShareCanceled: (shareId: number) => void;
  /** 유효한 공유가 없을 때 새 공유를 만든다. */
  onCreate: () => void;
};

export function ShareLinkDialog({
  open, onClose, docType, docRefId, docTitle, share, loading, error, onShareCanceled, onCreate,
}: ShareLinkDialogProps) {
  const { showSuccess } = useNotification();
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const [items, setItems] = useState<ShareListItem[]>([]);
  const [actionError, setActionError] = useState('');

  const reload = useCallback(async () => {
    try {
      setItems(await listShares(docType, docRefId));
    } catch {
      setItems([]);
    }
  }, [docType, docRefId]);

  // 새로 만든 공유가 있든 없든(이미 공유 중이라 만들지 못한 경우 포함) 창이 열리면 현재 공유 목록을 보여 준다.
  useEffect(() => {
    if (open) void reload();
  }, [open, share, reload]);

  const copy = async () => {
    if (!share) return;
    setActionError('');
    try {
      await navigator.clipboard.writeText(
        buildShareMessage({ docTitle, url: share.url, code: share.code, expiresAt: share.expiresAt }));
      showSuccess('공유 내용을 복사했습니다.');
    } catch {
      setActionError('복사하지 못했습니다. 링크와 코드를 직접 선택해 복사해 주세요.');
    }
  };

  const cancel = async (item: ShareListItem) => {
    const ok = await confirm({
      title: '공유 취소',
      description: '이 공유를 취소하면 받은 사람이 더 이상 문서를 볼 수 없습니다. 취소하시겠습니까?',
      confirmLabel: '확인',
    });
    if (!ok) return;
    setActionError('');
    try {
      await cancelShare(item.shareId);
      showSuccess('공유가 취소되었습니다.');
      onShareCanceled(item.shareId);
      await reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : '공유를 취소하지 못했습니다.');
    }
  };

  const hasActive = items.some((item) => item.status === 'ACTIVE');
  const visibleError = error || actionError;
  return (
    <>
      <CommonDialog open={open} onClose={onClose} title="공유하기" size="sm" fullScreenOnMobile
        description="아래 내용을 복사해 메신저나 문서로 전달하세요. 유효기간은 7일입니다."
        actions={<Button onClick={onClose}>닫기</Button>}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {visibleError ? <Alert severity="error">{visibleError}</Alert> : null}
          {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><AppLoadingSpinner size={28} /></Box> : null}

          {share ? (
            <Paper role="group" aria-label="공유 내용" variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
              <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', px: 2.5, py: 2 }}>
                <Typography variant="overline" sx={{ display: 'block', opacity: 0.8, letterSpacing: 2, lineHeight: 1.4 }}>
                  DOCUMENT SHARE
                </Typography>
                <Typography variant="h6" component="p" sx={{ fontWeight: 700, wordBreak: 'break-all' }}>{docTitle}</Typography>
              </Box>
              <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>문서 확인 링크</Typography>
                  <Typography variant="body2" sx={{
                    mt: 0.5, px: 1.5, py: 1, borderRadius: 1, bgcolor: 'action.hover',
                    fontFamily: 'Consolas, Menlo, monospace', wordBreak: 'break-all',
                  }}>{share.url}</Typography>
                </Box>
                <Box sx={(theme) => ({
                  textAlign: 'center', py: 2, borderRadius: 2, border: '1px dashed',
                  borderColor: 'primary.light', bgcolor: alpha(theme.palette.primary.main, 0.06),
                })}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: 1 }}>접근 코드</Typography>
                  <Typography component="p" sx={{
                    mt: 0.5, fontFamily: 'Consolas, Menlo, monospace', fontSize: { xs: 26, sm: 32 },
                    fontWeight: 700, letterSpacing: '0.3em', color: 'primary.dark', pl: '0.3em',
                  }}>{share.code}</Typography>
                </Box>
                <Alert severity="warning" role="note" icon={false} variant="outlined" sx={{ py: 0.5 }}>
                  <strong>유효기간</strong> {formatShareDateTime(share.expiresAt)} 까지
                  <br />접근 코드를 다른 사람에게 알려 주지 마세요.
                </Alert>
              </Box>
              <Divider />
              <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'stretch' }}>
                <Button variant="contained" size="large" startIcon={<ContentCopyIcon />} onClick={() => void copy()}>
                  공유 내용 복사
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                  접근 코드는 이 창에서만 확인할 수 있습니다.
                </Typography>
              </Box>
            </Paper>
          ) : null}

          {items.length > 0 ? (
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>공유 이력</Typography>
              <Box component="ul" aria-label="공유 이력" sx={{
                listStyle: 'none', p: 0, m: 0, border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden',
              }}>
                {items.map((item, index) => (
                  <Box component="li" key={item.shareId} sx={{
                    display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' },
                    flexDirection: { xs: 'column', sm: 'row' }, gap: 1, px: 2, py: 1.25,
                    borderTop: index === 0 ? 0 : 1, borderColor: 'divider',
                  }}>
                    <Chip size="small" variant="outlined" label={STATUS[item.status].label}
                      color={STATUS[item.status].color} sx={{ fontWeight: 700, minWidth: 64 }} />
                    <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                      {formatShareDateTime(item.createdAt)} 공유 · {formatShareDateTime(item.expiresAt)} 만료
                    </Typography>
                    {item.mine && item.status === 'ACTIVE'
                      ? <Button size="small" color="error" variant="outlined" onClick={() => void cancel(item)}>공유 취소</Button>
                      : null}
                  </Box>
                ))}
              </Box>
            </Box>
          ) : null}

          {!share && !loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">
                {hasActive ? '유효한 공유가 있습니다. 취소한 뒤 새로 공유할 수 있습니다.' : '유효한 공유가 없습니다.'}
              </Typography>
              <Button variant="contained" onClick={onCreate} disabled={hasActive}>새로 공유하기</Button>
            </Box>
          ) : null}
        </Box>
      </CommonDialog>
      {confirmDialog}
    </>
  );
}

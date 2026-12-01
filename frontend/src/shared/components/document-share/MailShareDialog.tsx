import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { CommonDialog } from '../CommonDialog';
import { useNotification } from '../../context/notification';
import type { MailSendOutcome } from './types';

const EMAIL_PATTERN = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

export type MailShareDialogProps = {
  open: boolean;
  onClose: () => void;
  docTitle: string;
  defaultRecipient?: { name: string; email?: string };
  /** 공유 링크를 만들고(처음 한 번) 메일을 보낸다. 실패는 예외 또는 FAILED 결과로 알린다. */
  onSend: (recipientName: string, recipientEmail: string) => Promise<MailSendOutcome>;
};

export function MailShareDialog({ open, onClose, docTitle, defaultRecipient, onSend }: MailShareDialogProps) {
  const { showSuccess } = useNotification();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setName(defaultRecipient?.name ?? '');
    setEmail(defaultRecipient?.email ?? '');
    setError('');
  }, [open, defaultRecipient?.name, defaultRecipient?.email]);

  // 발송 중에 창을 닫으면 늦게 도착한 실패 사유를 볼 수 없으므로 끝날 때까지 닫지 않는다.
  const handleClose = () => {
    if (!sendingRef.current) onClose();
  };

  const trimmedEmail = email.trim();
  const emailValid = EMAIL_PATTERN.test(trimmedEmail);

  const send = async () => {
    if (sendingRef.current || !emailValid) return;
    sendingRef.current = true;
    setSending(true);
    setError('');
    try {
      const outcome = await onSend(name.trim(), trimmedEmail);
      if (outcome.statusCd === 'SENT') {
        showSuccess(`메일을 발송했습니다. 받는 사람: ${name.trim() || trimmedEmail} <${trimmedEmail}>`);
        onClose();
      } else {
        setError(outcome.failReason || '메일을 발송하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '메일을 발송하지 못했습니다.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <CommonDialog
      open={open}
      onClose={handleClose}
      title="메일로 보내기"
      description={`${docTitle} 문서의 링크와 접근 코드를 메일로 보냅니다.`}
      size="xs"
      fullScreenOnMobile
      actions={<>
        <Button variant="contained" onClick={() => void send()} disabled={!emailValid || sending}>발송</Button>
        <Button onClick={onClose} disabled={sending}>닫기</Button>
      </>}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Typography variant="body2" color="text.secondary">
          받는 사람을 확인하고, 다르면 고친 뒤 발송하세요.
        </Typography>
        <TextField label="거래처명" size="small" value={name} onChange={(e) => setName(e.target.value)}
          disabled={sending} fullWidth />
        <TextField label="메일 주소" size="small" type="email" value={email}
          onChange={(e) => setEmail(e.target.value)} disabled={sending} fullWidth
          error={trimmedEmail !== '' && !emailValid}
          helperText={trimmedEmail !== '' && !emailValid ? '메일 주소 형식을 확인해 주세요.' : undefined} />
      </Box>
    </CommonDialog>
  );
}

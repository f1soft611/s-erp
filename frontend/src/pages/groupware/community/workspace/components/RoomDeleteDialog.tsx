import { useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';

type Props = {
  roomName: string;
  onClose: () => void;
  onDelete: () => Promise<unknown>;
};

/** 방 삭제 확인. 방 이름을 똑같이 입력해야 삭제할 수 있다. */
export function RoomDeleteDialog({ roomName, onClose, onDelete }: Props) {
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matched = typed.trim() === roomName.trim();

  const submit = async () => {
    if (!matched || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '방을 삭제하지 못했습니다.');
      setDeleting(false);
    }
  };

  return (
    <CommonDialog
      open
      onClose={() => { if (!deleting) onClose(); }}
      title="방 삭제"
      size="xs"
      actions={
        <>
          <Button variant="contained" color="error" disabled={!matched || deleting} onClick={() => void submit()}>
            {deleting ? '삭제 중…' : '삭제'}
          </Button>
          <Button disabled={deleting} onClick={onClose}>취소</Button>
        </>
      }
    >
      <Stack spacing={1.5}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Typography variant="body2">삭제하면 이 방의 글·댓글·첨부를 볼 수 없습니다. 확인을 위해 방 이름을 입력하세요.</Typography>
        <Typography variant="subtitle2" sx={{ wordBreak: 'break-all' }}>{roomName}</Typography>
        <TextField size="small" fullWidth value={typed} onChange={(event) => setTyped(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': '방 이름 확인' } }} />
      </Stack>
    </CommonDialog>
  );
}

import { useState } from 'react';
import { Alert, Box, Button, ButtonBase, Stack, TextField } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';

const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];

export function TodoNameDialog({ title, initialName, initialColor = null, maxLength, withColor = false, onSave, onClose }: {
  title: string;
  initialName: string;
  initialColor?: string | null;
  maxLength: number;
  withColor?: boolean;
  onSave: (name: string, color: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(name.trim(), color);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : '저장하지 못했습니다.');
      setSaving(false);
    }
  };

  return (
    <CommonDialog open onClose={onClose} title={title} size="xs" actions={
      <>
        <Button variant="contained" disabled={saving || !name.trim()} onClick={() => void save()}>저장</Button>
        <Button onClick={onClose}>취소</Button>
      </>
    }>
      <Stack spacing={2} sx={{ pt: 0.5 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <TextField label="이름" required autoFocus fullWidth size="small" value={name}
          onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength } }}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) void save(); }} />
        {withColor ? (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {[null, ...COLORS].map((value) => (
              <ButtonBase key={value ?? 'none'} aria-label={value ? `색 ${value}` : '색 없음'} aria-pressed={color === value}
                onClick={() => setColor(value)} sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: value ?? 'action.selected',
                  outline: color === value ? '2px solid' : 'none', outlineColor: 'primary.main', outlineOffset: 2 }} />
            ))}
          </Box>
        ) : null}
      </Stack>
    </CommonDialog>
  );
}

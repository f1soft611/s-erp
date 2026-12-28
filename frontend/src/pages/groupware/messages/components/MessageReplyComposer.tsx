import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined';
import { Box, Button, IconButton, Stack } from '@mui/material';
import { useLayoutEffect, useRef, type ChangeEvent, type KeyboardEvent } from 'react';
import { MessageEmojiPicker } from './MessageEmojiPicker';

const MAX_LENGTH = 5000;

type MessageReplyComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onFiles: (files: File[]) => void;
  replying: boolean;
  uploading: boolean;
};

export function MessageReplyComposer({ value, onChange, onFiles, replying, uploading }: MessageReplyComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const caretRef = useRef<number | null>(null);
  const busy = replying || uploading;

  useLayoutEffect(() => {
    if (caretRef.current === null) return;
    textareaRef.current?.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [value]);

  const insertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + emoji + value.slice(end);
    if (next.length > MAX_LENGTH) return;
    caretRef.current = start + emoji.length;
    onChange(next);
  };

  return (
    <Box
      data-testid="message-reply-composer"
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
        overflow: 'hidden',
        '&:focus-within': { borderColor: 'primary.main' },
      }}
    >
      <Box
        component="textarea"
        ref={textareaRef}
        rows={3}
        maxLength={MAX_LENGTH}
        aria-label="답장"
        placeholder="메시지 입력"
        value={value}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
        onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!busy && value.trim()) event.currentTarget.form?.requestSubmit();
        }}
        sx={{
          display: 'block',
          width: '100%',
          boxSizing: 'border-box',
          border: 0,
          outline: 'none',
          resize: 'none',
          px: 1.5,
          pt: 1.25,
          pb: 0.5,
          bgcolor: 'transparent',
          color: 'text.primary',
          font: 'inherit',
          fontSize: '0.875rem',
          lineHeight: 1.5,
          '&::placeholder': { color: 'text.disabled', opacity: 1 },
        }}
      />
      <Stack direction="row" sx={{ alignItems: 'center', px: 1, pb: 1 }}>
        <MessageEmojiPicker onSelect={insertEmoji} onClose={() => textareaRef.current?.focus()} />
        <IconButton
          size="small"
          aria-label="파일 첨부"
          title="파일 첨부 (10MB 이하)"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <AttachFileOutlined fontSize="small" />
        </IconButton>
        <input
          ref={fileInputRef}
          data-testid="message-file-input"
          type="file"
          multiple
          hidden
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (files.length > 0) onFiles(files);
          }}
        />
        <Button
          type="submit"
          size="small"
          variant="contained"
          disabled={busy || !value.trim()}
          sx={{ minWidth: 64, ml: 'auto' }}
        >
          {busy ? '전송 중' : '전송'}
        </Button>
      </Stack>
    </Box>
  );
}

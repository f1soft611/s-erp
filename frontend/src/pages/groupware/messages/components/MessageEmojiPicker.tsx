import SentimentSatisfiedAltOutlined from '@mui/icons-material/SentimentSatisfiedAltOutlined';
import { Box, ButtonBase, IconButton, Popover } from '@mui/material';
import { useState } from 'react';
import { EMOJIS } from '../data/emojis';

type MessageEmojiPickerProps = {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  disabled?: boolean;
};

export function MessageEmojiPicker({ onSelect, onClose, disabled }: MessageEmojiPickerProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton
        size="small"
        aria-label="이모지"
        title="이모지"
        disabled={disabled}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <SentimentSatisfiedAltOutlined fontSize="small" />
      </IconButton>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => { setAnchor(null); onClose(); }}
        disableRestoreFocus
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(8, 36px)', p: 1, maxHeight: 220, overflow: 'auto' }}>
          {EMOJIS.map((emoji) => (
            <ButtonBase
              key={emoji}
              aria-label={emoji}
              onClick={() => onSelect(emoji)}
              sx={{ height: 36, fontSize: '1.3rem', borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
            >
              {emoji}
            </ButtonBase>
          ))}
        </Box>
      </Popover>
    </>
  );
}

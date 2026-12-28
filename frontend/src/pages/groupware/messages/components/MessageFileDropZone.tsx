import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState, type DragEvent, type ReactNode } from 'react';

type MessageFileDropZoneProps = {
  onFiles: (files: File[]) => void;
  children: ReactNode;
};

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');

export function MessageFileDropZone({ onFiles, children }: MessageFileDropZoneProps) {
  const [dragging, setDragging] = useState(false);
  return (
    <Box
      data-testid="message-drop-zone"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (hasFiles(event)) event.preventDefault();
      }}
      onDragLeave={(event) => {
        // 자식 요소 사이를 오갈 때는 덮개를 유지한다.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length > 0) onFiles(files);
      }}
      sx={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      {children}
      {dragging && (
        <Box
          data-testid="message-drop-overlay"
          sx={{
            position: 'absolute',
            inset: 8,
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px dashed',
            borderColor: 'primary.main',
            borderRadius: 1,
            bgcolor: (theme) => alpha(theme.palette.background.paper, 0.92),
            pointerEvents: 'none',
          }}
        >
          <Typography color="primary" sx={{ fontWeight: 700 }}>파일을 여기에 놓으세요 (10MB 이하)</Typography>
        </Box>
      )}
    </Box>
  );
}

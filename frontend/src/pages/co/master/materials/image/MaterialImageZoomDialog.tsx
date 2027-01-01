import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent } from 'react';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { Box, Button, IconButton, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import type { MaterialImageItem } from './materialImage';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 6;
const ZOOM_STEP = 0.5;

const clampZoom = (value: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));

type Props = {
  open: boolean;
  images: MaterialImageItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

type ViewerProps = {
  image: MaterialImageItem;
  count: number;
  onMove: (step: number) => void;
};

/** 이미지가 바뀌면 key 로 새로 만들어져 확대 배율과 이동 위치가 처음으로 돌아간다. */
function ZoomViewer({ image, count, onMove }: ViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const changeZoom = (next: number) => {
    const value = clampZoom(next);
    setZoom(value);
    if (value === 1) setOffset({ x: 0, y: 0 });
  };
  const onWheel = (event: WheelEvent<HTMLDivElement>) => changeZoom(zoom + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    setOffset({ x: start.ox + event.clientX - start.x, y: start.oy + event.clientY - start.y });
  };
  const endDrag = () => { drag.current = null; };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
        <IconButton size="small" aria-label="이미지 축소" onClick={() => changeZoom(zoom - ZOOM_STEP)} disabled={zoom <= ZOOM_MIN}>
          <ZoomOutIcon fontSize="small" />
        </IconButton>
        <Typography variant="body2" sx={{ minWidth: 48, textAlign: 'center' }} aria-live="polite">
          {Math.round(zoom * 100)}%
        </Typography>
        <IconButton size="small" aria-label="이미지 확대" onClick={() => changeZoom(zoom + ZOOM_STEP)} disabled={zoom >= ZOOM_MAX}>
          <ZoomInIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" aria-label="확대 초기화" onClick={() => changeZoom(1)} disabled={zoom === 1}>
          <RestartAltIcon fontSize="small" />
        </IconButton>
      </Box>
      <Box
        data-testid="material-image-zoom-viewport"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        sx={{
          position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: 1,
          backgroundColor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: zoom > 1 ? 'grab' : 'default', touchAction: 'none', userSelect: 'none',
        }}
      >
        <Box
          component="img"
          src={image.url}
          alt={image.meta.fileName}
          draggable={false}
          sx={{
            maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block',
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        />
        {count > 1 ? (
          <>
            <IconButton aria-label="이전 이미지" onClick={() => onMove(-1)}
              sx={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', bgcolor: 'background.paper', opacity: 0.9 }}>
              <ChevronLeftIcon />
            </IconButton>
            <IconButton aria-label="다음 이미지" onClick={() => onMove(1)}
              sx={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', bgcolor: 'background.paper', opacity: 0.9 }}>
              <ChevronRightIcon />
            </IconButton>
          </>
        ) : null}
      </Box>
    </Box>
  );
}

export function MaterialImageZoomDialog({ open, images, index, onIndexChange, onClose }: Props) {
  const current = images[index];
  const count = images.length;
  const move = (step: number) => {
    if (count < 2) return;
    onIndexChange((index + step + count) % count);
  };
  const moveRef = useRef(move);
  useEffect(() => { moveRef.current = move; });
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') moveRef.current(-1);
      else if (event.key === 'ArrowRight') moveRef.current(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || !current) return null;

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={`이미지 확대 · ${current.meta.fileName} (${index + 1}/${count})`}
      actions={<Button onClick={onClose}>닫기</Button>}
      titleId="material-image-zoom-title"
      closeButtonLabel="이미지 확대 닫기"
      size="xl"
      bodyMode="fill"
      paperHeight="90vh"
    >
      <ZoomViewer key={current.meta.imageId} image={current} count={count} onMove={move} />
    </CommonDialog>
  );
}

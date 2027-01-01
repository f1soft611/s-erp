import { Box } from '@mui/material';

/** 방 색 사각형. 색을 정하지 않은 방은 회색이다. */
export function RoomColorMark({ color, size = 14 }: { color?: string; size?: number }) {
  return (
    <Box
      component="span"
      aria-hidden
      data-testid="room-color-mark"
      data-color={color ?? ''}
      sx={{ display: 'inline-block', flexShrink: 0, width: size, height: size, borderRadius: 0.5, bgcolor: color ?? 'grey.400' }}
    />
  );
}

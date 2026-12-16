import { Box, Skeleton, Stack } from '@mui/material';

type KanbanViewSkeletonProps = {
  /** board: 컬럼을 가로로 나열, tabs: 좁은 화면의 탭 + 한 컬럼 */
  layout?: 'board' | 'tabs';
};

const CARD_COUNTS = [3, 2, 3, 1];

function SkeletonCard() {
  return (
    <Box sx={{ p: 1.5, borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Skeleton variant="text" width="75%" height={22} />
      <Skeleton variant="text" width="100%" height={16} />
      <Skeleton variant="text" width="60%" height={16} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
        <Skeleton variant="circular" width={22} height={22} />
        <Skeleton variant="text" width="35%" height={16} />
      </Box>
    </Box>
  );
}

function SkeletonColumn({ cards, fullWidth }: { cards: number; fullWidth?: boolean }) {
  return (
    <Box
      sx={{
        flex: fullWidth ? '1 1 auto' : '0 0 250px',
        width: fullWidth ? '100%' : 250,
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'action.hover',
        boxSizing: 'border-box',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5 }}>
        <Skeleton variant="text" width="45%" height={22} />
        <Skeleton variant="rounded" width={28} height={20} />
      </Box>
      <Stack spacing={1} sx={{ px: 1, pb: 1 }}>
        {Array.from({ length: cards }).map((_, index) => (
          <SkeletonCard key={index} />
        ))}
      </Stack>
    </Box>
  );
}

export function KanbanViewSkeleton({ layout = 'board' }: KanbanViewSkeletonProps) {
  if (layout === 'tabs') {
    return (
      <Box data-testid="kanban-view-skeleton" data-kanban-layout="tabs" sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', gap: 2, mb: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
          {[72, 64, 80].map((width, index) => (
            <Skeleton key={index} variant="text" width={width} height={24} />
          ))}
        </Box>
        <SkeletonColumn cards={3} fullWidth />
      </Box>
    );
  }
  return (
    <Box
      data-testid="kanban-view-skeleton"
      data-kanban-layout="board"
      sx={{ minWidth: 0, display: 'flex', gap: 1.5, alignItems: 'flex-start', overflow: 'hidden', pb: 1 }}
    >
      {CARD_COUNTS.map((cards, index) => (
        <SkeletonColumn key={index} cards={cards} />
      ))}
    </Box>
  );
}

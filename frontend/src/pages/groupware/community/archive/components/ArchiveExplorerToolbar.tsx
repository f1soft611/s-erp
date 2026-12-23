import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined';
import ViewListOutlined from '@mui/icons-material/ViewListOutlined';
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined';
import { Box, Button, Chip, IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { explorerChromeBg } from '../data/archiveExplorerStyle';
import type { ArchiveViewMode } from '../types/archive.types';

type ArchiveExplorerToolbarProps = {
  currentFolderCode: string;
  currentFolderName: string;
  currentFolderActive: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  viewMode: ArchiveViewMode;
  onViewModeChange: (mode: ArchiveViewMode) => void;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onRoot: () => void;
  bookmarkedOnly?: boolean;
  onToggleBookmarkedOnly?: () => void;
};

/** 탐색기 위쪽 툴바: 뒤로/앞으로/상위 폴더 버튼과 주소 경로. */
export function ArchiveExplorerToolbar({
  currentFolderCode,
  currentFolderName,
  currentFolderActive,
  canGoBack,
  canGoForward,
  viewMode,
  onViewModeChange,
  onBack,
  onForward,
  onUp,
  onRoot,
  bookmarkedOnly = false,
  onToggleBookmarkedOnly,
}: ArchiveExplorerToolbarProps) {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
        flexWrap: 'wrap',
        rowGap: 0.5,
        px: 1,
        py: 0.75,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: explorerChromeBg,
      }}
    >
      <Stack direction="row" spacing={0.25}>
        <Tooltip title="뒤로">
          <span>
            <IconButton size="small" aria-label="뒤로" disabled={!canGoBack} onClick={onBack}>
              <ArrowBackOutlined fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="앞으로">
          <span>
            <IconButton size="small" aria-label="앞으로" disabled={!canGoForward} onClick={onForward}>
              <ArrowForwardOutlined fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="상위 폴더">
          <span>
            <IconButton size="small" aria-label="상위 폴더" disabled={!currentFolderCode} onClick={onUp}>
              <ArrowUpwardOutlined fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      <Box
        aria-label="자료실 경로"
        sx={{
          flex: '1 1 240px',
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          height: 36,
          px: 1,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'background.paper',
        }}
      >
        <Button
          type="button"
          size="small"
          variant={currentFolderCode ? 'text' : 'contained'}
          onClick={onRoot}
          sx={{ minWidth: 0 }}
        >
          자료실
        </Button>
        {currentFolderCode && (
          <>
            <Typography color="text.secondary">›</Typography>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {currentFolderName}
            </Typography>
            {!currentFolderActive && <Chip label="사용 중지" size="small" variant="outlined" />}
          </>
        )}
      </Box>
      {onToggleBookmarkedOnly && (
        <ToggleButton
          value="bookmarked"
          size="small"
          selected={bookmarkedOnly}
          aria-label="즐겨찾기 보기"
          aria-pressed={bookmarkedOnly}
          onChange={onToggleBookmarkedOnly}
          sx={{ gap: 0.5, px: 1, textTransform: 'none' }}
        >
          <StarBorderOutlined fontSize="small" />
          즐겨찾기
        </ToggleButton>
      )}
      <ToggleButtonGroup
        exclusive
        size="small"
        value={viewMode}
        aria-label="보기 방식"
        onChange={(_, next: ArchiveViewMode | null) => {
          if (next) onViewModeChange(next);
        }}
      >
        <ToggleButton value="details" aria-label="자세히 보기">
          <ViewListOutlined fontSize="small" />
        </ToggleButton>
        <ToggleButton value="icons" aria-label="아이콘 보기">
          <ViewModuleOutlined fontSize="small" />
        </ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );
}

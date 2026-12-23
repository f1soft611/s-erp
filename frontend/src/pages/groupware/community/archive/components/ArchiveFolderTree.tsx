import FolderOutlined from '@mui/icons-material/FolderOutlined';
import StarOutlined from '@mui/icons-material/StarOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import { Box, Chip, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { explorerChromeBg } from '../data/archiveExplorerStyle';
import { ARCHIVE_FAVORITES_FOLDER } from '../services/archiveBoardService';
import type { ArchiveCategory } from '../types/archive.types';

type ArchiveFolderTreeProps = {
  categories: ArchiveCategory[];
  currentFolderCode: string;
  onSelect: (folderCode: string) => void;
};

/** 탐색기 왼쪽 폴더 트리. 폴더는 공통코드 분류라 `전체 자료` 아래 한 단계만 있다. */
export function ArchiveFolderTree({
  categories,
  currentFolderCode,
  onSelect,
}: ArchiveFolderTreeProps) {
  return (
    <Box
      component="nav"
      aria-label="폴더 트리"
      sx={{
        flex: { xs: '0 0 auto', md: '0 0 240px' },
        maxHeight: { xs: 200, md: 'none' },
        overflowY: 'auto',
        // 두께만 반응형으로 둔다. borderRight 단축 속성을 반응형으로 쓰면 색이 초기화되어 검게 보인다.
        borderStyle: 'solid',
        borderColor: 'divider',
        borderWidth: { xs: '0 0 1px 0', md: '0 1px 0 0' },
        bgcolor: explorerChromeBg,
        py: 1,
        px: 0.5,
      }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, display: 'block', pb: 0.5 }}>
        폴더 목록
      </Typography>
      <List dense disablePadding>
        <TreeItem
          label="즐겨찾기"
          depth={0}
          selected={currentFolderCode === ARCHIVE_FAVORITES_FOLDER}
          icon={StarOutlined}
          onClick={() => onSelect(ARCHIVE_FAVORITES_FOLDER)}
        />
        <TreeItem
          label="전체 자료"
          depth={0}
          selected={currentFolderCode === ''}
          onClick={() => onSelect('')}
        />
        {categories.map((category) => (
          <TreeItem
            key={category.code}
            label={category.name}
            depth={1}
            selected={currentFolderCode === category.code}
            inactive={!category.active}
            onClick={() => onSelect(category.code)}
          />
        ))}
      </List>
    </Box>
  );
}

function TreeItem({
  label,
  depth,
  selected,
  inactive = false,
  icon,
  onClick,
}: {
  label: string;
  depth: number;
  selected: boolean;
  inactive?: boolean;
  icon?: typeof FolderOutlined;
  onClick: () => void;
}) {
  const Icon = icon ?? (selected ? FolderOpenOutlined : FolderOutlined);
  return (
    <ListItemButton
      selected={selected}
      aria-current={selected ? 'true' : undefined}
      onClick={onClick}
      sx={{ borderRadius: 1, pl: 1.5 + depth * 2, minHeight: 36, opacity: inactive ? 0.7 : 1 }}
    >
      <ListItemIcon sx={{ minWidth: 28 }}>
        <Icon fontSize="small" color={selected ? 'primary' : 'inherit'} />
      </ListItemIcon>
      <ListItemText
        primary={label}
        slotProps={{ primary: { noWrap: true, sx: { fontWeight: selected ? 600 : 400, fontSize: 14 } } }}
      />
      {inactive && <Chip label="사용 중지" size="small" variant="outlined" />}
    </ListItemButton>
  );
}

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined';
import StarOutlined from '@mui/icons-material/Star';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import { Box, Button, Chip, IconButton, LinearProgress, Stack, Tooltip, Typography } from '@mui/material';
import { useMemo } from 'react';
import { getAttachmentIconMeta } from '../../../../../shared/components/feed/attachmentIconMeta';
import { usePolicyDecimalRule } from '../../../../../shared/grid-decimal-policy/gridDecimalPolicyContext';
import { resolveFileSizeRule } from '../../../shared/utils/formatFileSize';
import { formatSize } from '../data/archiveFormat';
import type { ArchiveBrowserRow, ArchiveFileRow } from '../types/archive.types';

type ArchiveIconViewProps = {
  rows: ArchiveBrowserRow[];
  loading: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onFolderOpen: (folderCode: string) => void;
  onDownload: (row: ArchiveFileRow) => void;
  /** 없으면 즐겨찾기 별 버튼을 숨긴다. */
  onToggleBookmark?: (row: ArchiveFileRow) => void;
  onEdit: (row: ArchiveFileRow) => void;
  onDelete: (row: ArchiveFileRow) => void;
};

type Section = { key: string; label: string; items: ArchiveBrowserRow[] };

/** 자세히 보기와 같은 행 데이터를 섹션(폴더/파일)별 타일 격자로 보여준다. */
function groupSections(rows: ArchiveBrowserRow[]): Section[] {
  const sections: Section[] = [];
  rows.forEach((row) => {
    if (row.rowType === 'section') {
      sections.push({ key: row.rowKey, label: row.label, items: [] });
    } else {
      sections[sections.length - 1]?.items.push(row);
    }
  });
  return sections.filter((section) => section.items.length > 0);
}

const TILE_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.5,
  p: 1,
  borderRadius: 1,
  border: 1,
  borderColor: 'transparent',
  '&:hover, &:focus-within': { bgcolor: 'action.hover', borderColor: 'divider' },
} as const;

export function ArchiveIconView({
  rows,
  loading,
  canUpdate,
  canDelete,
  onFolderOpen,
  onDownload,
  onToggleBookmark,
  onEdit,
  onDelete,
}: ArchiveIconViewProps) {
  const policy = usePolicyDecimalRule();
  const sizeRule = useMemo(() => resolveFileSizeRule(policy), [policy]);
  const sections = useMemo(() => groupSections(rows), [rows]);

  return (
    <Box
      role="list"
      aria-label="자료실 아이콘 보기"
      aria-busy={loading ? 'true' : undefined}
      sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.5 }}
    >
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      {sections.map((section) => (
        <Box key={section.key} role="presentation" sx={{ mb: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            {section.label}
          </Typography>
          <Box
            role="presentation"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))',
              gap: 1,
            }}
          >
            {section.items.map((row) => {
              if (row.rowType === 'folder') {
                return (
                  <Box key={row.rowKey} role="listitem" sx={{ ...TILE_SX, opacity: row.active ? 1 : 0.7 }}>
                    <FolderOutlined sx={{ fontSize: 48, color: 'text.secondary' }} />
                    <Button
                      type="button"
                      variant="text"
                      onClick={() => onFolderOpen(row.folderCode)}
                      sx={{ minWidth: 0, color: 'text.primary', fontWeight: 700, overflowWrap: 'anywhere' }}
                    >
                      {row.folderName}
                    </Button>
                    {!row.active && <Chip label="사용 중지" size="small" variant="outlined" />}
                  </Box>
                );
              }
              if (row.rowType !== 'file') return null;
              const meta = getAttachmentIconMeta(row.file.fileName);
              const FileIcon = meta.icon;
              return (
                <Box key={row.rowKey} role="listitem" sx={TILE_SX}>
                  <Box
                    sx={{
                      width: 56,
                      height: 56,
                      borderRadius: 2,
                      bgcolor: meta.bg,
                      color: meta.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <FileIcon sx={{ fontSize: 32 }} aria-label={`${meta.label} 파일 아이콘`} />
                  </Box>
                  <Button
                    type="button"
                    variant="text"
                    onClick={() => onDownload(row.file)}
                    sx={{
                      minWidth: 0,
                      p: 0,
                      color: 'text.primary',
                      fontWeight: 400,
                      overflowWrap: 'anywhere',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      textAlign: 'center',
                    }}
                  >
                    {row.file.fileName}
                  </Button>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: '100%' }}>
                    {row.file.writerName ?? '—'} · {formatSize(row.file.fileSize, sizeRule)}
                  </Typography>
                  <Stack direction="row" spacing={0.25}>
                    {onToggleBookmark && (
                      <Tooltip title={row.file.bookmarked ? '즐겨찾기 해제' : '즐겨찾기'}>
                        <IconButton
                          type="button"
                          size="small"
                          aria-label={row.file.bookmarked ? '즐겨찾기 해제' : '즐겨찾기'}
                          aria-pressed={Boolean(row.file.bookmarked)}
                          onClick={() => onToggleBookmark(row.file)}
                        >
                          {row.file.bookmarked ? (
                            <StarOutlined fontSize="small" color="warning" />
                          ) : (
                            <StarBorderOutlined fontSize="small" />
                          )}
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="다운로드">
                      <IconButton type="button" size="small" aria-label="다운로드" onClick={() => onDownload(row.file)}>
                        <DownloadOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {row.active && canUpdate && row.file.owned && (
                      <Tooltip title="파일 정보 수정">
                        <IconButton type="button" size="small" aria-label="파일 정보 수정" onClick={() => onEdit(row.file)}>
                          <EditOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    {row.active && canDelete && row.file.owned && (
                      <Tooltip title="삭제">
                        <IconButton type="button" size="small" color="error" aria-label="삭제" onClick={() => onDelete(row.file)}>
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

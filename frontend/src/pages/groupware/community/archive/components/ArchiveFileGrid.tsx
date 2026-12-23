import { useMemo } from 'react';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined';
import StarOutlined from '@mui/icons-material/Star';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { getAttachmentIconMeta } from '../../../../../shared/components/feed/attachmentIconMeta';
import {
  F1GridHighlightText,
  F1Tree,
  type F1GridColumn,
} from '@f1soft/f1-grid';
import { usePolicyDecimalRule } from '../../../../../shared/grid-decimal-policy/gridDecimalPolicyContext';
import { resolveFileSizeRule } from '../../../shared/utils/formatFileSize';
import { formatDate, formatSize } from '../data/archiveFormat';
import type { ArchiveBrowserRow, ArchiveFileRow } from '../types/archive.types';

type ArchiveFileGridProps = {
  rows: ArchiveBrowserRow[];
  loading: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canExportExcel: boolean;
  highlightKeyword?: string;
  onFolderOpen: (folderCode: string) => void;
  onDownload: (row: ArchiveFileRow) => void;
  /** 없으면 즐겨찾기 별 버튼을 숨긴다. */
  onToggleBookmark?: (row: ArchiveFileRow) => void;
  onEdit: (row: ArchiveFileRow) => void;
  onDelete: (row: ArchiveFileRow) => void;
};

export function ArchiveFileGrid({
  rows,
  loading,
  canUpdate,
  canDelete,
  canExportExcel,
  highlightKeyword,
  onFolderOpen,
  onDownload,
  onToggleBookmark,
  onEdit,
  onDelete,
}: ArchiveFileGridProps) {
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('sm'));
  const policy = usePolicyDecimalRule();
  const sizeRule = useMemo(() => resolveFileSizeRule(policy), [policy]);
  const columns = useMemo<F1GridColumn<ArchiveBrowserRow>[]>(() => {
    const result: F1GridColumn<ArchiveBrowserRow>[] = [
      {
        field: 'name',
        headerName: '이름',
        flex: 1,
        width: 240,
        editable: false,
        search: { hidden: true },
        highlightSearch: true,
        renderCell: ({ row, highlightKeyword: keyword }) => {
          if (row.rowType === 'section') {
            return (
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {row.label}
              </Typography>
            );
          }
          if (row.rowType === 'folder') {
            return (
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', minWidth: 0 }}
              >
                <FolderOutlined sx={{ color: 'text.secondary' }} />
                <Button
                  type="button"
                  variant="text"
                  onClick={() => onFolderOpen(row.folderCode)}
                  sx={{
                    minWidth: 0,
                    p: 0,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    overflowWrap: 'anywhere',
                    color: 'text.primary',
                    fontWeight: 700,
                  }}
                >
                  {keyword ? (
                    <F1GridHighlightText text={row.folderName} keyword={keyword} />
                  ) : (
                    row.folderName
                  )}
                </Button>
                {!row.active && (
                  <Chip label="사용 중지" size="small" variant="outlined" />
                )}
              </Stack>
            );
          }
          const iconMeta = getAttachmentIconMeta(row.file.fileName);
          const FileIcon = iconMeta.icon;
          return (
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', minWidth: 0 }}
            >
              <Box
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: 1,
                  backgroundColor: iconMeta.bg,
                  color: iconMeta.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <FileIcon
                  fontSize="small"
                  aria-label={`${iconMeta.label} 파일 아이콘`}
                />
              </Box>
              <Stack sx={{ minWidth: 0 }}>
                <Button
                  type="button"
                  variant="text"
                  onClick={() => onDownload(row.file)}
                  sx={{
                    minWidth: 0,
                    p: 0,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    overflowWrap: 'anywhere',
                    color: 'text.primary',
                    fontWeight: 400,
                  }}
                >
                  {keyword ? (
                    <F1GridHighlightText text={row.file.fileName} keyword={keyword} />
                  ) : (
                    row.file.fileName
                  )}
                </Button>
                {isNarrow && (
                  <Typography variant="caption" color="text.secondary">
                    {row.file.writerName ?? '—'} ·{' '}
                    {formatDate(row.file.uploadedAt)} ·{' '}
                    {formatSize(row.file.fileSize, sizeRule)}
                  </Typography>
                )}
              </Stack>
            </Stack>
          );
        },
        getCellStyle: ({ row }) =>
          row.rowType === 'section' ? { fontWeight: 700 } : undefined,
      },
    ];

    if (!isNarrow) {
      result.push(
        {
          field: 'ownerName',
          headerName: '소유자',
          align: 'center',
          width: 120,
          editable: false,
          search: { hidden: true },
          highlightSearch: true,
          renderCell: ({ row, highlightKeyword: keyword }) => {
            if (row.rowType !== 'file') return '—';
            const writerName = row.file.writerName;
            if (!writerName) return '—';
            return keyword ? (
              <F1GridHighlightText text={writerName} keyword={keyword} />
            ) : (
              writerName
            );
          },
        },
        {
          field: 'uploadedAt',
          headerName: '올린 날짜',
          align: 'center',
          width: 130,
          editable: false,
          search: { hidden: true },
          renderCell: ({ row }) =>
            row.rowType === 'file' ? formatDate(row.file.uploadedAt) : '—',
        },
        {
          field: 'fileSize',
          headerName: '크기',
          align: 'right',
          width: 100,
          editable: false,
          search: { hidden: true },
          renderCell: ({ row }) =>
            row.rowType === 'file' ? formatSize(row.file.fileSize, sizeRule) : '—',
        },
      );
    }

    result.push({
      field: 'rowKey',
      headerName: '작업',
      width: isNarrow ? 144 : 152,
      align: 'center',
      editable: false,
      search: { hidden: true },
      renderCell: ({ row }) => {
        if (row.rowType !== 'file') return '—';
        return (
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
              <IconButton
                type="button"
                size="small"
                aria-label="다운로드"
                onClick={() => onDownload(row.file)}
              >
                <DownloadOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
            {row.active && canUpdate && row.file.owned && (
              <Tooltip title="파일 정보 수정">
                <IconButton
                  type="button"
                  size="small"
                  aria-label="파일 정보 수정"
                  onClick={() => onEdit(row.file)}
                >
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {row.active && canDelete && row.file.owned && (
              <Tooltip title="삭제">
                <IconButton
                  type="button"
                  size="small"
                  aria-label="삭제"
                  color="error"
                  onClick={() => onDelete(row.file)}
                >
                  <DeleteOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        );
      },
    });

    return result;
  }, [
    canDelete,
    canUpdate,
    isNarrow,
    onDelete,
    onDownload,
    onEdit,
    onFolderOpen,
    sizeRule,
  ]);

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 320,
        minWidth: 0,
        overflow: 'hidden',
        // 탐색기 패널(툴바·트리·상태바)이 이미 테두리를 그리므로 그리드 바깥 테두리는 없애
        // 선이 겹쳐 보이지 않게 하고, 헤더 배경은 흰색으로 둔다. 이 화면의 그리드에만 적용된다.
        '& [role="grid"]': { border: 0, borderRadius: 0 },
        '& [role="grid"] > div:first-of-type [role="row"]': {
          backgroundColor: 'background.paper',
        },
      }}
    >
      <F1Tree
        ariaLabel="자료실"
        rows={rows}
        highlightKeyword={highlightKeyword}
        columns={columns}
        rowKey="rowKey"
        parentKey="parentId"
        treeColumn="name"
        defaultExpandAll
        storageKey="groupware-community-archive-file-tree-v1"
        height="100%"
        minHeight={320}
        loading={loading}
        showCheckbox={false}
        disableSorting
        disableFiltering
        stripeRows
        canExportExcel={canExportExcel}
        allowAddRootInContextMenu={false}
        allowAddRowInContextMenu={false}
        allowDeleteRowInContextMenu={false}
        allowDuplicateRowInContextMenu={false}
        columnLine={false}
      />
    </Box>
  );
}

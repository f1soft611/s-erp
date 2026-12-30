import { Box, Button, Typography, useTheme } from '@mui/material';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';

export type RecentMenuEntry = {
  menuId: string;
  moduleId: string;
  moduleName?: string;
  breadcrumbPath?: string;
  label: string;
  path: string;
  visitedAt: number;
};

const formatRecentMenuTime = (visitedAt: number) => {
  const diffMs = Date.now() - visitedAt;

  if (diffMs < 60 * 1000) {
    return '방금';
  }

  const minutes = Math.floor(diffMs / (60 * 1000));
  if (minutes < 60) {
    return `${minutes}분 전`;
  }

  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours < 24) {
    return `${hours}시간 전`;
  }

  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  return `${days}일 전`;
};

/** 메뉴 패널과 즐겨찾기 패널 하단에 함께 쓰는 최근 사용 목록. */
export function RecentMenuSection({
  items,
  onSelect,
}: {
  items: RecentMenuEntry[];
  onSelect?: (path: string) => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
      <Box
        sx={{
          px: 1.5,
          pt: 1.25,
          pb: 1.25,
          borderTop: `1px solid ${theme.palette.divider}`,
          bgcolor: isDark ? 'rgba(15, 23, 42, 0.62)' : 'rgba(255,255,255,0.62)',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: 0.75,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <HistoryOutlined sx={{ fontSize: 16, color: '#60a5fa' }} />
            <Typography
              variant="caption"
              sx={{
                fontWeight: 800,
                color: isDark ? '#cbd5e1' : '#475569',
                letterSpacing: '0.06em',
              }}
            >
              최근 사용
            </Typography>
          </Box>
          <Typography
            variant="caption"
            sx={{
              minWidth: 22,
              px: 0.6,
              py: 0.15,
              borderRadius: 1,
              bgcolor: isDark ? 'rgba(96,165,250,0.18)' : '#dbeafe',
              color: isDark ? '#bfdbfe' : '#2563eb',
              fontWeight: 800,
              textAlign: 'center',
            }}
          >
            {items.length}
          </Typography>
        </Box>
        <Box
          role="list"
          aria-label="최근 사용 목록"
          // 5건 높이(46px × 5 + 간격 4px × 4)를 유지하고 나머지는 스크롤
          sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, maxHeight: 246, overflowY: 'auto' }}
        >
          {items.length === 0 ? (
            <Typography
              variant="caption"
              sx={{
                color: isDark ? '#94a3b8' : '#64748b',
                lineHeight: 1.5,
              }}
            >
              최근 방문한 메뉴가 없습니다.
            </Typography>
          ) : (
            items.map((item) => (
              <Button
                key={`${item.moduleId}:${item.menuId}`}
                variant="text"
                onClick={() => onSelect?.(item.path)}
                sx={{
                  justifyContent: 'flex-start',
                  alignItems: 'flex-start',
                  px: 1,
                  py: 0.7,
                  minHeight: 46,
                  flexShrink: 0,
                  borderRadius: 1,
                  color: isDark ? '#dbeafe' : '#1e293b',
                  bgcolor: isDark
                    ? 'rgba(96,165,250,0.08)'
                    : 'rgba(37,99,235,0.04)',
                  textTransform: 'none',
                  fontWeight: 600,
                  textAlign: 'left',
                  '&:focus-visible': {
                    outline: `2px solid ${isDark ? '#93c5fd' : '#2563eb'}`,
                    outlineOffset: 1,
                  },
                  '&:hover': {
                    bgcolor: isDark
                      ? 'rgba(96,165,250,0.12)'
                      : 'rgba(37,99,235,0.08)',
                  },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    bgcolor: '#60a5fa',
                    mr: 1,
                    mt: 0.6,
                    flexShrink: 0,
                  }}
                />
                <Box sx={{ minWidth: 0, display: 'block', flex: 1 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{
                        display: 'block',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      {item.label}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        flexShrink: 0,
                        color: isDark ? '#93c5fd' : '#2563eb',
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        lineHeight: 1.2,
                      }}
                    >
                      {formatRecentMenuTime(item.visitedAt)}
                    </Typography>
                  </Box>
                  <Typography
                    component="span"
                    sx={{
                      display: 'block',
                      mt: 0.2,
                      color: isDark ? '#94a3b8' : '#64748b',
                      fontSize: '0.68rem',
                      lineHeight: 1.2,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.breadcrumbPath ||
                      [item.moduleName || item.moduleId, item.label].join(
                        ' > ',
                      )}
                  </Typography>
                </Box>
              </Button>
            ))
          )}
        </Box>
      </Box>
  );
}

import {
  Box,
  ListItemButton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { Link } from 'react-router-dom';
import StarOutlineOutlined from '@mui/icons-material/StarOutlineOutlined';
import type { ModuleItem } from '../types/dashboard';

type DashboardModuleSectionProps = {
  moduleItems: ModuleItem[];
  selectedModuleId: string;
  isMobile?: boolean;
  hasFavorites?: boolean;
  favoritesSelected?: boolean;
  logoImage?: string;
  onModuleChange: (moduleId: string) => void;
  onFavoritesSelect?: () => void;
};

export function DashboardModuleSection({
  moduleItems,
  selectedModuleId,
  isMobile = false,
  hasFavorites = false,
  favoritesSelected = false,
  logoImage = '',
  onModuleChange,
  onFavoritesSelect,
}: DashboardModuleSectionProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const railBg = isDark ? '#0b1220' : '#edf3ff';

  return (
    <Box
      component="nav"
      aria-label="모듈 선택"
      sx={{
        width: isMobile ? '100%' : 92,
        minWidth: 0,
        bgcolor: railBg,
        borderRight: isMobile ? 0 : `1px solid ${theme.palette.divider}`,
        borderBottom: isMobile ? `1px solid ${theme.palette.divider}` : 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pt: isMobile ? 0.5 : 0,
        pb: isMobile ? 0.5 : 2,
        px: 1,
      }}
    >
      {!isMobile && <Typography
        component={Link}
        to="/groupware/overview"
        variant="caption"
        sx={{
          // 옆의 '모듈 선택' 머리글·페이지 머리글과 높이를 맞춘다.
          height: 'var(--dashboard-header-height, 58px)',
          boxSizing: 'border-box',
          alignSelf: 'stretch',
          flexShrink: 0,
          mx: -1,
          mb: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          letterSpacing: '0.12em',
          color: isDark ? '#cbd5e1' : '#475569',
          textAlign: 'center',
          textDecoration: 'none',
          lineHeight: 1.2,
        }}
      >
        {logoImage ? (
          <Box component="img" src={logoImage} alt="회사 로고"
            sx={{ display: 'block', width: 76, height: 'auto', maxHeight: 40, objectFit: 'contain',
              ...(isDark ? { bgcolor: '#ffffff', borderRadius: 1, p: 0.5 } : {}) }} />
        ) : 'F1-ERP'}
      </Typography>}

      <Stack direction={isMobile ? 'row' : 'column'} spacing={1}
        sx={{ width: '100%', minWidth: 0, overflowX: isMobile ? 'auto' : 'visible' }}>
        {moduleItems.map(({ id, name, icon }) => (
          <ListItemButton
            key={id}
            selected={selectedModuleId === id}
            onClick={(event) => {
              event.currentTarget.blur();
              onModuleChange(id);
            }}
            aria-label={name}
            sx={{
              borderRadius: 1,
              minHeight: isMobile ? 44 : 56,
              minWidth: isMobile ? 68 : 0,
              flexShrink: 0,
              px: 0.5,
              py: 0.5,
              color:
                selectedModuleId === id
                  ? isDark
                    ? '#ffffff'
                    : '#1d4ed8'
                  : isDark
                    ? '#cbd5e1'
                    : '#475569',
              background:
                selectedModuleId === id
                  ? isDark
                    ? 'linear-gradient(180deg, rgba(59,130,246,0.30), rgba(30,64,175,0.18))'
                    : 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)'
                  : 'transparent',
              border:
                selectedModuleId === id
                  ? isDark
                    ? '1px solid rgba(96,165,250,0.6)'
                    : '1px solid rgba(37,99,235,0.75)'
                  : '1px solid transparent',
              boxShadow:
                selectedModuleId === id && !isDark
                  ? '0 8px 18px rgba(37, 99, 235, 0.16)'
                  : 'none',
              '&:hover': {
                bgcolor: isDark
                  ? 'rgba(148, 163, 184, 0.08)'
                  : 'rgba(96, 165, 250, 0.06)',
              },
              '&.Mui-selected': {
                bgcolor: isDark
                  ? 'linear-gradient(180deg, rgba(59,130,246,0.30), rgba(30,64,175,0.18))'
                  : 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)',
              },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.4,
                width: '100%',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  lineHeight: 1,
                  color: 'currentColor',
                }}
              >
                {icon}
              </Box>
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  lineHeight: 1.1,
                  textAlign: 'center',
                }}
              >
                {name}
              </Typography>
            </Box>
          </ListItemButton>
        ))}
        {hasFavorites && (
          <ListItemButton
            selected={favoritesSelected}
            onClick={(event) => {
              event.currentTarget.blur();
              onFavoritesSelect?.();
            }}
            aria-label="즐겨찾기"
            sx={{
              borderRadius: 1,
              minHeight: isMobile ? 44 : 56,
              minWidth: isMobile ? 68 : 0,
              flexShrink: 0,
              px: 0.5,
              py: 0.5,
              color: favoritesSelected ? '#1d4ed8' : isDark ? '#cbd5e1' : '#475569',
              '&.Mui-selected': {
                bgcolor: isDark
                  ? 'rgba(59,130,246,0.3)'
                  : 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)',
              },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.4,
                width: '100%',
              }}
            >
              <StarOutlineOutlined fontSize="medium" />
              <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 700 }}>
                즐겨찾기
              </Typography>
            </Box>
          </ListItemButton>
        )}
      </Stack>
    </Box>
  );
}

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
import { menuPalette } from './menuPalette';

type DashboardModuleSectionProps = {
  moduleItems: ModuleItem[];
  selectedModuleId: string;
  hasFavorites?: boolean;
  favoritesSelected?: boolean;
  logoImage?: string;
  onModuleChange: (moduleId: string) => void;
  onFavoritesSelect?: () => void;
};

export function DashboardModuleSection({
  moduleItems,
  selectedModuleId,
  hasFavorites = false,
  favoritesSelected = false,
  logoImage = '',
  onModuleChange,
  onFavoritesSelect,
}: DashboardModuleSectionProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const palette = menuPalette(isDark);
  const railBg = isDark ? '#0b1220' : '#ffffff';
  const itemSx = (selected: boolean) => ({
    flexGrow: 0,
    flexShrink: 0,
    width: 64,
    minWidth: 0,
    minHeight: 58,
    px: 0.25,
    py: 0.5,
    // 선택 띠는 메뉴와 같이 선택 배경의 왼쪽 끝에 붙인다.
    borderLeft: `3px solid ${selected ? palette.bar : 'transparent'}`,
    borderRadius: '4px 12px 12px 4px',
    color: selected ? palette.selectedText : isDark ? '#cbd5e1' : '#566074',
    '&:hover': { bgcolor: palette.hover },
    '&.Mui-selected, &.Mui-selected:hover': { bgcolor: palette.selectedBg },
  } as const);

  return (
    <Box
      component="nav"
      aria-label="모듈 선택"
      sx={{
        width: 92,
        minWidth: 0,
        bgcolor: railBg,
        borderRight: `1px solid ${theme.palette.divider}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pb: 2,
        px: 1,
      }}
    >
      <Typography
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
      </Typography>

      <Stack spacing={0.25} sx={{ width: '100%', minWidth: 0, alignItems: 'center' }}>
        {moduleItems.map(({ id, name, icon }) => (
          <ListItemButton
            key={id}
            selected={selectedModuleId === id}
            onClick={(event) => {
              event.currentTarget.blur();
              onModuleChange(id);
            }}
            aria-label={name}
            sx={itemSx(selectedModuleId === id)}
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
                  fontSize: '0.6875rem',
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
            sx={itemSx(favoritesSelected)}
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
              <Typography variant="caption" sx={{ fontSize: '0.6875rem', fontWeight: 700 }}>
                즐겨찾기
              </Typography>
            </Box>
          </ListItemButton>
        )}
      </Stack>
    </Box>
  );
}

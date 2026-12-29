import { Box, Drawer, useTheme } from '@mui/material';
import type { ModuleItem } from '../types/dashboard';
import { DashboardMenuTree } from './DashboardMenuTree';
import { DashboardModuleSection } from './DashboardModuleSection';
import { MenuFavoritesTree } from './MenuFavoritesTree';
import type { MenuFavoritesResponse } from '../types/menuFavorite.types';

type RecentMenuEntry = {
  menuId: string;
  moduleId: string;
  breadcrumbPath?: string;
  label: string;
  path: string;
  visitedAt: number;
};

type DashboardSidebarProps = {
  moduleItems: ModuleItem[];
  selectedModuleId: string;
  selectedModule: ModuleItem;
  favorites?: MenuFavoritesResponse;
  favoritesSelected?: boolean;
  logoImage?: string;
  onFavoritesSelect?: () => void;
  onFavoritesMore?: () => void;
  onFavoriteMenuSelect?: (moduleId: string, menuId: string) => void;
  onFavoritesRefresh?: () => Promise<void>;
  onFavoritesError?: (message: string) => void;
  expandedItemIds: string[];
  selectedMenuId: string;
  recentMenuItems?: RecentMenuEntry[];
  onModuleChange: (moduleId: string) => void;
  onMenuSelect: (menuId: string) => void;
  onRecentMenuSelect?: (path: string) => void;
  isMenuPanelCollapsed: boolean;
  isMobile: boolean;
  isMobileMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMobileMenu: () => void;
};

export function DashboardSidebar({
  moduleItems,
  selectedModuleId,
  selectedModule,
  favorites,
  favoritesSelected = false,
  logoImage,
  onFavoritesSelect,
  onFavoritesMore,
  onFavoriteMenuSelect,
  onFavoritesRefresh,
  onFavoritesError,
  expandedItemIds,
  selectedMenuId,
  recentMenuItems = [],
  onModuleChange,
  onMenuSelect,
  onRecentMenuSelect,
  isMenuPanelCollapsed,
  isMobile,
  isMobileMenuOpen,
  onToggleMenu,
  onCloseMobileMenu,
}: DashboardSidebarProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Box sx={{ display: 'flex', flexShrink: 0, minWidth: 0 }}>
      <DashboardModuleSection
        isMobile={isMobile}
        moduleItems={moduleItems}
        selectedModuleId={selectedModuleId}
        hasFavorites={Boolean(favorites?.favorites.length)}
        favoritesSelected={favoritesSelected}
        logoImage={logoImage}
        onModuleChange={onModuleChange}
        onFavoritesSelect={onFavoritesSelect}
      />

      {(!isMenuPanelCollapsed || (isMobile && isMobileMenuOpen)) && (
        <Drawer
          variant={isMobile ? 'temporary' : 'permanent'}
          open={isMobile ? isMobileMenuOpen : true}
          onClose={onCloseMobileMenu}
          sx={{
            width: isMobile ? 0 : 288,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              position: isMobile ? 'fixed' : 'relative',
              width: isMobile ? 'min(320px, calc(100vw - 32px))' : 288,
              bgcolor: isDark ? '#0f172a' : '#f8fafc',
              color: isDark ? '#e2e8f0' : '#0f172a',
              borderRight: `1px solid ${theme.palette.divider}`,
              boxSizing: 'border-box',
              display: 'flex',
              boxShadow: isDark
                ? 'inset 0 0 0 1px rgba(148,163,184,0.08)'
                : 'none',
            },
          }}
        >
          {favoritesSelected && favorites && onFavoritesRefresh && onFavoritesError ? (
            <MenuFavoritesTree
              favorites={favorites}
              moduleItems={moduleItems}
              onMenuSelect={onFavoriteMenuSelect ?? (() => undefined)}
              onRefresh={onFavoritesRefresh}
              onError={onFavoritesError}
            />
          ) : (
            <DashboardMenuTree
              selectedModule={selectedModule}
              expandedItemIds={expandedItemIds}
              selectedMenuId={selectedMenuId}
              recentMenuItems={recentMenuItems}
              favorites={favorites}
              onFavoritesRefresh={onFavoritesRefresh}
              onFavoritesError={onFavoritesError}
              onFavoritesMore={onFavoritesMore}
              onMenuSelect={onMenuSelect}
              onRecentMenuSelect={onRecentMenuSelect}
              onToggleMenu={onToggleMenu}
            />
          )}
        </Drawer>
      )}
    </Box>
  );
}

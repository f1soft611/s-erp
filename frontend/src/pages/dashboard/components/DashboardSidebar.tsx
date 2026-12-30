import { Box, Drawer, useTheme } from '@mui/material';
import { useState } from 'react';
import type { ModuleItem } from '../types/dashboard';
import { DashboardMenuTree } from './DashboardMenuTree';
import { DashboardModuleSection } from './DashboardModuleSection';
import { MenuFavoritesTree } from './MenuFavoritesTree';
import { MENU_PANEL_WIDTH } from '../hooks/useDashboardResponsive';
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
  onMenuSelect: (menuId: string, moduleId?: string) => void;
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
  // 모바일에서는 모듈을 눌러도 이동하지 않고 메뉴 목록만 바꾼다. 창을 닫으면 현재 모듈로 돌아간다.
  const [browsedModuleId, setBrowsedModuleId] = useState<string | null>(null);
  if (browsedModuleId !== null && !(isMobile && isMobileMenuOpen)) {
    setBrowsedModuleId(null);
  }

  const browsedModule = moduleItems.find((module) => module.id === browsedModuleId);
  const treeModule = browsedModule ?? selectedModule;
  const isRouteModule = treeModule.id === selectedModule.id;
  const showFavorites = favoritesSelected && !browsedModule;
  const closeAfterSelect = () => {
    if (isMobile) onCloseMobileMenu();
  };

  const moduleSection = (
    <DashboardModuleSection
      moduleItems={moduleItems}
      selectedModuleId={browsedModule?.id ?? selectedModuleId}
      hasFavorites={Boolean(favorites?.favorites.length)}
      favoritesSelected={showFavorites}
      logoImage={logoImage}
      onModuleChange={(moduleId) => {
        if (!isMobile) {
          onModuleChange(moduleId);
          return;
        }
        setBrowsedModuleId(moduleId);
      }}
      onFavoritesSelect={() => {
        setBrowsedModuleId(null);
        onFavoritesSelect?.();
      }}
    />
  );

  return (
    <Box sx={{ display: 'flex', flexShrink: 0, minWidth: 0 }}>
      {!isMobile && moduleSection}

      {(!isMenuPanelCollapsed || (isMobile && isMobileMenuOpen)) && (
        <Drawer
          variant={isMobile ? 'temporary' : 'permanent'}
          open={isMobile ? isMobileMenuOpen : true}
          onClose={onCloseMobileMenu}
          sx={{
            width: isMobile ? 0 : MENU_PANEL_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              position: isMobile ? 'fixed' : 'relative',
              width: isMobile ? 'min(380px, calc(100vw - 32px))' : MENU_PANEL_WIDTH,
              bgcolor: isDark ? '#0f172a' : '#ffffff',
              color: isDark ? '#e2e8f0' : '#0f172a',
              borderRight: `1px solid ${theme.palette.divider}`,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: isMobile ? 'row' : 'column',
              boxShadow: isDark
                ? 'inset 0 0 0 1px rgba(148,163,184,0.08)'
                : 'none',
            },
          }}
        >
          {isMobile && (
            <Box sx={{ display: 'flex', flexShrink: 0, overflowY: 'auto' }}>{moduleSection}</Box>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0 }}>
            {showFavorites && favorites && onFavoritesRefresh && onFavoritesError ? (
              <MenuFavoritesTree
                favorites={favorites}
                moduleItems={moduleItems}
                onMenuSelect={(moduleId, menuId) => {
                  onFavoriteMenuSelect?.(moduleId, menuId);
                  closeAfterSelect();
                }}
                onRefresh={onFavoritesRefresh}
                onError={onFavoritesError}
                recentMenuItems={recentMenuItems}
                onRecentMenuSelect={(path) => {
                  onRecentMenuSelect?.(path);
                  closeAfterSelect();
                }}
              />
            ) : (
              <DashboardMenuTree
                selectedModule={treeModule}
                expandedItemIds={isRouteModule ? expandedItemIds : []}
                selectedMenuId={isRouteModule ? selectedMenuId : ''}
                recentMenuItems={recentMenuItems}
                favorites={favorites}
                onFavoritesRefresh={onFavoritesRefresh}
                onFavoritesError={onFavoritesError}
                onFavoritesMore={() => {
                  setBrowsedModuleId(null);
                  onFavoritesMore?.();
                }}
                onMenuSelect={(menuId) => {
                  onMenuSelect(menuId, treeModule.id);
                  closeAfterSelect();
                }}
                onRecentMenuSelect={(path) => {
                  onRecentMenuSelect?.(path);
                  closeAfterSelect();
                }}
                onToggleMenu={onToggleMenu}
              />
            )}
          </Box>
        </Drawer>
      )}
    </Box>
  );
}

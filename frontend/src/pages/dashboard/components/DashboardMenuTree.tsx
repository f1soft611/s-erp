import {
  Alert,
  Box,
  IconButton,
  Snackbar,
  Typography,
  useTheme,
} from '@mui/material';
import KeyboardDoubleArrowLeftOutlined from '@mui/icons-material/KeyboardDoubleArrowLeftOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import StarOutlined from '@mui/icons-material/StarOutlined';
import StarOutlineOutlined from '@mui/icons-material/StarOutlineOutlined';
import { SimpleTreeView, TreeItem } from '@mui/x-tree-view';
import type { MenuTreeNode, ModuleItem } from '../types/dashboard';
import type { MenuFavoritesResponse, FavoriteMenu } from '../types/menuFavorite.types';
import { useState, type MouseEvent } from 'react';
import {
  createMenuFavorite,
  createMenuFavoriteFolder,
  deleteMenuFavorite,
  deleteMenuFavoriteFolder,
  moveMenuFavorite,
  renameMenuFavoriteFolder,
} from '../services/menuFavorite.service';
import {
  MenuFavoriteContextMenu,
  type FavoriteContextTarget,
} from './MenuFavoriteContextMenu';
import { MenuFavoriteEditDialog } from './MenuFavoriteEditDialog';
import { openMenuInNewWindow } from '../utils/openInNewWindow';
import { menuPalette, menuTreeItemSx } from './menuPalette';
import { RecentMenuSection, type RecentMenuEntry } from './RecentMenuSection';

type DashboardMenuTreeProps = {
  selectedModule: ModuleItem;
  expandedItemIds: string[];
  selectedMenuId: string;
  recentMenuItems?: RecentMenuEntry[];
  favorites?: MenuFavoritesResponse;
  onFavoritesRefresh?: () => Promise<void>;
  onMenuSelect: (menuId: string) => void;
  onRecentMenuSelect?: (path: string) => void;
  onToggleMenu?: () => void;
  onFavoritesError?: (message: string) => void;
  onFavoritesMore?: () => void;
};

export function DashboardMenuTree({
  selectedModule,
  expandedItemIds,
  selectedMenuId,
  recentMenuItems = [],
  favorites = { folders: [], favorites: [] },
  onFavoritesRefresh,
  onMenuSelect,
  onRecentMenuSelect,
  onToggleMenu,
  onFavoritesError,
  onFavoritesMore,
}: DashboardMenuTreeProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const palette = menuPalette(isDark);
  const expandedItemKey = expandedItemIds.join(',');
  const treeStateKey = `${selectedModule.id}:${expandedItemKey}:${selectedMenuId}`;
  const [contextTarget, setContextTarget] = useState<FavoriteContextTarget | null>(null);
  const [contextPosition, setContextPosition] = useState<{ top: number; left: number } | null>(null);
  const [localError, setLocalError] = useState('');
  const [editingFavorite, setEditingFavorite] = useState<{
    menuId: number;
    menuName: string;
    menuUrl: string;
    favorite: FavoriteMenu;
  } | null>(null);
  const runFavoriteAction = async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    try {
      const result = await action();
      await onFavoritesRefresh?.();
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : '즐겨찾기 작업에 실패했습니다.';
      if (onFavoritesError) {
        onFavoritesError(message);
      } else {
        setLocalError(message);
      }
      return undefined;
    }
  };
  const openFavoriteEditor = (
    target: Extract<FavoriteContextTarget, { kind: 'available-menu' }>,
  ) => {
    if (!target.favorite) return;
    setEditingFavorite({
      menuId: target.menuId,
      menuName: target.label,
      menuUrl: target.path,
      favorite: target.favorite,
    });
  };
  const openContextMenu = (event: MouseEvent<HTMLElement>, target: FavoriteContextTarget) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    setContextTarget(target);
    setContextPosition(
      event.type === 'contextmenu'
        ? { top: event.clientY, left: event.clientX }
        : { top: rect.bottom, left: rect.right },
    );
  };
  const favoritesByMenuId = new Map<number, FavoriteMenu>();
  favorites.favorites.forEach((favorite) => favoritesByMenuId.set(favorite.menuId, favorite));

  const renderMenuNode = (node: MenuTreeNode) => {
    const hasChildren = Boolean(node.children?.length);
    const isSelected = selectedMenuId === node.id;
    const isEligible =
      !hasChildren &&
      Boolean(node.path) &&
      node.menuId != null &&
      node.permissions?.read === true;
    const favorite = node.menuId == null ? undefined : favoritesByMenuId.get(node.menuId);
    const menuTarget: FavoriteContextTarget | null = isEligible && node.menuId != null
      ? {
          kind: 'available-menu',
          menuId: node.menuId,
          label: node.name,
          path: node.path!,
          ...(favorite ? { favorite } : {}),
        }
      : null;

    return (
      <TreeItem
        key={node.id}
        itemId={node.id}
        label={
          <Box
            sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}
          >
            <Box component="span" sx={{ flex: 1 }}>{node.name}</Box>
            {menuTarget && (
              <IconButton
                size="small"
                className="open-new-window-button"
                aria-label={`새 창으로 열기: ${node.name}`}
                title="새 창으로 열기"
                onClick={(event) => {
                  event.stopPropagation();
                  openMenuInNewWindow(menuTarget.path);
                }}
                sx={{ opacity: 0, '&:focus-visible': { opacity: 1 } }}
              >
                <OpenInNewOutlined fontSize="small" />
              </IconButton>
            )}
            {menuTarget && (
              <IconButton
                size="small"
                aria-label={`${favorite ? '즐겨찾기 편집' : '즐겨찾기 추가'}: ${node.name}`}
                aria-pressed={Boolean(favorite)}
                className={favorite ? undefined : 'favorite-off'}
                onClick={(event) => {
                  event.stopPropagation();
                  if (favorite) {
                    openFavoriteEditor(menuTarget);
                    return;
                  }
                  void runFavoriteAction(() =>
                    createMenuFavorite(menuTarget.menuId, null, node.name),
                  ).then((response) => {
                    const createdFavorite = response?.favorites.find(
                      (item) => item.menuId === node.menuId,
                    );
                    if (createdFavorite && menuTarget) {
                      setEditingFavorite({
                        menuId: menuTarget.menuId,
                        menuName: node.name,
                        menuUrl: menuTarget.path,
                        favorite: createdFavorite,
                      });
                    } else if (response) {
                      const message = '등록된 즐겨찾기를 응답에서 찾을 수 없습니다.';
                      onFavoritesError?.(message);
                      setLocalError(onFavoritesError ? '' : message);
                    }
                  });
                }}
              >
                {favorite ? (
                  <StarOutlined sx={{ fontSize: 16 }} color="warning" />
                ) : (
                  <StarOutlineOutlined sx={{ fontSize: 17 }} />
                )}
              </IconButton>
            )}
          </Box>
        }
        onClick={
          hasChildren
            ? undefined
            : (event: MouseEvent<HTMLElement>) => {
                if (menuTarget && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  openMenuInNewWindow(menuTarget.path);
                  return;
                }
                onMenuSelect(node.id);
              }
        }
        onAuxClick={
          menuTarget
            ? (event: MouseEvent<HTMLElement>) => {
                if (event.button !== 1) return;
                event.preventDefault();
                openMenuInNewWindow(menuTarget.path);
              }
            : undefined
        }
        onContextMenu={menuTarget ? (event) => openContextMenu(event, menuTarget) : undefined}
        onKeyDown={
          menuTarget
            ? (event) => {
                if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) {
                  return;
                }
                event.preventDefault();
                const rect = event.currentTarget.getBoundingClientRect();
                setContextTarget(menuTarget);
                setContextPosition({ top: rect.bottom, left: rect.left });
              }
            : undefined
        }
        sx={{
          ...menuTreeItemSx(isDark, { group: hasChildren, selected: isSelected }),
          '& > .MuiTreeItem-content:hover .open-new-window-button': { opacity: 1 },
          // 마우스를 쓰는 기기에서만 빈 별을 감춘다. 터치 기기는 항상 보여야 누를 수 있다.
          ...(isSelected
            ? {}
            : {
                '@media (hover: hover)': {
                  '& > .MuiTreeItem-content .favorite-off': { opacity: 0 },
                  '& > .MuiTreeItem-content:hover .favorite-off, & > .MuiTreeItem-content[data-focused] .favorite-off, & > .MuiTreeItem-content .favorite-off:focus-visible':
                    { opacity: 1 },
                },
              }),
        }}
      >
        {node.children?.map(renderMenuNode)}
      </TreeItem>
    );
  };

  return (
    <Box
      sx={{
        flex: 1,
        bgcolor: palette.panelBg,
        color: isDark ? '#e2e8f0' : '#0f172a',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        sx={{
          px: 2,
          height: 'var(--dashboard-header-height)',
          boxSizing: 'border-box',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Typography
          component="h2"
          noWrap
          sx={{ fontSize: '1.0625rem', fontWeight: 800, color: palette.strong, minWidth: 0 }}
        >
          {selectedModule.name}
        </Typography>
          {onToggleMenu && (
            <IconButton
              size="small"
              aria-label="메뉴 닫기"
              onClick={onToggleMenu}
              sx={{ color: isDark ? '#cbd5e1' : '#475569' }}
            >
              <KeyboardDoubleArrowLeftOutlined fontSize="small" />
            </IconButton>
          )}
      </Box>
      <Box
        sx={{
          px: 1.5,
          py: 1.5,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25,
          overflowY: 'auto',
        }}
      >
        <SimpleTreeView
          // 들여쓰기는 세로선 여백으로만 준다. 기본 깊이 여백까지 더하면 하위 메뉴가 너무 밀린다.
          itemChildrenIndentation={0}
          key={treeStateKey}
          defaultExpandedItems={expandedItemIds}
          defaultSelectedItems={selectedMenuId}
          expansionTrigger="content"
          sx={{ flex: 1, overflow: 'auto' }}
        >
          {selectedModule.tree.map(renderMenuNode)}
        </SimpleTreeView>
        <MenuFavoriteContextMenu
          target={contextTarget}
          anchorPosition={contextPosition}
          onClose={() => {
            setContextTarget(null);
            setContextPosition(null);
          }}
          folders={favorites.folders}
          folderCounts={new Map(
            favorites.folders.map((folder) => [
              folder.folderId,
              favorites.favorites.filter((favorite) => favorite.folderId === folder.folderId).length,
            ]),
          )}
          onCreateFolder={async (name) => {
            await runFavoriteAction(() => createMenuFavoriteFolder(name));
          }}
          onRenameFolder={async (id, name) => {
            await runFavoriteAction(() => renameMenuFavoriteFolder(id, name));
          }}
          onDeleteFolder={async (id) => {
            await runFavoriteAction(() => deleteMenuFavoriteFolder(id));
          }}
          onMoveFavorite={async (id, folderId) => {
            await runFavoriteAction(() => moveMenuFavorite(id, folderId));
          }}
          onDeleteFavorite={async (id) => {
            await runFavoriteAction(() => deleteMenuFavorite(id));
          }}
          onCreateFavorite={async (menuId, folderId) => {
            await runFavoriteAction(() => createMenuFavorite(menuId, folderId));
          }}
          onEditFavorite={openFavoriteEditor}
        />
        {editingFavorite && (
          <MenuFavoriteEditDialog
            open
            menuName={editingFavorite.menuName}
            menuUrl={editingFavorite.menuUrl}
            favorite={editingFavorite.favorite}
            folders={favorites.folders}
            onClose={() => setEditingFavorite(null)}
            onMore={() => {
              setEditingFavorite(null);
              onFavoritesMore?.();
            }}
            onSave={async (name, folderId) => {
              await moveMenuFavorite(editingFavorite.favorite.favoriteId, folderId, name);
              await onFavoritesRefresh?.();
            }}
            onRemove={async () => {
              await deleteMenuFavorite(editingFavorite.favorite.favoriteId);
              await onFavoritesRefresh?.();
            }}
          />
        )}
        <Snackbar open={Boolean(localError)} autoHideDuration={5000} onClose={() => setLocalError('')}>
          <Alert severity="error" onClose={() => setLocalError('')}>{localError}</Alert>
        </Snackbar>
      </Box>
      <RecentMenuSection items={recentMenuItems} onSelect={onRecentMenuSelect} />
    </Box>
  );
}

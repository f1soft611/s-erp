import {
  AppBar,
  Avatar,
  Box,
  Button,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Divider,
  Tooltip,
  Typography,
  useTheme,
  Snackbar,
  Alert,
} from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import MenuOpenOutlined from '@mui/icons-material/MenuOpenOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { PageLoadBoundary } from '../../shared/components/PageLoadBoundary';
import { useInitialLoadState } from '../../shared/hooks/useInitialLoadState';
import { NotificationCenter } from '../../shared/components/NotificationCenter';
import { PushEnablePrompt } from '../../shared/components/PushEnablePrompt';
import { releasePushOnLogout } from '../../shared/services/pushTenant';
import { MessageCenter } from '../../shared/components/MessageCenter';
import { UnifiedSearch } from '../../shared/components/search/UnifiedSearch';
import { UnifiedSearchPage } from '../search/UnifiedSearchPage';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import SecurityOutlined from '@mui/icons-material/SecurityOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppSettings } from '../../shared/context/appSettings';
import { logout, getStoredAuth } from '../../shared/services/authService';
import {
  buildPageContent,
  buildModuleItems,
  defaultPage,
  pageContentMap,
} from './services/dashboardData';
import {
  buildModuleDescriptors,
  emptyUserMenuResponse,
  fetchMyMenus,
  hydrateModuleDescriptors,
} from './services/menuService';
import {
  fetchMenuFavorites,
} from './services/menuFavorite.service';
import type { MenuFavoritesResponse } from './types/menuFavorite.types';
import { recordMenuOpen } from '../settings/system/history/services/accessHistory.service';
import { fetchModuleRows } from '../settings/system/modules/services/moduleManagement.service';
import { DashboardSidebar } from './components/DashboardSidebar';
import { useCompanyLogo } from '../../shared/hooks/useCompanyLogo';
import { DashboardContent } from './components/DashboardContent';
import { GridDecimalModuleProvider } from '../../shared/grid-decimal-policy/GridDecimalPolicy';
import { useDashboardResponsive } from './hooks/useDashboardResponsive';
import type {
  MenuTreeNode,
  ModuleItem,
  UserMenuResponse,
} from './types/dashboard';
import { parseDocumentApprovalScope } from '../groupware/documents/write/data/documentPresentation';
import { parseDocumentShareLink } from '../groupware/documents/write/data/documentShareLink';
import type { DocumentApprovalScope } from '../groupware/documents/write/types/documentWrite.types';
import { NotFoundPage } from '../errors/NotFoundPage';
import { NotificationInboxPage } from '../groupware/notifications/NotificationInboxPage';
import { MessageInboxPage } from '../groupware/messages/MessageInboxPage';
import { clearPageSessionState } from '../../shared/hooks/usePageSessionState';
import {
  beginBootMenuLoad,
  cancelBootMenuLoad,
  finishBootMenuLoad,
} from '../../shared/bootSplash';

const themeOptions = [
  { value: 'light', label: '밝은 테마' },
  { value: 'dark', label: '다크 테마' },
];

const displayScaleOptions = [
  { value: 0.9, label: '작게' },
  { value: 1, label: '보통' },
  { value: 1.1, label: '조금 크게' },
  { value: 1.2, label: '크게' },
  { value: 1.3, label: '가장 크게' },
  { value: 1, label: '초기화', icon: <ReplayOutlined fontSize="small" /> },
];

const normalizeRoutePath = (path?: string | null): string => {
  const normalized = (path ?? '').trim();
  if (!normalized || normalized === '/') {
    return '/';
  }

  return normalized.replace(/\/+$/, '') || '/';
};

const resolveLegacyRoutePath = (pathname: string): string => {
  if (!pathname || pathname === '/') {
    return '/';
  }

  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return '/';
  }

  if (pathname.startsWith('/dashboard/')) {
    return pathname.replace(/^\/dashboard/, '') || '/';
  }

  return pathname;
};

const getModuleRoutePath = (module: ModuleItem): string =>
  normalizeRoutePath(module.path ?? `/${module.id}`);

const getMenuRoutePath = (module: ModuleItem, menuId: string): string => {
  const modulePath = getModuleRoutePath(module);
  const directMatch =
    module.menus.find((menu) => menu.id === menuId)?.path ??
    findMenuPath(module.tree, menuId)?.node.path;

  if (directMatch) {
    return normalizeRoutePath(directMatch);
  }

  return `${modulePath === '/' ? '' : modulePath}/${menuId}`;
};

function findMenuPath(
  nodes: MenuTreeNode[],
  menuId: string,
  parentIds: string[] = [],
  parentNames: string[] = [],
):
  | {
      node: MenuTreeNode;
      parentIds: string[];
      parentNames: string[];
    }
  | undefined {
  for (const node of nodes) {
    if (node.id === menuId) {
      return { node, parentIds, parentNames };
    }

    const childPath = node.children
      ? findMenuPath(
          node.children,
          menuId,
          [...parentIds, node.id],
          [...parentNames, node.name],
        )
      : undefined;

    if (childPath) {
      return childPath;
    }
  }

  return undefined;
}

type RecentMenuEntry = {
  menuId: string;
  moduleId: string;
  moduleName?: string;
  breadcrumbPath?: string;
  label: string;
  path: string;
  visitedAt: number;
};

const RECENT_MENU_STORAGE_KEY = 's-erp:recent-menu-history';
const COMMON_CODE_PAGE_SESSION_KEY = 's-erp:page:common-code-management';
const MENU_MANAGEMENT_PAGE_SESSION_KEY = 's-erp:page:menu-management';
const RECENT_MENU_LIMIT = 10;

const readRecentMenus = (): RecentMenuEntry[] => {
  if (typeof window === 'undefined') {
    return [];
  }

  for (const storageName of ['localStorage', 'sessionStorage'] as const) {
    try {
      const rawValue = window[storageName].getItem(RECENT_MENU_STORAGE_KEY);
      if (!rawValue) {
        continue;
      }
      const parsedValue: unknown = JSON.parse(rawValue);
      if (!Array.isArray(parsedValue)) {
        continue;
      }
      return parsedValue.filter((value: unknown): value is RecentMenuEntry => {
        if (!value || typeof value !== 'object') {
          return false;
        }
        const entry = value as Partial<RecentMenuEntry>;
        return typeof entry.menuId === 'string'
          && typeof entry.moduleId === 'string'
          && typeof entry.label === 'string'
          && typeof entry.path === 'string'
          && typeof entry.visitedAt === 'number'
          && Number.isFinite(entry.visitedAt)
          && (entry.moduleName === undefined || typeof entry.moduleName === 'string')
          && (entry.breadcrumbPath === undefined || typeof entry.breadcrumbPath === 'string');
      }).slice(0, RECENT_MENU_LIMIT);
    } catch {
      // Try the legacy session history if persistent storage is unavailable or invalid.
    }
  }
  return [];
};

const writeRecentMenus = (items: RecentMenuEntry[]) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      RECENT_MENU_STORAGE_KEY,
      JSON.stringify(items),
    );
    window.sessionStorage.removeItem(RECENT_MENU_STORAGE_KEY);
  } catch {
    // Ignore storage errors; the user still gets the current page flow.
  }
};

function DashboardPage() {
  const navigate = useNavigate();
  const [moduleItems, setModuleItems] = useState<ModuleItem[]>([]);
  const [profile, setProfile] = useState<UserMenuResponse['user']>(
    emptyUserMenuResponse.user,
  );
  const [deliveryPlanMode, setDeliveryPlanMode] = useState<UserMenuResponse['deliveryPlanMode']>(
    emptyUserMenuResponse.deliveryPlanMode,
  );
  const companyLogo = useCompanyLogo() ?? '';
  const [menusLoading, setMenusLoading] = useState(true);
  const [favorites, setFavorites] = useState<MenuFavoritesResponse>({
    folders: [],
    favorites: [],
  });
  const [favoritesSelected, setFavoritesSelected] = useState(false);
  const [favoritesMessage, setFavoritesMessage] = useState('');
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState();
  const [menusReloadToken, setMenusReloadToken] = useState(0);
  const bootMenuToken = useRef<ReturnType<typeof beginBootMenuLoad>>(null);
  const bootMenuSucceeded = useRef(false);
  const lastRecordedMenuRef = useRef('');
  const lastMenuOpenUrlRef = useRef('');
  const [recentMenuState, setRecentMenuState] = useState(readRecentMenus);
  const defaultModule = moduleItems[0];
  const defaultMenuId = defaultModule?.menus[0]?.id ?? '';
  const emptyModule: ModuleItem = {
    id: '',
    name: '접근 가능한 메뉴 없음',
    icon: null,
    tree: [],
    menus: [],
  };

  useLayoutEffect(() => {
    const token = beginBootMenuLoad();
    bootMenuToken.current = token;
    return () => {
      queueMicrotask(() => cancelBootMenuLoad(token));
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      });

    // 로그인 직후 토큰 갱신 등과 겹치는 순간적인 네트워크 오류를 흡수하기 위해 1회 재시도한다.
    const loadOnce = () => Promise.all([fetchMyMenus(), fetchModuleRows()]);

    setMenusLoading(true);
    bootMenuSucceeded.current = false;
    start();

    loadOnce()
      .catch(async (error) => {
        if (cancelled) {
          throw error;
        }
        await wait(500);
        return loadOnce();
      })
      .then(([response, moduleRows]) => {
        if (cancelled) {
          return;
        }

        setProfile(response.user ?? emptyUserMenuResponse.user);
        setDeliveryPlanMode(response.deliveryPlanMode ?? 'AUTO');
        const sourceModules = buildModuleDescriptors(response);
        setModuleItems(
          buildModuleItems(hydrateModuleDescriptors(sourceModules, moduleRows)),
        );
        bootMenuSucceeded.current = true;
        succeed();
        fetchMenuFavorites()
          .then(setFavorites)
          .catch((cause: unknown) => {
            if (!cancelled) {
              setFavoritesMessage(
                cause instanceof Error ? cause.message : '즐겨찾기를 불러오지 못했습니다.',
              );
            }
          });
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          fail(cause);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMenusLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [menusReloadToken, start, succeed, fail]);

  useEffect(() => {
    if (!menusLoading) {
      finishBootMenuLoad(bootMenuToken.current, bootMenuSucceeded.current);
    }
  }, [menusLoading]);
  const location = useLocation();
  const shortLinkDetail = location.state?.shortLinkDetail;
  const sharedId = Number.isSafeInteger(shortLinkDetail?.contentId) && shortLinkDetail.contentId > 0
    ? shortLinkDetail.contentId as number : null;
  const dashboardScope = parseDocumentApprovalScope(
    new URLSearchParams(location.search).get('dashboardScope'),
  );
  const approvalIdParam = new URLSearchParams(location.search).get('approvalId');
  const parsedApprovalId = approvalIdParam && /^\d+$/.test(approvalIdParam)
    ? Number(approvalIdParam)
    : null;
  const requestedApprovalId = shortLinkDetail?.paramName === 'approvalId' && sharedId !== null
    ? sharedId
    : parsedApprovalId !== null
    && Number.isSafeInteger(parsedApprovalId)
    && parsedApprovalId > 0
    ? parsedApprovalId
    : null;
  const postIdParam = new URLSearchParams(location.search).get('dashboardPostId');
  const parsedPostId = postIdParam && /^[1-9]\d*$/.test(postIdParam) ? Number(postIdParam) : null;
  const requestedPostId = shortLinkDetail?.contentType === 'NOTICE' ? sharedId
    : parsedPostId !== null && Number.isSafeInteger(parsedPostId) ? parsedPostId : null;
  const updateDashboardScope = (scope: DocumentApprovalScope | null) => {
    const searchParams = new URLSearchParams(location.search);
    if (scope) searchParams.set('dashboardScope', scope);
    else searchParams.delete('dashboardScope');
    const search = searchParams.toString();
    navigate(
      { pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash },
      { replace: true },
    );
  };
  const effectivePath = resolveLegacyRoutePath(location.pathname);
  const isSearchPage = normalizeRoutePath(effectivePath) === '/search';
  const isInboxPage = ['/groupware/notifications', '/groupware/messages'].includes(
    normalizeRoutePath(effectivePath),
  );
  const theme = useTheme();
  const [themeMenuAnchor, setThemeMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [displayScaleMenuAnchor, setDisplayScaleMenuAnchor] =
    useState<HTMLElement | null>(null);
  const [profileMenuAnchor, setProfileMenuAnchor] =
    useState<HTMLElement | null>(null);
  const { themeMode, setThemeMode, displayScale, setDisplayScale } =
    useAppSettings();
  const {
    isMobile,
    isMenuPanelCollapsed,
    isMobileMenuOpen,
    contentRef,
    toggleMenuPanel,
    closeMobileMenu,
  } = useDashboardResponsive();
  const pathSegments = effectivePath.split('/').filter(Boolean);
  const routeModuleId = pathSegments[0] ?? defaultModule?.id ?? '';
  const routeMenuId =
    pathSegments.length > 1
      ? pathSegments[pathSegments.length - 1]
      : defaultMenuId;

  const selectedModuleId = moduleItems.some(
    (module) =>
      module.id === routeModuleId ||
      normalizeRoutePath(module.path ?? `/${module.id}`) ===
        normalizeRoutePath(effectivePath),
  )
    ? routeModuleId
    : (defaultModule?.id ?? '');

  const selectedModule =
    moduleItems.find((module) => module.id === selectedModuleId) ??
    moduleItems[0] ??
    emptyModule;

  const selectedMenuPath = findMenuPath(selectedModule.tree, routeMenuId);
  const selectedMenu =
    selectedMenuPath && !selectedMenuPath.node.children?.length
      ? selectedMenuPath
      : undefined;
  const fallbackMenu = selectedModule.menus[0] ??
    defaultModule?.menus[0] ?? {
      id: defaultMenuId || 'empty-access',
      name: selectedModule.name,
      pageKey: defaultMenuId || 'empty-access',
    };
  const fallbackMenuPath = findMenuPath(selectedModule.tree, fallbackMenu.id);
  const selectedMenuId = selectedMenu?.node.id ?? fallbackMenu.id;
  const expandedItemIds =
    selectedMenu?.parentIds ?? fallbackMenuPath?.parentIds ?? [];
  const currentMenu = selectedMenu?.node ?? fallbackMenu;
  const currentPageKey = currentMenu.pageKey ?? currentMenu.id ?? defaultMenuId;
  const currentParentNames =
    selectedMenu?.parentNames ?? fallbackMenuPath?.parentNames ?? [];
  const breadcrumbItems = [
    selectedModule.name,
    ...currentParentNames,
    currentMenu.name,
  ];
  const recentBreadcrumbItems =
    selectedModule.id === 'groupware' && currentMenu.id === 'notice'
      ? [selectedModule.name, '커뮤니티', currentMenu.name]
      : breadcrumbItems;
  const recentBreadcrumbPath = recentBreadcrumbItems.join(' > ');

  const isValidDashboardRoute = useMemo(() => {
    const normalizedPath = normalizeRoutePath(effectivePath);
    if (normalizedPath === '/') {
      return true;
    }

    const validPaths = new Set<string>([
      '/',
      '/groupware/notifications',
      '/groupware/messages',
      '/search',
    ]);
    moduleItems.forEach((module) => {
      validPaths.add(normalizeRoutePath(module.path ?? `/${module.id}`));

      const collectTreePaths = (nodes: MenuTreeNode[]) => {
        nodes.forEach((node) => {
          if (node.path) {
            validPaths.add(normalizeRoutePath(node.path));
          }
          if (node.children?.length) {
            collectTreePaths(node.children);
          }
        });
      };

      collectTreePaths(module.tree);
      module.menus.forEach((menu) => {
        if (menu.path) {
          validPaths.add(normalizeRoutePath(menu.path));
        }
      });
    });

    return validPaths.has(normalizedPath);
  }, [effectivePath, moduleItems]);

  useEffect(() => {
    const pathname = location.pathname;
    if (!defaultModule) {
      return;
    }

    const isRootDashboardAlias =
      pathname === '/' ||
      pathname === '/dashboard' ||
      pathname === '/dashboard/';

    if (isRootDashboardAlias) {
      const firstMenu = defaultModule.menus[0];
      const nextPath =
        (firstMenu?.path ??
          getMenuRoutePath(defaultModule, firstMenu?.id ?? defaultMenuId)) ||
        getModuleRoutePath(defaultModule);

      if (nextPath !== pathname) {
        navigate(nextPath, { replace: true });
      }
    }
  }, [defaultModule, defaultMenuId, location.pathname, navigate]);

  const isDarkTheme = themeMode === 'dark';

  const handleModuleChange = (moduleId: string) => {
    setFavoritesSelected(false);
    const nextModule =
      moduleItems.find((module) => module.id === moduleId) ?? moduleItems[0];
    if (!nextModule) {
      return;
    }

    const nextMenu = nextModule.menus[0];
    const nextPath =
      nextMenu?.path ??
      (nextMenu
        ? getMenuRoutePath(nextModule, nextMenu.id)
        : getModuleRoutePath(nextModule));
    navigate(nextPath);
  };

  const handleMenuSelect = (menuId: string, moduleId?: string) => {
    const module = moduleItems.find((item) => item.id === moduleId) ?? selectedModule;
    const targetPath = getMenuRoutePath(module, menuId);
    navigate(targetPath);
  };

  const refreshFavorites = async () => {
    const response = await fetchMenuFavorites();
    setFavorites(response);
    setFavoritesMessage('');
  };

  const retryFavorites = async () => {
    try {
      await refreshFavorites();
    } catch (cause) {
      setFavoritesMessage(
        cause instanceof Error ? cause.message : '즐겨찾기를 불러오지 못했습니다.',
      );
    }
  };

  const handleFavoriteMenuSelect = (moduleId: string, menuId: string) => {
    const module = moduleItems.find((item) => item.id === moduleId);
    if (!module) return;
    navigate(getMenuRoutePath(module, menuId));
  };

  const handleRecentMenuSelect = (path: string) => {
    if (path) {
      navigate(path);
    }
  };

  const handleProfileAction = (action: 'profile' | 'security' | 'logout') => {
    if (action === 'logout') {
      handleLogout();
      return;
    }

    if (action === 'profile') {
      navigate('/dashboard/profile');
      return;
    }

    navigate('/dashboard/security');
  };

  const handleLogout = () => {
    clearPageSessionState(COMMON_CODE_PAGE_SESSION_KEY);
    clearPageSessionState(MENU_MANAGEMENT_PAGE_SESSION_KEY);
    // 로그아웃 전에 세션을 읽어 둔다.
    void releasePushOnLogout(getStoredAuth());
    logout();
    navigate('/login', { replace: true });
  };

  const profileName = profile.name?.trim() || profile.userId || '사용자';
  const profileDepartment = profile.departmentName?.trim() || '부서 정보 없음';
  const profileLevel = profile.levelName?.trim() || '직급 정보 없음';
  const profileEmail = profile.email?.trim() || '이메일 정보 없음';
  const profileInitial = profileName.charAt(0).toUpperCase() || 'A';
  const profileAvatarColor = '#2563eb';

  const handleOpenThemeMenu = (event: MouseEvent<HTMLElement>) => {
    setThemeMenuAnchor(event.currentTarget);
  };

  const handleOpenDisplayScaleMenu = (event: MouseEvent<HTMLElement>) => {
    setDisplayScaleMenuAnchor(event.currentTarget);
  };

  const handleThemeChange = (value: string) => {
    const nextTheme = value === 'dark' ? 'dark' : 'light';
    setThemeMode(nextTheme);
    setThemeMenuAnchor(null);
  };

  const handleDisplayScaleChange = (value: number | string) => {
    const nextScale = value === 'reset' ? 1 : Number(value);
    setDisplayScale(nextScale);
    setDisplayScaleMenuAnchor(null);
  };

  const hasAccessibleMenu = moduleItems.length > 0;

  useEffect(() => {
    if (menusLoading || !hasAccessibleMenu) {
      return;
    }

    setRecentMenuState((previousEntries) => {
      const validEntries = previousEntries
        .filter(
          (entry) =>
            entry.menuId !== 'empty-access' &&
            entry.label !== '접근 가능한 메뉴 없음',
        )
        .map((entry) => {
          if (entry.moduleId !== 'groupware' || entry.menuId !== 'notice') {
            return entry;
          }

          const expectedBreadcrumb = `${entry.moduleName || '그룹웨어'} > 커뮤니티 > ${entry.label}`;
          return entry.breadcrumbPath === expectedBreadcrumb
            ? entry
            : { ...entry, breadcrumbPath: expectedBreadcrumb };
        });

      return validEntries.length === previousEntries.length
        ? validEntries.every((entry, index) => entry === previousEntries[index])
          ? previousEntries
          : validEntries
        : validEntries;
    });
  }, [hasAccessibleMenu, menusLoading, setRecentMenuState]);

  useEffect(() => {
    if (
      menusLoading ||
      isSearchPage ||
      !hasAccessibleMenu ||
      !selectedModule.id ||
      selectedMenuId === 'empty-access'
    ) {
      return;
    }

    const nextPath = normalizeRoutePath(
      location.pathname || getMenuRoutePath(selectedModule, selectedMenuId),
    );
    const nextSignature = `${selectedModuleId}:${selectedMenuId}:${nextPath}`;

    if (
      !selectedMenuId ||
      !nextPath ||
      lastRecordedMenuRef.current === nextSignature
    ) {
      return;
    }

    lastRecordedMenuRef.current = nextSignature;

    const nextEntry: RecentMenuEntry = {
      menuId: selectedMenuId,
      moduleId: selectedModuleId,
      moduleName: selectedModule.name,
      breadcrumbPath: recentBreadcrumbPath,
      label: currentMenu.name,
      path: nextPath,
      visitedAt: Date.now(),
    };

    setRecentMenuState((previousEntries) => {
      const normalizedPrevious = Array.isArray(previousEntries)
        ? previousEntries.filter(
            (entry) => entry && typeof entry.menuId === 'string',
          )
        : [];

      const nextEntries = [
        nextEntry,
        ...normalizedPrevious.filter(
          (entry) => entry.menuId !== nextEntry.menuId,
        ),
      ].slice(0, RECENT_MENU_LIMIT);

      const lookup = new Map<string, RecentMenuEntry>();
      nextEntries.forEach((entry) => {
        if (entry && entry.menuId) {
          lookup.set(entry.menuId, entry);
        }
      });

      return Array.from(lookup.values()).sort(
        (left, right) => right.visitedAt - left.visitedAt,
      );
    });
  }, [
    currentMenu.id,
    currentMenu.name,
    isSearchPage,
    hasAccessibleMenu,
    location.pathname,
    menusLoading,
    recentBreadcrumbPath,
    selectedMenuId,
    selectedModule,
    selectedModuleId,
    setRecentMenuState,
  ]);

  const currentMenuUrl = currentMenu.path ?? '';
  useEffect(() => {
    if (menusLoading || isSearchPage || isInboxPage || !hasAccessibleMenu || !currentMenuUrl) return;
    if (lastMenuOpenUrlRef.current === currentMenuUrl) return;
    lastMenuOpenUrlRef.current = currentMenuUrl;
    recordMenuOpen(currentMenuUrl);
  }, [menusLoading, isSearchPage, isInboxPage, hasAccessibleMenu, currentMenuUrl]);

  useEffect(() => {
    writeRecentMenus(recentMenuState);
  }, [recentMenuState]);

  const content = useMemo(() => {
    const baseContent =
      pageContentMap[currentPageKey] ??
      pageContentMap[defaultMenuId] ??
      defaultPage;
    return buildPageContent(baseContent, currentMenu);
  }, [currentMenu, currentPageKey, defaultMenuId]);

  const isRootDashboardAlias =
    normalizeRoutePath(effectivePath) === '/' ||
    normalizeRoutePath(effectivePath) === '/dashboard';

  if (!initialLoad.error && !menusLoading && !isValidDashboardRoute && !isRootDashboardAlias) {
    return <NotFoundPage />;
  }

  if (initialLoad.error) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          bgcolor: theme.palette.background.default,
          color: theme.palette.text.primary,
        }}
      >
        <PageLoadBoundary {...initialLoad} label="메뉴"
          onRetry={() => setMenusReloadToken((token) => token + 1)} />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        height: '100vh',
        minHeight: 0,
        overflow: 'hidden',
        '--dashboard-header-height': '58px',
        bgcolor: theme.palette.background.default,
        color: theme.palette.text.primary,
      }}
    >
      {!menusLoading && (
        <>
          <DashboardSidebar
            logoImage={companyLogo}
            moduleItems={moduleItems}
            selectedModuleId={selectedModuleId}
            selectedModule={selectedModule}
            favorites={favorites}
            favoritesSelected={favoritesSelected}
            onFavoritesSelect={() => setFavoritesSelected(true)}
            onFavoritesMore={() => setFavoritesSelected(true)}
            onFavoriteMenuSelect={handleFavoriteMenuSelect}
            onFavoritesRefresh={refreshFavorites}
            onFavoritesError={setFavoritesMessage}
            expandedItemIds={expandedItemIds}
            selectedMenuId={isSearchPage ? '' : selectedMenuId}
            recentMenuItems={recentMenuState}
            onModuleChange={handleModuleChange}
            onMenuSelect={handleMenuSelect}
            onRecentMenuSelect={handleRecentMenuSelect}
            isMenuPanelCollapsed={isMenuPanelCollapsed}
            isMobile={isMobile}
            isMobileMenuOpen={isMobileMenuOpen}
            onToggleMenu={toggleMenuPanel}
            onCloseMobileMenu={closeMobileMenu}
          />

          <Box
            ref={contentRef}
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {hasAccessibleMenu || isSearchPage ? (
              <>
                <AppBar
                  position="sticky"
                  elevation={0}
                  sx={{
                    bgcolor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    borderBottom: `1px solid ${theme.palette.divider}`,
                    minHeight: 'var(--dashboard-header-height)',
                    height: 'auto',
                    boxSizing: 'border-box',
                  }}
                >
                  <Box
                    sx={{
                      px: { xs: 1, md: 3 },
                      minHeight: 'var(--dashboard-header-height)',
                      py: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 1,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <IconButton
                        aria-label={
                          isMobile
                            ? isMobileMenuOpen
                              ? '메뉴 닫기'
                              : '메뉴 열기'
                            : isMenuPanelCollapsed
                              ? '메뉴 패널 펼치기'
                              : '메뉴 패널 접기'
                        }
                        aria-expanded={
                          isMobile ? isMobileMenuOpen : !isMenuPanelCollapsed
                        }
                        onClick={toggleMenuPanel}
                        sx={{ color: theme.palette.text.secondary }}
                      >
                        {isMobile && isMobileMenuOpen ? (
                          <MenuOpenOutlined fontSize="small" />
                        ) : isMobile || isMenuPanelCollapsed ? (
                          <MenuOutlined fontSize="small" />
                        ) : (
                          <MenuOpenOutlined fontSize="small" />
                        )}
                      </IconButton>
                      <Snackbar
                        open={Boolean(favoritesMessage)}
                        autoHideDuration={null}
                        onClose={() => setFavoritesMessage('')}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                      >
                        <Alert
                          severity="error"
                          onClose={() => setFavoritesMessage('')}
                          action={
                            <Button color="inherit" size="small" onClick={() => void retryFavorites()}>
                              다시 시도
                            </Button>
                          }
                        >
                          {favoritesMessage}
                        </Alert>
                      </Snackbar>
                      <Typography
                        variant="h6"
                        component="h1"
                        sx={{ fontWeight: 700 }}
                      >
                        {isSearchPage ? '통합검색' : currentMenu.name}
                      </Typography>
                    </Box>

                    <Box sx={{ ml: { xs: 0, sm: 'auto' }, width: { xs: '100%', sm: 'auto' }, order: { xs: 3, sm: 0 } }}>
                      <UnifiedSearch />
                    </Box>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        ml: { xs: 'auto', sm: 0 },
                        minWidth: 0,
                        flexWrap: 'wrap',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <Tooltip title="테마 설정">
                        <IconButton
                          aria-label="테마 설정"
                          aria-controls={
                            themeMenuAnchor ? 'theme-settings-menu' : undefined
                          }
                          aria-haspopup="menu"
                          aria-expanded={themeMenuAnchor ? 'true' : undefined}
                          onClick={handleOpenThemeMenu}
                          sx={{ color: theme.palette.text.secondary }}
                        >
                          {isDarkTheme ? (
                            <DarkModeOutlined fontSize="small" />
                          ) : (
                            <LightModeOutlined fontSize="small" />
                          )}
                        </IconButton>
                      </Tooltip>
                      <Menu
                        id="theme-settings-menu"
                        anchorEl={themeMenuAnchor}
                        open={Boolean(themeMenuAnchor)}
                        onClose={() => setThemeMenuAnchor(null)}
                      >
                        {themeOptions.map((option) => (
                          <MenuItem
                            key={option.value}
                            selected={themeMode === option.value}
                            onClick={() => handleThemeChange(option.value)}
                          >
                            {option.label}
                          </MenuItem>
                        ))}
                      </Menu>
                      <Tooltip title="화면크기 설정">
                        <IconButton
                          aria-label="화면크기 설정"
                          aria-controls={
                            displayScaleMenuAnchor
                              ? 'display-scale-settings-menu'
                              : undefined
                          }
                          aria-haspopup="menu"
                          aria-expanded={
                            displayScaleMenuAnchor ? 'true' : undefined
                          }
                          onClick={handleOpenDisplayScaleMenu}
                          sx={{ color: theme.palette.text.secondary }}
                        >
                          <TuneOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Menu
                        id="display-scale-settings-menu"
                        anchorEl={displayScaleMenuAnchor}
                        open={Boolean(displayScaleMenuAnchor)}
                        onClose={() => setDisplayScaleMenuAnchor(null)}
                      >
                        {displayScaleOptions.map((option) => (
                          <MenuItem
                            key={`${option.label}-${String(option.value)}`}
                            selected={
                              Number(option.value) === Number(displayScale)
                            }
                            onClick={() =>
                              handleDisplayScaleChange(option.value)
                            }
                          >
                            {option.icon ? (
                              <ListItemIcon sx={{ minWidth: 32 }}>
                                {option.icon}
                              </ListItemIcon>
                            ) : null}
                            {option.label}
                          </MenuItem>
                        ))}
                      </Menu>
                      <NotificationCenter />
                      <PushEnablePrompt />
                      <MessageCenter />
                      <IconButton
                        aria-label="프로필 메뉴 열기"
                        onClick={(event) =>
                          setProfileMenuAnchor(event.currentTarget)
                        }
                        sx={{
                          color: theme.palette.text.secondary,
                          p: 0.5,
                          borderRadius: '50%',
                        }}
                      >
                        <Avatar
                          src={profile.profileImage || undefined}
                          data-testid="profile-avatar"
                          sx={{
                            width: 28,
                            height: 28,
                            fontSize: '0.75rem',
                            bgcolor: profileAvatarColor,
                          }}
                        >
                          {profileInitial}
                        </Avatar>
                      </IconButton>
                      <Menu
                        anchorEl={profileMenuAnchor}
                        open={Boolean(profileMenuAnchor)}
                        onClose={() => setProfileMenuAnchor(null)}
                        anchorOrigin={{
                          vertical: 'bottom',
                          horizontal: 'right',
                        }}
                        transformOrigin={{
                          vertical: 'top',
                          horizontal: 'right',
                        }}
                        slotProps={{
                          paper: {
                            sx: {
                              mt: 1,
                              width: 'min(300px, calc(100vw - 24px))',
                              borderRadius: 1,
                              border: `1px solid ${theme.palette.divider}`,
                              boxShadow:
                                theme.palette.mode === 'dark'
                                  ? '0 16px 36px rgba(0, 0, 0, 0.38)'
                                  : '0 16px 36px rgba(15, 23, 42, 0.16)',
                              overflow: 'hidden',
                            },
                          },
                        }}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            px: 2,
                            py: 1.75,
                          }}
                        >
                          <Avatar
                            src={profile.profileImage || undefined}
                            data-testid="profile-avatar"
                            sx={{
                              width: 42,
                              height: 42,
                              bgcolor: profileAvatarColor,
                              fontWeight: 800,
                            }}
                          >
                            {profileInitial}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              sx={{
                                fontWeight: 800,
                                lineHeight: 1.25,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {profileName}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{
                                color: theme.palette.text.secondary,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {profileDepartment} · {profileLevel}
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{
                                color: theme.palette.text.secondary,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                display: 'block',
                              }}
                            >
                              {profileEmail}
                            </Typography>
                          </Box>
                        </Box>
                        <Divider />
                        <MenuItem
                          onClick={() => {
                            handleProfileAction('profile');
                            setProfileMenuAnchor(null);
                          }}
                        >
                          <ListItemIcon>
                            <ManageAccountsOutlined fontSize="small" />
                          </ListItemIcon>
                          내 정보 관리
                        </MenuItem>
                        <MenuItem
                          onClick={() => {
                            handleProfileAction('security');
                            setProfileMenuAnchor(null);
                          }}
                        >
                          <ListItemIcon>
                            <SecurityOutlined fontSize="small" />
                          </ListItemIcon>
                          보안 설정
                        </MenuItem>
                        <MenuItem
                          onClick={() => {
                            handleProfileAction('logout');
                            setProfileMenuAnchor(null);
                          }}
                        >
                          <ListItemIcon>
                            <LogoutOutlined fontSize="small" />
                          </ListItemIcon>
                          로그아웃
                        </MenuItem>
                      </Menu>
                    </Box>
                  </Box>
                </AppBar>

              <GridDecimalModuleProvider moduleCode={selectedModule.id}>
                {isSearchPage ? (
                  <UnifiedSearchPage />
                ) : effectivePath === '/groupware/notifications' ? (
                  <NotificationInboxPage />
                ) : effectivePath === '/groupware/messages' ? (
                  <MessageInboxPage />
                ) : (
                  <DashboardContent
                    sharedDocumentId={shortLinkDetail?.contentType === 'DOCUMENT' ? sharedId
                      : parseDocumentShareLink(`${window.location.origin}${location.pathname}${location.search}`)}
                    onSharedDocumentClose={() => {
                      const params = new URLSearchParams(location.search);
                      params.delete('documentId');
                      params.delete('share');
                      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true, state: null });
                    }}
                    selectedModule={selectedModule}
                    currentMenuName={currentMenu.name}
                    currentPageKey={currentPageKey}
                    breadcrumbItems={breadcrumbItems}
                    content={content}
                    selectedMenuPermissions={currentMenu.permissions}
                    deliveryPlanMode={deliveryPlanMode}
                    dashboardScope={dashboardScope}
                    onDashboardScopeChange={updateDashboardScope}
                    isTenantAdmin={[
                      'TENANT_ADMIN',
                      'PLATFORM_ADMIN',
                      'ADMIN',
                    ].includes((profile.roleName ?? '').trim().toUpperCase())}
                    isPlatformAdmin={(profile.roleName ?? '').trim().toUpperCase() === 'PLATFORM_ADMIN'}
                    requestedApprovalId={requestedApprovalId}
                    requestedPostId={requestedPostId}
                    onRequestedPostClose={() => {
                      const params = new URLSearchParams(location.search);
                      params.delete('dashboardPostId');
                      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true, state: null });
                    }}
                    onRequestedApprovalClose={() => {
                      const params = new URLSearchParams(location.search);
                      params.delete('approvalId');
                      navigate({
                        pathname: location.pathname,
                        search: params.toString(),
                        hash: location.hash,
                      }, { replace: true, state: null });
                    }}
                  />
                )}
              </GridDecimalModuleProvider>
              </>
            ) : (
              <Box
                sx={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  px: 3,
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  접근 가능한 메뉴가 없습니다.
                </Typography>
              </Box>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}

export default DashboardPage;

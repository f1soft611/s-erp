import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DashboardModuleSection } from '../src/pages/dashboard/components/DashboardModuleSection';
import { DashboardSidebar } from '../src/pages/dashboard/components/DashboardSidebar';

function CurrentPath() {
  return <output aria-label="Current path">{useLocation().pathname}</output>;
}

describe('Dashboard brand navigation', () => {
  const sales = {
    id: 'sales', name: '영업관리', icon: null,
    tree: [{ id: 'create', name: '수주등록' }],
    menus: [{ id: 'create', name: '수주등록', pageKey: 'create' }],
  };
  const stock = {
    id: 'stock', name: '재고관리', icon: null,
    tree: [{ id: 'status', name: '재고현황' }],
    menus: [{ id: 'status', name: '재고현황', pageKey: 'status' }],
  };
  const mobileProps = () => ({
    moduleItems: [sales, stock], selectedModuleId: 'sales', selectedModule: sales,
    expandedItemIds: [], selectedMenuId: 'create', onModuleChange: vi.fn(),
    onMenuSelect: vi.fn(), isMenuPanelCollapsed: true, isMobile: true,
    onToggleMenu: vi.fn(), onCloseMobileMenu: vi.fn(),
  });

  it('shows the modules only inside the mobile menu', () => {
    const props = mobileProps();
    const { rerender } = render(<MemoryRouter><DashboardSidebar {...props} isMobileMenuOpen={false} /></MemoryRouter>);
    expect(screen.queryByRole('navigation', { name: '모듈 선택' })).not.toBeInTheDocument();
    rerender(<MemoryRouter><DashboardSidebar {...props} isMobileMenuOpen /></MemoryRouter>);
    expect(screen.getByRole('navigation', { name: '모듈 선택' })).toBeVisible();
    expect(screen.getByRole('tree')).toBeVisible();
  });

  it('switches only the menu list on mobile and navigates when a menu is chosen', () => {
    const props = mobileProps();
    const { rerender } = render(<MemoryRouter><DashboardSidebar {...props} isMobileMenuOpen /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: '재고관리' }));
    expect(props.onModuleChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('treeitem', { name: '수주등록' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('재고현황'));
    expect(props.onMenuSelect).toHaveBeenCalledWith('status', 'stock');
    expect(props.onCloseMobileMenu).toHaveBeenCalled();

    rerender(<MemoryRouter><DashboardSidebar {...props} isMobileMenuOpen={false} /></MemoryRouter>);
    rerender(<MemoryRouter><DashboardSidebar {...props} isMobileMenuOpen /></MemoryRouter>);
    expect(screen.getByRole('treeitem', { name: '수주등록' })).toBeVisible();
  });

  it.each([
    '/settings/roles',
    '/groupware/documents',
    '/groupware/overview',
  ])('opens the overview from %s', (initialPath) => {
    render(
      <MemoryRouter initialEntries={[initialPath]}>
        <DashboardModuleSection
          moduleItems={[]}
          selectedModuleId=""
          onModuleChange={() => undefined}
        />
        <CurrentPath />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'F1-ERP' }));

    expect(screen.getByLabelText('Current path')).toHaveTextContent(
      '/groupware/overview',
    );
  });

  it('shows the registered company logo instead of the product name', () => {
    render(<MemoryRouter><DashboardModuleSection moduleItems={[]} selectedModuleId=""
      logoImage="data:image/png;base64,AAAA" onModuleChange={() => undefined} /></MemoryRouter>);
    expect(screen.getByRole('img', { name: '회사 로고' })).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(screen.getByRole('link', { name: '회사 로고' })).toHaveAttribute('href', '/groupware/overview');
    expect(screen.queryByText('F1-ERP')).not.toBeInTheDocument();
  });
});

describe('Dashboard favorites panel', () => {
  it('keeps the recent menu list under the favorites', () => {
    const onRecentMenuSelect = vi.fn();
    render(<MemoryRouter><DashboardSidebar
      moduleItems={[]} selectedModuleId="" selectedModule={{ id: 'sales', name: '영업관리', icon: null, tree: [], menus: [] }}
      favorites={{ folders: [], favorites: [] }} favoritesSelected onFavoritesRefresh={async () => {}} onFavoritesError={vi.fn()}
      expandedItemIds={[]} selectedMenuId="" onModuleChange={vi.fn()} onMenuSelect={vi.fn()} onRecentMenuSelect={onRecentMenuSelect}
      recentMenuItems={[{ menuId: 'a', moduleId: 'sales', label: '수주등록', path: '/sales/orders', visitedAt: Date.now() }]}
      isMenuPanelCollapsed={false} isMobile={false} isMobileMenuOpen={false} onToggleMenu={vi.fn()} onCloseMobileMenu={vi.fn()}
    /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: '즐겨찾기' })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('list', { name: '최근 사용 목록' })).getByRole('button', { name: /수주등록/ }));
    expect(onRecentMenuSelect).toHaveBeenCalledWith('/sales/orders');
  });
});

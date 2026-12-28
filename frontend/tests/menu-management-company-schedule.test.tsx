import { createRef } from 'react';
import { act, render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuManagementPanel, type MenuManagementPanelHandle } from '../src/pages/settings/system/menus/components/MenuManagementPanel';
import { menuRows } from '../src/pages/settings/system/menus/data/menuManagement.data';
import { saveRoleMenuPermissions } from '../src/pages/settings/system/menus/services/menuManagement.service';
import { createAppTheme } from '../src/theme/theme';

vi.mock('../src/pages/settings/system/menus/services/menuManagement.service', async (original) => ({
  ...await original<object>(), saveRoleMenuPermissions: vi.fn().mockResolvedValue(undefined),
}));

const leaf = (id: string, code: string, name: string, permissionCodes: string[]) => ({
  ...menuRows[0], id, code, name, parentMenuId: null, hasChildren: false, permissionCodes,
});
const rows = [leaf('1', 'GW_OVERVIEW', '나의 담당업무', []), leaf('2', 'GW_NOTICE', '공지사항', ['READ'])];

function mount() {
  const ref = createRef<MenuManagementPanelHandle>();
  render(<ThemeProvider theme={createAppTheme('light')}>
    <MenuManagementPanel ref={ref} menus={rows} selectedModule={{ moduleId: 1, moduleName: '그룹웨어' }}
      selectedRoleId="5" permissions={[]} readOnly />
  </ThemeProvider>);
  return ref;
}
const cells = (name: string) => within(screen.getByText(name).closest('[data-f1-grid-row-id]') as HTMLElement);

describe('menu management company schedule permission', () => {
  beforeEach(() => vi.clearAllMocks());

  it('grants the permission only on the overview menu and saves it with the role', async () => {
    const ref = mount();
    expect(screen.getByText('부가기능')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /전사일정 등록/ })).toBeInTheDocument();
    const overview = cells('나의 담당업무').getAllByRole('checkbox');
    const notice = cells('공지사항').getAllByRole('checkbox');
    expect(overview[overview.length - 1]).toBeEnabled();
    fireEvent.click(notice[notice.length - 1]);
    fireEvent.click(overview[overview.length - 1]);
    await act(async () => { await ref.current?.saveCurrentChanges(); });
    await waitFor(() => expect(saveRoleMenuPermissions).toHaveBeenCalledWith('5',
      [{ menuId: '1', permissionCodes: ['SCHEDULE_COMPANY'] }]));
  });

  it('is not granted by the row tree checkbox', () => {
    mount();
    const before = cells('나의 담당업무').getAllByRole('checkbox');
    fireEvent.click(before[0]);
    const after = cells('나의 담당업무').getAllByRole('checkbox');
    expect(after[after.length - 1]).not.toBeChecked();
  });
});

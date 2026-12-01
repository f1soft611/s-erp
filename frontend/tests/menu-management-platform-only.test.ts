import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchMenuRows,
  saveMenuChanges,
} from '../src/pages/settings/system/menus/services/menuManagement.service';
import type { MenuManagementRow } from '../src/pages/settings/system/menus/types/menuManagement.types';

const apiMocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => apiMocks);

function row(overrides: Partial<MenuManagementRow>): MenuManagementRow {
  return {
    id: '11',
    moduleId: 2,
    moduleName: '환경설정',
    parentMenuId: null,
    hasChildren: false,
    code: 'ST_X',
    name: '화면',
    path: '/settings/system/x',
    iconName: null,
    parent: '환경설정',
    order: 1,
    enabled: true,
    status: 'confirmed',
    description: '',
    permissionGroup: '',
    permissionCodes: [],
    platformOnly: false,
    ...overrides,
  };
}

describe('menu management platformOnly', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps platformOnlyAt Y/N from the API into the row', async () => {
    apiMocks.apiGet.mockResolvedValue({
      resultList: [
        { menuId: 1, moduleId: 2, menuCode: 'A', menuNm: 'A', sortOrder: 1, useAt: 'Y', platformOnlyAt: 'Y' },
        { menuId: 2, moduleId: 2, menuCode: 'B', menuNm: 'B', sortOrder: 2, useAt: 'Y', platformOnlyAt: 'N' },
        { menuId: 3, moduleId: 2, menuCode: 'C', menuNm: 'C', sortOrder: 3, useAt: 'Y' },
      ],
    });

    const rows = await fetchMenuRows(2);

    expect(rows.map((item) => item.platformOnly)).toEqual([true, false, false]);
  });

  it('sends platformOnlyAt on insert and update', async () => {
    apiMocks.apiPost.mockResolvedValue({ item: { menuId: 99 } });
    apiMocks.apiPut.mockResolvedValue({});

    await saveMenuChanges({
      insertedRows: [row({ id: 'new-menu-1', platformOnly: true })],
      updatedRows: [row({ id: '11', platformOnly: false })],
      deletedRows: [],
    });

    expect(apiMocks.apiPost).toHaveBeenCalledWith(
      '/api/v1/system/menus',
      expect.objectContaining({ platformOnlyAt: 'Y' }),
    );
    expect(apiMocks.apiPut).toHaveBeenCalledWith(
      '/api/v1/system/menus/11',
      expect.objectContaining({ platformOnlyAt: 'N' }),
    );
  });
});

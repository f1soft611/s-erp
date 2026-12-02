import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { WarehouseManagementPage } from '../src/pages/co/master/warehouse/WarehouseManagementPage';
import { createWarehouseRow } from '../src/pages/co/master/warehouse/data/warehouseGridData';
import type { WarehouseRow } from '../src/pages/co/master/warehouse/types/warehouseManagement.types';

const mocks = vi.hoisted(() => ({
  fetchWarehouses: vi.fn(),
  fetchCommonCodeGroups: vi.fn(),
  fetchCommonCodeItems: vi.fn(),
  getDocumentChangeHistory: vi.fn(),
}));

vi.mock('../src/pages/co/master/warehouse/services/warehouseManagement.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/co/master/warehouse/services/warehouseManagement.service')>()),
  fetchWarehouses: mocks.fetchWarehouses,
}));
vi.mock('../src/pages/co/master/common-code/services/commonCodeManagement.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/co/master/common-code/services/commonCodeManagement.service')>()),
  fetchCommonCodeGroups: mocks.fetchCommonCodeGroups,
  fetchCommonCodeItems: mocks.fetchCommonCodeItems,
}));
vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: mocks.getDocumentChangeHistory,
}));

function row(overrides: Partial<WarehouseRow> = {}): WarehouseRow {
  return {
    ...createWarehouseRow(), warehouseId: 10, warehouseCode: '008', warehouseName: '원자재창고', warehouseType: '0', ...overrides,
  };
}

const PAGE_PROPS = {
  selectedModule: { id: 'co', name: '기준정보', icon: null, tree: [], menus: [] },
  currentMenuName: '창고관리',
  content: { title: '창고관리', description: '창고를 관리합니다.', cards: [], items: [] },
  selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: true },
  isTenantAdmin: true,
};

describe('창고 변경 이력 컬럼명', () => {
  it('shows the warehouse screen column names', () => {
    expect(describeChangePath('WAREHOUSE', 'warehouseCode')).toEqual({ label: '창고코드', hidden: false });
    expect(describeChangePath('WAREHOUSE', 'warehouseName').label).toBe('창고명');
    expect(describeChangePath('WAREHOUSE', 'warehouseType').label).toBe('창고구분');
    expect(describeChangePath('WAREHOUSE', 'useAt').label).toBe('사용');
    expect(describeChangePath('WAREHOUSE', 'stockQtyDispAt').label).toBe('현재고표시');
    expect(describeChangePath('WAREHOUSE', 'managerUserName').label).toBe('담당자');
    expect(describeChangePath('WAREHOUSE', 'departmentName').label).toBe('담당부서');
    expect(describeChangePath('WAREHOUSE', 'updatedAt').label).toBe('수정일시');
  });

  it('hides the id items so only the name items are shown', () => {
    ['warehouseId', 'tenantId', 'managerUserId', 'departmentId', 'customerId', 'updatedBy'].forEach((field) => {
      expect(describeChangePath('WAREHOUSE', field).hidden).toBe(true);
    });
  });
});

describe('창고관리 변경 이력 버튼', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchWarehouses.mockResolvedValue([row(), row({ warehouseId: 11, warehouseCode: '009', warehouseName: '완제품창고' })]);
    mocks.fetchCommonCodeGroups.mockResolvedValue([]);
    mocks.fetchCommonCodeItems.mockResolvedValue([]);
    mocks.getDocumentChangeHistory.mockResolvedValue({ items: [], total: 0 });
  });

  async function renderPage() {
    render(<WarehouseManagementPage {...PAGE_PROPS} />);
    await screen.findByRole('gridcell', { name: '원자재창고' });
  }

  it('is disabled until one saved warehouse is selected, then opens that warehouse history', async () => {
    await renderPage();
    const button = screen.getByRole('button', { name: '변경 이력' });
    expect(button).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '원자재창고' }));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog', { name: /변경 이력/ });
    expect(within(dialog).getByText(/창고: 008 원자재창고/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.getDocumentChangeHistory).toHaveBeenCalledWith(
      'WAREHOUSE', 10, expect.any(Number), expect.any(Number),
    ));
  });

  it('stays disabled for a newly added unsaved row', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: '창고 추가' }));
    const form = await screen.findByRole('dialog', { name: '창고 등록' });
    fireEvent.click(within(form).getByRole('button', { name: '취소' }));
    expect(screen.getByRole('button', { name: '변경 이력' })).toBeDisabled();
  });
});

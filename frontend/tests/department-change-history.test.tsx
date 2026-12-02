import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { DepartmentManagePage } from '../src/pages/hr/department/DepartmentManagePage';
import type { DepartmentRow } from '../src/pages/hr/department/types/department.types';

const mocks = vi.hoisted(() => ({
  fetchDepartments: vi.fn(),
  fetchDepartmentUsers: vi.fn(),
  fetchUnassignedUsers: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  changeDepartmentUse: vi.fn(),
  getDocumentChangeHistory: vi.fn(),
}));

vi.mock('../src/pages/hr/department/services/department.service', () => ({
  fetchDepartments: mocks.fetchDepartments,
  fetchDepartmentUsers: mocks.fetchDepartmentUsers,
  fetchUnassignedUsers: mocks.fetchUnassignedUsers,
  createDepartment: mocks.createDepartment,
  updateDepartment: mocks.updateDepartment,
  changeDepartmentUse: mocks.changeDepartmentUse,
}));
vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: mocks.getDocumentChangeHistory,
}));

function dept(id: number, parent: number | null, name: string): DepartmentRow {
  return {
    departmentId: id, parentDepartmentId: parent, departmentNm: name, managerUserId: null, managerUserNm: '',
    departmentDc: '', sortOrder: 0, useAt: 'Y', childCount: 0, userCount: 0,
  };
}

const PAGE_PROPS = {
  selectedModule: { id: 'hr', name: '인사관리', icon: null, tree: [], menus: [] },
  currentMenuName: '부서관리',
  content: { title: '부서관리', description: '부서를 관리합니다.', cards: [], items: [] },
  selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: false },
  isTenantAdmin: true,
};

describe('부서 변경 이력 컬럼명', () => {
  it('shows the department screen names', () => {
    expect(describeChangePath('DEPARTMENT', 'departmentNm')).toEqual({ label: '부서명', hidden: false });
    expect(describeChangePath('DEPARTMENT', 'managerUserNm').label).toBe('부서장');
    expect(describeChangePath('DEPARTMENT', 'departmentDc').label).toBe('설명');
    expect(describeChangePath('DEPARTMENT', 'sortOrder').label).toBe('정렬순서');
    expect(describeChangePath('DEPARTMENT', 'useAt').label).toBe('사용');
    expect(describeChangePath('DEPARTMENT', 'updatedAt').label).toBe('수정일시');
  });

  it('hides the id items so only the name items are shown', () => {
    ['departmentId', 'tenantId', 'parentDepartmentId', 'managerUserId', 'createdBy', 'updatedBy'].forEach((field) => {
      expect(describeChangePath('DEPARTMENT', field).hidden).toBe(true);
    });
  });
});

describe('부서관리 변경 이력 액션', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchDepartments.mockResolvedValue({ companyName: '에프원소프트', departments: [dept(1, null, '본사'), dept(2, 1, '영업팀')] });
    mocks.fetchUnassignedUsers.mockResolvedValue([]);
    mocks.fetchDepartmentUsers.mockResolvedValue([]);
    mocks.getDocumentChangeHistory.mockResolvedValue({ items: [], total: 0 });
  });

  async function renderPage() {
    render(<DepartmentManagePage {...PAGE_PROPS} />);
    await screen.findByRole('gridcell', { name: '본사' });
  }

  it('is disabled until a department is selected, then opens that department history', async () => {
    await renderPage();
    const button = screen.getByRole('button', { name: '변경 이력' });
    expect(button).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '영업팀' }));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog', { name: /변경 이력/ });
    expect(within(dialog).getByText(/부서: 영업팀/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.getDocumentChangeHistory).toHaveBeenCalledWith(
      'DEPARTMENT', 2, expect.any(Number), expect.any(Number),
    ));
  });

  it('stays disabled when the company root row is selected', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('gridcell', { name: '에프원소프트' }));
    await waitFor(() => expect(mocks.fetchUnassignedUsers).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: '변경 이력' })).toBeDisabled();
  });

  it('is hidden without read permission', async () => {
    render(<DepartmentManagePage {...PAGE_PROPS}
      selectedMenuPermissions={{ read: false, create: true, update: true, delete: false, excel: false }} />);
    await screen.findByRole('gridcell', { name: '본사' });
    expect(screen.queryByRole('button', { name: '변경 이력' })).not.toBeInTheDocument();
  });
});

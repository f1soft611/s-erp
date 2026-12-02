import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { EmployeeManagePage } from '../src/pages/hr/employee/EmployeeManagePage';
import { createEmployeeRow } from '../src/pages/hr/employee/data/employeeGridData';
import type { EmployeeCodeOptions, EmployeeRow } from '../src/pages/hr/employee/types/employee.types';

const mocks = vi.hoisted(() => ({
  fetchEmployees: vi.fn(),
  fetchEmployeeCodeOptions: vi.fn(),
  fetchPickerDepartments: vi.fn(),
  getDocumentChangeHistory: vi.fn(),
}));

vi.mock('../src/pages/hr/employee/services/employee.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/pages/hr/employee/services/employee.service')>()),
  fetchEmployees: mocks.fetchEmployees,
  fetchEmployeeCodeOptions: mocks.fetchEmployeeCodeOptions,
}));
vi.mock('../src/shared/services/postcode', () => ({
  loadPostcodeScript: () => Promise.resolve(),
  openPostcodeSearch: vi.fn(),
}));
vi.mock('../src/shared/components/department-picker/departmentPicker.service', () => ({
  fetchPickerDepartments: mocks.fetchPickerDepartments,
}));
vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: mocks.getDocumentChangeHistory,
}));

const CODES: EmployeeCodeOptions = {
  position: [{ value: 'MANAGER', label: '과장' }],
  gender: [{ value: 'MALE', label: '남' }],
  employmentType: [{ value: 'REGULAR', label: '정규' }],
  nativeType: [{ value: 'DOMESTIC', label: '내국인' }],
  birthCalendar: [{ value: 'SOLAR', label: '양력' }],
  country: [{ value: 'USA', label: '미국' }],
  level: [{ value: '7', label: '대리' }],
};

function row(overrides: Partial<EmployeeRow> = {}): EmployeeRow {
  return {
    ...createEmployeeRow(), userId: '5', employeeNo: '261101', userNm: '홍길동', departmentId: 5, departmentNm: '생산1팀',
    positionCode: 'MANAGER', positionNm: '과장', joinDt: '2026-11-05', realUserAt: 'N', loginId: null, ...overrides,
  };
}

const PAGE_PROPS = {
  selectedModule: { id: 'hr', name: '인사관리', icon: null, tree: [], menus: [] },
  currentMenuName: '사원관리',
  content: { title: '사원관리', description: '사원을 등록·수정합니다.', cards: [], items: [] },
  selectedMenuPermissions: { read: true, create: true, update: true, delete: false, excel: true },
  isTenantAdmin: true,
};

describe('사원 변경 이력 컬럼명', () => {
  it('shows the employee screen column names and hides ids and codes', () => {
    expect(describeChangePath('EMPLOYEE', 'employeeNo')).toEqual({ label: '사번', hidden: false });
    expect(describeChangePath('EMPLOYEE', 'userNm').label).toBe('이름');
    expect(describeChangePath('EMPLOYEE', 'departmentNm').label).toBe('부서');
    expect(describeChangePath('EMPLOYEE', 'positionNm').label).toBe('직위');
    expect(describeChangePath('EMPLOYEE', 'mobileNo').label).toBe('핸드폰');
    expect(describeChangePath('EMPLOYEE', 'emailAddr').label).toBe('개인이메일');
    expect(describeChangePath('EMPLOYEE', 'retireDt').label).toBe('퇴사일');
    expect(describeChangePath('EMPLOYEE', 'updatedAt').label).toBe('수정일시');
  });

  it('hides the id and code items so only the name items are shown', () => {
    ['userId', 'departmentId', 'positionCode', 'levelId', 'genderCode', 'employmentTypeCode', 'loginId'].forEach((field) => {
      expect(describeChangePath('EMPLOYEE', field).hidden).toBe(true);
    });
  });
});

describe('사원관리 변경 이력 버튼', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchEmployees.mockResolvedValue([row(), row({ userId: '6', employeeNo: '261102', userNm: '김휴직' })]);
    mocks.fetchEmployeeCodeOptions.mockResolvedValue(CODES);
    mocks.fetchPickerDepartments.mockResolvedValue({ companyName: '에프원소프트', departments: [] });
    mocks.getDocumentChangeHistory.mockResolvedValue({ items: [], total: 0 });
  });

  async function renderPage() {
    render(<EmployeeManagePage {...PAGE_PROPS} />);
    await screen.findByRole('gridcell', { name: '261101' });
  }

  it('is disabled until one saved employee is selected, then opens that employee history', async () => {
    await renderPage();
    const button = screen.getByRole('button', { name: '변경 이력' });
    expect(button).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '261101' }));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog', { name: /변경 이력/ });
    expect(within(dialog).getByText(/사원: 261101 홍길동/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.getDocumentChangeHistory).toHaveBeenCalledWith(
      'EMPLOYEE', 5, expect.any(Number), expect.any(Number),
    ));
  });

  it('stays disabled for a newly added unsaved row', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: '사원 추가' }));
    const form = await screen.findByRole('dialog', { name: '사원 등록' });
    fireEvent.click(within(form).getByRole('button', { name: '취소' }));
    expect(screen.getByRole('button', { name: '변경 이력' })).toBeDisabled();
  });
});

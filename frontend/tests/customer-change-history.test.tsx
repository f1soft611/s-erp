import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';
import { NotificationProvider } from '../src/shared/context/NotificationContext';

// 대시보드 업무 화면은 지연 로딩된다. 동기 렌더링 단언을 유지하도록 화면 모듈을 미리 불러온다.
beforeAll(() => preloadDashboardPages(), 60_000);

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  getDocumentChangeHistory: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: mocks.apiGet,
  apiPost: mocks.apiPost,
  apiPut: mocks.apiPut,
}));
vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: mocks.getDocumentChangeHistory,
}));
vi.mock('../src/shared/services/postcode', () => ({
  loadPostcodeScript: () => Promise.resolve(),
  openPostcodeSearch: vi.fn(),
}));

const CUSTOMER = {
  customerId: 12,
  tenantId: 9,
  customerCode: '000012',
  customerName: 'Acme',
  custNameAbbr: 'AC',
  presidentName: 'Lee',
  businessNo: '123-45-67890',
  juridNo: '110111-1234567',
  businessStatus1: '도소매',
  businessItem1: '식품',
  postCode: '01234',
  address: '서울',
  telephoneNo: '02-1234-5678',
  facsimileNo: '02-1234-5679',
  custMemo: '메모',
  useAt: 'Y',
};
const OTHER = { ...CUSTOMER, customerId: 13, customerCode: '000013', customerName: 'Beta', businessNo: '223-45-67890' };

function renderPage() {
  return render(
    <ThemeProvider theme={createTheme()}>
      <NotificationProvider>
        <DashboardContent
          selectedModule={{ id: 'co', name: '기준정보', icon: null, tree: [], menus: [] }}
          currentMenuName="거래처 관리"
          currentPageKey="customers"
          breadcrumbItems={['기준정보', '거래처 관리']}
          content={{ title: '거래처 관리', description: '거래처 기준정보를 관리합니다.', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, create: true, update: true, delete: false, excel: false }}
          isTenantAdmin
        />
      </NotificationProvider>
    </ThemeProvider>,
  );
}

describe('거래처 변경 이력 컬럼명', () => {
  it('shows the customer screen column names', () => {
    expect(describeChangePath('CUSTOMER', 'customerCode')).toEqual({ label: '거래처코드', hidden: false });
    expect(describeChangePath('CUSTOMER', 'customerName').label).toBe('거래처명');
    expect(describeChangePath('CUSTOMER', 'businessKind1Name').label).toBe('분류1');
    expect(describeChangePath('CUSTOMER', 'businessKind2Name').label).toBe('분류2');
    expect(describeChangePath('CUSTOMER', 'salesManagerUserName').label).toBe('영업담당자');
    expect(describeChangePath('CUSTOMER', 'telephoneNo').label).toBe('전화번호1');
    expect(describeChangePath('CUSTOMER', 'emailAddress').label).toBe('이메일');
    expect(describeChangePath('CUSTOMER', 'updatedAt').label).toBe('수정일시');
  });

  it('hides ids and audit users so only the name items are shown', () => {
    ['customerId', 'tenantId', 'businessKind1', 'businessKind2', 'salesManagerUserId', 'createdBy', 'updatedBy']
      .forEach((field) => expect(describeChangePath('CUSTOMER', field).hidden).toBe(true));
  });
});

describe('거래처관리 변경 이력 버튼', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiGet.mockImplementation(async (url: string) => ({
      resultList: url.includes('/classifications/') ? [] : [CUSTOMER, OTHER],
    }));
    mocks.getDocumentChangeHistory.mockResolvedValue({ items: [], total: 0 });
  });

  async function openPage() {
    renderPage();
    await screen.findByRole('gridcell', { name: '000012' });
  }

  it('is disabled until one saved customer is selected, then opens that customer history', async () => {
    await openPage();
    const button = screen.getByRole('button', { name: '변경 이력' });
    expect(button).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '000012' }));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog', { name: /변경 이력/ });
    expect(within(dialog).getByText(/거래처: 000012 Acme/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.getDocumentChangeHistory).toHaveBeenCalledWith(
      'CUSTOMER', 12, expect.any(Number), expect.any(Number),
    ));
  }, 15_000);

  it('follows the selection to another customer', async () => {
    await openPage();
    fireEvent.click(screen.getByRole('gridcell', { name: '000013' }));
    const button = screen.getByRole('button', { name: '변경 이력' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => expect(mocks.getDocumentChangeHistory).toHaveBeenCalledWith(
      'CUSTOMER', 13, expect.any(Number), expect.any(Number),
    ));
  }, 15_000);

  it('stays disabled for a newly added unsaved row', async () => {
    await openPage();
    fireEvent.click(screen.getByRole('button', { name: '거래처 추가' }));
    const form = await screen.findByRole('dialog', { name: '거래처 등록' });
    fireEvent.click(within(form).getByRole('button', { name: '취소' }));
    expect(screen.getByRole('button', { name: '변경 이력' })).toBeDisabled();
  }, 15_000);
});

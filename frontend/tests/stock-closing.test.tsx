import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StockClosingPage } from '../src/pages/stock/closing/StockClosingPage';
import { computeClosingDate } from '../src/pages/stock/closing/services/stockClosing.service';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { apiDelete, apiGet, apiPost } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn(), apiPost: vi.fn(), apiDelete: vi.fn() };
});
vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/systemDateService')>()),
  getSystemDate: vi.fn(async () => '2026-12-07'),
}));

const apiGetMock = vi.mocked(apiGet);
const apiPostMock = vi.mocked(apiPost);
const apiDeleteMock = vi.mocked(apiDelete);

function mockServer(closingType: string, current: unknown = null, history: unknown[] = []) {
  apiGetMock.mockImplementation(async () => ({ closingType, current, resultList: history }));
}

function renderPage(permissions = { read: true, create: true, delete: true }) {
  return render(
    <MemoryRouter>
      <NotificationProvider>
        <StockClosingPage
          selectedModule={{ id: 'stock', name: '재고관리', icon: null, tree: [], menus: [] }}
          currentMenuName="재고입출마감"
          breadcrumbItems={['구매자재', '재고관리', '재고입출마감']}
          content={{ title: '재고입출마감', description: '', cards: [], items: [] }}
          selectedMenuPermissions={permissions}
        />
      </NotificationProvider>
    </MemoryRouter>,
  );
}

describe('재고마감 기준일 계산(미리보기)', () => {
  it('일·월·년 입력에서 제한 기준일을 계산한다', () => {
    expect(computeClosingDate('day', '2026-12-05')).toBe('2026-12-05');
    expect(computeClosingDate('month', '2026-11')).toBe('2026-11-30');
    expect(computeClosingDate('month', '2028-02')).toBe('2028-02-29');
    expect(computeClosingDate('year', '2026')).toBe('2026-12-31');
  });

  it('형식이 맞지 않거나 없는 날짜는 null', () => {
    expect(computeClosingDate('day', '2026-02-30')).toBeNull();
    expect(computeClosingDate('day', '2026-12')).toBeNull();
    expect(computeClosingDate('month', '2026-13')).toBeNull();
    expect(computeClosingDate('year', '26')).toBeNull();
    expect(computeClosingDate('month', '')).toBeNull();
  });
});

describe('재고입출마감 화면', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiPostMock.mockResolvedValue({});
    apiDeleteMock.mockResolvedValue({});
  });

  it('월마감 정책이면 월 입력만 보이고 기준일 미리보기가 말일로 표시된다', async () => {
    mockServer('month');
    renderPage();
    expect(await screen.findByLabelText('마감 기준(정책)')).toHaveValue('월마감');
    expect(screen.getByLabelText('현재 마감일')).toHaveValue('마감 없음');
    expect(screen.queryByLabelText('마감년도')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    expect(screen.getByTestId('stock-closing-preview')).toHaveTextContent('제한 기준일: 2026-11-30');
  });

  it('displays the policy and current closing date as read-only fields', async () => {
    mockServer('month', { closingId: 3, actionType: 'CLOSE', closingDt: '2026-11-30' });
    renderPage();

    const policy = await screen.findByLabelText('마감 기준(정책)');
    const currentDate = screen.getByLabelText('현재 마감일');
    expect(policy).toHaveValue('월마감');
    expect(policy).toHaveAttribute('readonly');
    expect(currentDate).toHaveValue('2026-11-30 (포함 이전 제한)');
    expect(currentDate).toHaveAttribute('readonly');
  });

  it('matches the sales order field grid vertical spacing', async () => {
    mockServer('month');
    renderPage();

    const policy = await screen.findByLabelText('마감 기준(정책)');
    const currentDate = screen.getByLabelText('현재 마감일');
    const policyControl = policy.closest('.MuiFormControl-root');
    const fieldsGrid = policyControl?.parentElement;
    expect(fieldsGrid).toContainElement(currentDate.closest('.MuiFormControl-root'));
    expect(fieldsGrid).toContainElement(screen.getByLabelText('마감월').closest('.MuiFormControl-root'));
    expect(fieldsGrid).toContainElement(screen.getByLabelText('비고').closest('.MuiFormControl-root'));
    expect(screen.getByRole('heading', { name: '마감정보' })).toHaveStyle({ marginBottom: '16px' });
    expect(fieldsGrid).toHaveStyle({ rowGap: '8px' });
    expect(fieldsGrid).toHaveStyle({ columnGap: '16px' });
  });

  it('renders the remark as a full-width multiline field below the closing inputs', async () => {
    mockServer('month');
    renderPage();

    const monthControl = (await screen.findByLabelText('마감월')).closest('.MuiFormControl-root');
    const remark = screen.getByLabelText('비고');
    const remarkControl = remark.closest('.MuiFormControl-root');
    expect(remark.tagName).toBe('TEXTAREA');
    expect(monthControl?.compareDocumentPosition(remarkControl!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('년마감 정책이면 년도 선택만 보이고 12/31이 기준일이다', async () => {
    mockServer('year');
    renderPage();
    expect(await screen.findByLabelText('마감 기준(정책)')).toHaveValue('년마감');
    expect(screen.queryByLabelText('마감월')).not.toBeInTheDocument();
    expect(screen.getByLabelText('마감년도')).toBeInTheDocument();
  });

  it('마감하면 확인 후 서버에 입력 값을 보내고 다시 조회한다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByLabelText('마감 기준(정책)');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    fireEvent.change(screen.getByLabelText('비고'), { target: { value: '11월 마감' } });
    const callsBefore = apiGetMock.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: '마감' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('2026-11-30(포함) 이전');
    fireEvent.click(within(dialog).getByRole('button', { name: '마감' }));
    await waitFor(() => expect(apiPostMock).toHaveBeenCalledWith('/api/v1/stock/closings',
      { closingValue: '2026-11', remark: '11월 마감' }));
    await waitFor(() => expect(apiGetMock.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('입력이 없으면 마감 버튼이 비활성이다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByLabelText('마감 기준(정책)');
    expect(screen.getByRole('button', { name: '마감' })).toBeDisabled();
  });

  it('오늘 이후 일자로 마감하면 경고를 보인다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByLabelText('마감 기준(정책)');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-12' } });
    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent(/오늘\(2026-12-07\) 이후 일자까지 마감/);
    const pageRegion = screen.getByRole('region', { name: '재고입출마감 내용' });
    expect(warning.parentElement).toBe(pageRegion);
    expect(pageRegion).toHaveStyle({
      gap: '16px',
      paddingLeft: '16px',
      paddingRight: '16px',
      paddingTop: '16px',
      paddingBottom: '16px',
    });
    expect(warning.compareDocumentPosition(screen.getByRole('heading', { name: '마감정보' }))
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('현재 마감과 이력을 보여 주고 해제하면 DELETE를 호출한다', async () => {
    mockServer('month', { closingId: 3, actionType: 'CLOSE', closingDt: '2026-11-30' }, [
      { closingId: 3, actionType: 'CLOSE', closingType: 'month', closingValue: '2026-11', closingDt: '2026-11-30',
        remark: null, createdBy: 'admin', createdAt: '2026-12-07 10:00:00' },
      { closingId: 2, actionType: 'RELEASE', closingType: null, closingValue: null, closingDt: null,
        remark: null, createdBy: 'admin', createdAt: '2026-12-06 09:00:00' },
    ]);
    renderPage();
    expect(await screen.findByLabelText('현재 마감일')).toHaveValue('2026-11-30 (포함 이전 제한)');
    const table = screen.getByLabelText('재고마감 이력');
    expect(within(table).getByText('마감 지정')).toBeInTheDocument();
    expect(within(table).getByText('마감 해제')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '마감 해제' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '해제' }));
    await waitFor(() => expect(apiDeleteMock).toHaveBeenCalledWith('/api/v1/stock/closings'));
  });

  it('마감 정보와 이력 제목을 구분하고 이력 그리드가 남은 화면 높이를 채운다', async () => {
    mockServer('month', null, [
      { closingId: 8, actionType: 'CLOSE', closingType: 'month', closingValue: '2026-11', closingDt: '2026-11-30',
        remark: '월마감', createdBy: 'admin', createdByName: '관리자', createdAt: '2026-12-07 10:00:00' },
    ]);
    renderPage();
    expect(await screen.findByRole('heading', { name: '마감정보' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '마감이력 내역' })).toBeInTheDocument();
    const grid = screen.getByRole('grid', { name: '재고마감 이력' });
    expect(grid).toHaveStyle({ height: '100%' });
    expect(grid.parentElement).toHaveStyle({ flexGrow: '1' });
  });

  it('서버 거부 메시지를 화면에 표시한다', async () => {
    mockServer('month');
    apiPostMock.mockRejectedValue(new Error('월마감은 월(yyyy-MM)을 입력해야 합니다.'));
    renderPage();
    await screen.findByLabelText('마감 기준(정책)');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    fireEvent.click(screen.getByRole('button', { name: '마감' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '마감' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('월마감은 월(yyyy-MM)을 입력해야 합니다.');
  });

  it('생성·삭제 권한이 없으면 마감·해제 버튼이 없다', async () => {
    mockServer('month');
    renderPage({ read: true, create: false, delete: false });
    await screen.findByLabelText('마감 기준(정책)');
    expect(screen.queryByRole('button', { name: '마감' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '마감 해제' })).not.toBeInTheDocument();
  });
});

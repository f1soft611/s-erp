import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StockClosingPage } from '../src/pages/materials/stock/closing/StockClosingPage';
import { computeClosingDate } from '../src/pages/materials/stock/closing/services/stockClosing.service';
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
          selectedModule={{ id: 'materials', name: '구매자재', icon: null, tree: [], menus: [] }}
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
    expect(await screen.findByTestId('stock-closing-type')).toHaveTextContent('월마감');
    expect(screen.getByTestId('stock-closing-current')).toHaveTextContent('마감 없음');
    expect(screen.queryByLabelText('마감년도')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    expect(screen.getByTestId('stock-closing-preview')).toHaveTextContent('제한 기준일: 2026-11-30');
  });

  it('년마감 정책이면 년도 선택만 보이고 12/31이 기준일이다', async () => {
    mockServer('year');
    renderPage();
    expect(await screen.findByTestId('stock-closing-type')).toHaveTextContent('년마감');
    expect(screen.queryByLabelText('마감월')).not.toBeInTheDocument();
    expect(screen.getByLabelText('마감년도')).toBeInTheDocument();
  });

  it('마감하면 확인 후 서버에 입력 값을 보내고 다시 조회한다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByTestId('stock-closing-type');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    fireEvent.change(screen.getByLabelText('비고'), { target: { value: '11월 마감' } });
    const callsBefore = apiGetMock.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: '마감' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('2026-11-30(포함) 이전');
    fireEvent.click(within(dialog).getByRole('button', { name: '마감' }));
    await waitFor(() => expect(apiPostMock).toHaveBeenCalledWith('/api/v1/materials/stock-closings',
      { closingValue: '2026-11', remark: '11월 마감' }));
    await waitFor(() => expect(apiGetMock.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('입력이 없으면 마감 버튼이 비활성이다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByTestId('stock-closing-type');
    expect(screen.getByRole('button', { name: '마감' })).toBeDisabled();
  });

  it('오늘 이후 일자로 마감하면 경고를 보인다', async () => {
    mockServer('month');
    renderPage();
    await screen.findByTestId('stock-closing-type');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-12' } });
    expect(await screen.findByText(/오늘\(2026-12-07\) 이후 일자까지 마감/)).toBeInTheDocument();
  });

  it('현재 마감과 이력을 보여 주고 해제하면 DELETE를 호출한다', async () => {
    mockServer('month', { closingId: 3, actionType: 'CLOSE', closingDt: '2026-11-30' }, [
      { closingId: 3, actionType: 'CLOSE', closingType: 'month', closingValue: '2026-11', closingDt: '2026-11-30',
        remark: null, createdBy: 'admin', createdAt: '2026-12-07 10:00:00' },
      { closingId: 2, actionType: 'RELEASE', closingType: null, closingValue: null, closingDt: null,
        remark: null, createdBy: 'admin', createdAt: '2026-12-06 09:00:00' },
    ]);
    renderPage();
    expect(await screen.findByTestId('stock-closing-current')).toHaveTextContent('2026-11-30 (포함 이전 제한)');
    const table = screen.getByRole('table', { name: '재고마감 이력' });
    expect(within(table).getByText('마감 지정')).toBeInTheDocument();
    expect(within(table).getByText('마감 해제')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '마감 해제' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '해제' }));
    await waitFor(() => expect(apiDeleteMock).toHaveBeenCalledWith('/api/v1/materials/stock-closings'));
  });

  it('서버 거부 메시지를 화면에 표시한다', async () => {
    mockServer('month');
    apiPostMock.mockRejectedValue(new Error('월마감은 월(yyyy-MM)을 입력해야 합니다.'));
    renderPage();
    await screen.findByTestId('stock-closing-type');
    fireEvent.change(screen.getByLabelText('마감월'), { target: { value: '2026-11' } });
    fireEvent.click(screen.getByRole('button', { name: '마감' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '마감' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('월마감은 월(yyyy-MM)을 입력해야 합니다.');
  });

  it('생성·삭제 권한이 없으면 마감·해제 버튼이 없다', async () => {
    mockServer('month');
    renderPage({ read: true, create: false, delete: false });
    await screen.findByTestId('stock-closing-type');
    expect(screen.queryByRole('button', { name: '마감' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '마감 해제' })).not.toBeInTheDocument();
  });
});

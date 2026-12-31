import { configure, act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../src/theme/theme';
import { OverviewPage } from '../src/pages/groupware/OverviewPage';
import { apiGet, apiPut } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/pages/groupware/documents/status/components/DocumentStatusDetail', () => ({
  DocumentStatusDetail: ({ selectedDocumentId, onActionComplete }: {
    selectedDocumentId: number;
    onActionComplete: (options?: { quiet?: boolean }) => void;
  }) => (
    <div data-testid="document-detail-id">{selectedDocumentId}
      <button onClick={onActionComplete}>문서 액션 완료</button>
      <button onClick={() => onActionComplete({ quiet: true })}>조용한 문서 액션 완료</button>
    </div>
  ),
}));

const overview = {
  asOfDate: '2026-10-28', fetchedAt: '2026-10-28T09:30:00+09:00',
  canReadApprovals: true, canReadNotices: true, canReadSales: true,
  approvalPath: '/groupware/doc/write', approvalStatus: 'ready', noticeStatus: 'ready',
  approval: {
    actionRequiredCount: 3, draftCount: 2, revisionRequestedCount: 1,
    referenceConfirmationRequiredCount: 0, referenceConfirmationItems: [], notices: [],
    finalConfirmationRequiredCount: 0, finalConfirmationItems: [],
  },
  notices: [{ postId: 8, title: '검증용 운영 공지', isPinned: 'Y', createdAt: '2026-10-28T08:00:00' }],
};
const sales = {
  month: '2026-10', from: '2026-10-01', to: '2026-10-31',
  asOfDate: '2026-10-28', fetchedAt: '2026-10-28T09:30:00+09:00',
  orderCount: 4, supplyAmount: 1250000, totalAmount: 1375000, upcomingCount: 0,
  trend: ['05', '06', '07', '08', '09', '10'].map((month) => ({
    month: `2026-${month}`, orderCount: 0, supplyAmount: 0,
  })), upcoming: [],
};
const get = vi.fn<(path: string, signal?: AbortSignal) => Promise<unknown>>();
const put = vi.mocked(apiPut);
type Saved = { key: string; x: number; y: number; enabled: boolean };
let saved: Saved[] | Error = [];
const todoCalls: string[] = [];
const off = (...keys: string[]) => keys.map((key) => ({ key, x: 0, y: 0, enabled: false }));
vi.mocked(apiGet).mockImplementation(((path: string, signal?: AbortSignal) => {
  // 일정 위젯의 조회는 schedule-widget.test.tsx에서 검증하고 여기서는 빈 달력만 돌려준다.
  if (path.includes('/schedules')) return Promise.resolve({ item: { canManageCompany: false, schedules: [] } });
  // 일정 위젯이 읽는 할 일 기한은 schedule-widget.test.tsx에서 검증한다.
  if (path.includes('/todos/calendar')) return Promise.resolve({ item: [] });
  // 할 일 위젯의 동작은 todo-widget.test.tsx에서 검증한다.
  if (path.includes('/todos')) { todoCalls.push(path); return Promise.resolve({ item: { todos: [], lists: [], labels: [] } }); }
  if (!path.endsWith('/widgets')) return get(path, signal);
  return saved instanceof Error ? Promise.reject(saved) : Promise.resolve({ item: { widgets: saved } });
}) as typeof apiGet);

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
function mount(mode: 'light' | 'dark' = 'light', state?: unknown) {
  return render(
    <ThemeProvider theme={createAppTheme(mode)}>
      <MemoryRouter initialEntries={[{ pathname: '/', state }]}>
        <OverviewPage
          selectedModule={{ id: 'groupware', name: '그룹웨어', icon: null, tree: [], menus: [] }}
          currentMenuName="종합현황"
          content={{ title: '종합현황', description: '업무 현황', cards: [{ label: '샘플', value: '999' }], items: [] }}
        />
        <Location />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

// 이 화면은 jsdom에서 역할 조회 한 번이 0.3초 안팎이라, 기본 대기 1초로는 부하가 있을 때 실패한다.
configure({ asyncUtilTimeout: 5000 });

describe('real-data overview', () => {
  beforeEach(() => {
    get.mockReset();
    put.mockReset();
    saved = [];
    todoCalls.length = 0;
    get.mockImplementation(async (path) => ({ item: path.includes('/sales') ? sales : overview }));
  });

  it('labels pinned notices and keeps the footer navigation to the notice list', async () => {
    mount();
    const notice = await screen.findByRole('region', { name: '최근 공지' });
    expect(await within(notice).findByText('고정 공지')).toBeInTheDocument();
    fireEvent.click(within(notice).getByRole('button', { name: '공지 전체 보기' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/groupware/community/notice');
  });

  it('renders reference confirmations separately and opens the existing detail flow', async () => {
    const referenceTitle = '검증용 참조 확인 문서';
    const item = {
      ...overview,
      approval: {
        ...overview.approval,
        referenceConfirmationRequiredCount: 1,
        referenceConfirmationItems: [{ electronicApprovalId: 22, title: referenceTitle }],
        notices: [{ electronicApprovalId: 7, title: '검증용 결재대기 문서', noticeType: 'ACTION_REQUIRED' }],
      },
    };
    get.mockImplementation(async (path) => ({ item: path.includes('/sales') ? sales : item }));
    mount();

    const work = await screen.findByRole('region', { name: '지금 결재할 업무' });
    const references = await screen.findByRole('region', { name: '내가 확인할 문서' });
    expect(within(work).getByText('검증용 결재대기 문서')).toBeInTheDocument();
    expect(within(work).queryByText(referenceTitle)).not.toBeInTheDocument();
    expect(within(references).getByText(referenceTitle)).toBeInTheDocument();
    expect(within(references).getByText('1건')).toBeInTheDocument();

    fireEvent.click(within(references).getByRole('button', { name: new RegExp(referenceTitle) }));
    expect(screen.getByTestId('document-detail-id')).toHaveTextContent('22');
    fireEvent.click(screen.getByRole('button', { name: '문서 액션 완료' }));
    await waitFor(() => expect(get.mock.calls.filter(([path]) => path.endsWith('/overview'))).toHaveLength(2));
  });

  it('keeps final confirmations independent and refreshes the overview after detail actions', async () => {
    // 최종 확인 문서는 기본 배치에 없어 사용자가 켠 상태로 둔다.
    saved = [{ key: 'gw.final', x: 0, y: 0, enabled: true }];
    let confirmed = false;
    get.mockImplementation(async (path) => ({ item: path.includes('/sales') ? sales : {
      ...overview,
      approval: {
        ...overview.approval,
        referenceConfirmationRequiredCount: 1,
        referenceConfirmationItems: [{ electronicApprovalId: 22, title: '참조 대기 문서' }],
        finalConfirmationRequiredCount: confirmed ? 0 : 1,
        finalConfirmationItems: confirmed ? [] : [{ electronicApprovalId: 23, title: '최종확인 대기 문서' }],
      },
    } }));
    mount();
    const finals = await screen.findByRole('region', { name: '내가 최종 확인할 문서' });
    const references = screen.getByRole('region', { name: '내가 확인할 문서' });
    expect(within(finals).getByText('최종 승인 또는 반려된 문서 중 아직 확인하지 않은 문서')).toBeInTheDocument();
    expect(within(finals).getByText('1건')).toBeInTheDocument();
    expect(within(references).queryByText('최종확인 대기 문서')).not.toBeInTheDocument();
    fireEvent.click(within(finals).getByRole('button', { name: /최종확인 대기 문서/ }));
    expect(screen.getByTestId('document-detail-id')).toHaveTextContent('23');
    confirmed = true;
    fireEvent.click(screen.getByRole('button', { name: '문서 액션 완료' }));
    await waitFor(() => {
      const refreshed = screen.getByRole('region', { name: '내가 최종 확인할 문서' });
      expect(within(refreshed).getByText('0건')).toBeInTheDocument();
      expect(within(refreshed).queryByText('최종확인 대기 문서')).not.toBeInTheDocument();
    });
    expect(within(screen.getByRole('region', { name: '내가 확인할 문서' })).getByText('참조 대기 문서')).toBeInTheDocument();
  });

  it('keeps overview and detail visible while a quiet action refresh is pending', async () => {
    // 최종 확인 문서는 기본 배치에 없어 사용자가 켠 상태로 둔다.
    saved = [{ key: 'gw.final', x: 0, y: 0, enabled: true }];
    let resolveRefresh: ((value: { item: typeof overview }) => void) | undefined;
    let overviewRequests = 0;
    let salesRequests = 0;
    const pendingOverview = {
      ...overview,
      approval: {
        ...overview.approval,
        finalConfirmationRequiredCount: 1,
        finalConfirmationItems: [{ electronicApprovalId: 23, title: '최종확인 대기 문서' }],
      },
    };
    get.mockImplementation((path) => {
      if (path.includes('/sales')) {
        salesRequests += 1;
        return Promise.resolve({ item: sales });
      }
      if (path.includes('/workday/calendar')) return Promise.resolve({ items: [] });
      overviewRequests += 1;
      if (overviewRequests === 1) return Promise.resolve({ item: pendingOverview });
      return new Promise((resolve) => {
        resolveRefresh = resolve;
      });
    });
    mount();

    const finals = await screen.findByRole('region', { name: '내가 최종 확인할 문서' });
    await waitFor(() => expect(screen.queryByRole('status', { name: '수주 현황 불러오는 중' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /최종확인 문서/ }));
    expect(screen.getByTestId('document-detail-id')).toHaveTextContent('23');
    fireEvent.click(screen.getByRole('button', { name: '조용한 문서 액션 완료' }));

    await waitFor(() => expect(overviewRequests).toBe(2));
    expect(screen.getByRole('region', { name: '내가 최종 확인할 문서' })).toBe(finals);
    expect(screen.getByTestId('document-detail-id')).toHaveTextContent('23');
    expect(screen.queryByRole('status', { name: '종합현황 불러오는 중' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status', { name: '수주 현황 불러오는 중' })).not.toBeInTheDocument();

    resolveRefresh?.({ item: {
      ...pendingOverview,
      approval: {
        ...pendingOverview.approval,
        finalConfirmationRequiredCount: 0,
        finalConfirmationItems: [],
      },
    } });
    await waitFor(() => {
      expect(within(screen.getByRole('region', { name: '내가 최종 확인할 문서' })).getByText('0건')).toBeInTheDocument();
    });
    expect(salesRequests).toBe(1);
  });

  it('uses the server date across a month boundary for due labels and preserves due drilldown', async () => {
    get.mockImplementation(async (path) => ({ item: path.endsWith('/overview') ? overview : {
      ...sales, asOfDate: '2026-10-31', upcomingCount: 3,
      upcoming: ['2026-10-31', '2026-11-01', '2026-11-02'].map((deliveryDt, index) => ({
        salesOrderId: index + 1, orderNo: `SO-${index}`, customerName: '검증용 거래처', deliveryDt,
      })),
    } }));
    mount();
    const due = await screen.findByRole('region', { name: '다가오는 납기' });
    expect(await within(due).findByText('오늘 납기')).toBeInTheDocument();
    expect(within(due).getByText('내일 · D-1')).toBeInTheDocument();
    expect(within(due).getByText('D-2')).toBeInTheDocument();
    fireEvent.click(within(due).getByRole('button', { name: 'SO-1 납기 예정 수주 보기' }));
    expect(screen.getByTestId('location')).toHaveTextContent('dashboardDueFrom=2026-10-31&dashboardDueTo=2026-11-06&dashboardOrderNo=SO-1');
  });

  it('reserves the personal cards and separate task/notice panels before overview arrives', () => {
    get.mockImplementation(() => new Promise(() => {}));
    mount();
    const loading = screen.getByRole('status', { name: '종합현황 불러오는 중' });
    expect(within(loading).getAllByTestId('metric-skeleton')).toHaveLength(3);
    expect(within(loading).getByTestId('work-skeleton')).toBeInTheDocument();
    expect(within(loading).getByTestId('reference-skeleton')).toBeInTheDocument();
    expect(within(loading).getByTestId('notice-skeleton')).toBeInTheDocument();
    expect(within(loading).queryByRole('button')).not.toBeInTheDocument();
    within(loading).getAllByRole('button', { hidden: true }).forEach((card) => {
      expect(card).toBeDisabled();
      expect(card).toHaveAttribute('tabindex', '-1');
    });
    expect(screen.queryByRole('region', { name: '영업 현황' })).not.toBeInTheDocument();
  });

  it('uses a sales-specific chart and due-list skeleton without replacing loaded personal widgets', async () => {
    get.mockImplementation((path) => path.endsWith('/overview')
      ? Promise.resolve({ item: overview }) : new Promise(() => {}));
    mount();
    await screen.findByText('검증용 운영 공지');
    const loading = await screen.findByRole('status', { name: '수주 현황 불러오는 중' });
    expect(within(loading).getAllByTestId('metric-skeleton')).toHaveLength(3);
    expect(screen.getByTestId('trend-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('due-skeleton')).toBeInTheDocument();
    expect(within(loading).queryByTestId('work-skeleton')).not.toBeInTheDocument();
    expect(within(loading).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByLabelText('기준월')).toBeEnabled();
    expect(screen.getByRole('button', { name: '내가 처리할 결재 3건' })).toBeInTheDocument();
  });

  it.each(['light', 'dark'] as const)('renders actual widgets without samples in %s theme', async (mode) => {
    mount(mode);
    expect(await screen.findByText('검증용 운영 공지')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /기준월 수주.*4/ })).toBeInTheDocument();
    expect(screen.queryByText('999')).not.toBeInTheDocument();
    expect(screen.getByText('처리할 업무가 없습니다.')).toBeInTheDocument();
    expect(screen.getByText('예정된 납기가 없습니다.')).toBeInTheDocument();
    expect(screen.getByText(/출하 미반영/)).toBeInTheDocument();
  });

  it('uses the full available width for the overview scroll area', async () => {
    mount();
    await screen.findByText('검증용 운영 공지');
    expect(screen.getByTestId('overview-scroll')).not.toHaveClass('MuiContainer-maxWidthXl');
  });

  it.each([
    ['내가 처리할 결재 3건', 'MY_PENDING'],
    ['내 임시저장 2건', 'DRAFT'],
    ['내 보완 필요 1건', 'REVISION_REQUESTED'],
  ])('opens the %s card with its matching approval scope', async (label, scope) => {
    mount();
    fireEvent.click(await screen.findByRole('button', { name: label }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/groupware/doc/write?dashboardScope=${scope}`,
    );
  });

  it('preserves the read-only approval path when adding a scope filter', async () => {
    get.mockResolvedValue({ item: { ...overview, approvalPath: '/groupware/doc/read' } });
    mount();
    fireEvent.click(await screen.findByRole('button', { name: '내 보완 필요 1건' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/groupware/doc/read?dashboardScope=REVISION_REQUESTED',
    );
  });

  it('does not request or show sales for a user without sales read permission', async () => {
    get.mockResolvedValue({ item: { ...overview, canReadSales: false } });
    mount();
    await screen.findByText('검증용 운영 공지');
    expect(get.mock.calls.some(([path]) => path.includes('/sales'))).toBe(false);
    expect(screen.queryByRole('region', { name: '다가오는 납기' })).not.toBeInTheDocument();
  });

  it('keeps notices when approvals fail and allows retry', async () => {
    get.mockImplementation(async (path) => ({
      item: path.includes('/sales') ? sales : { ...overview, approvalStatus: 'error', approval: null },
    }));
    mount();
    expect(await screen.findByText('검증용 운영 공지')).toBeInTheDocument();
    expect(screen.getByText('결재 업무를 불러오지 못했습니다.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '결재 업무 다시 조회' }));
    await waitFor(() => expect(get.mock.calls.filter(([path]) => path.endsWith('/overview')).length).toBe(2));
  });

  it('changes month and drills down using that exact month', async () => {
    get.mockImplementation(async (path) => ({
      item: path.includes('/sales')
        ? { ...sales, month: path.includes('2026-09') ? '2026-09' : '2026-10' }
        : overview,
    }));
    mount();
    await waitFor(() => expect(get).toHaveBeenCalledWith(
      '/api/v1/dashboard/sales?month=2026-10', expect.any(AbortSignal),
    ));
    await screen.findByRole('button', { name: /기준월 수주.*4/ });
    fireEvent.change(screen.getByLabelText('기준월'), { target: { value: '2026-09' } });
    await waitFor(() => expect(get).toHaveBeenCalledWith(
      '/api/v1/dashboard/sales?month=2026-09', expect.any(AbortSignal),
    ));
    fireEvent.click(await screen.findByRole('button', { name: /기준월 수주.*4/ }));
    expect(screen.getByTestId('location')).toHaveTextContent('/sales/order/status?dashboardMonth=2026-09');
  });

  it('shows a real error instead of sales zeroes and recovers on retry', async () => {
    let failed = true;
    get.mockImplementation(async (path) => {
      if (path.includes('/sales') && failed) throw new Error('unavailable');
      return { item: path.includes('/sales') ? sales : overview };
    });
    mount();
    await screen.findByText('수주 현황을 불러오지 못했습니다.');
    expect(screen.queryByRole('button', { name: /기준월 수주/ })).not.toBeInTheDocument();
    failed = false;
    fireEvent.click(screen.getByRole('button', { name: '수주 현황 다시 조회' }));
    expect(await screen.findByRole('button', { name: /기준월 수주.*4/ })).toBeInTheDocument();
  });

  it('ignores a late response from the previously selected month', async () => {
    let finishOctober: ((value: { item: typeof sales }) => void) | undefined;
    get.mockImplementation((path) => {
      if (path.endsWith('/overview')) return Promise.resolve({ item: overview });
      if (path.includes('2026-10')) return new Promise((resolve) => { finishOctober = resolve; });
      return Promise.resolve({ item: { ...sales, month: '2026-09', orderCount: 6 } });
    });
    mount();
    await screen.findByLabelText('기준월');
    await waitFor(() => expect(finishOctober).toBeDefined());
    fireEvent.change(screen.getByLabelText('기준월'), { target: { value: '2026-09' } });
    await screen.findByRole('button', { name: /기준월 수주.*6/ });
    await act(async () => { finishOctober?.({ item: { ...sales, orderCount: 99 } }); });
    expect(screen.getByRole('button', { name: /기준월 수주.*6/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /기준월 수주.*99/ })).not.toBeInTheDocument();
  });

  it('does not navigate to trend months outside the supported search range', async () => {
    get.mockImplementation(async (path) => ({
      item: path.endsWith('/overview') ? overview : path.includes('1900-01') ? {
        ...sales, month: '1900-01', from: '1900-01-01', to: '1900-01-31',
        trend: ['1899-08', '1899-09', '1899-10', '1899-11', '1899-12', '1900-01']
          .map((month) => ({ month, orderCount: 0, supplyAmount: 0 })),
      } : sales,
    }));
    mount();
    await screen.findByRole('button', { name: /기준월 수주.*4/ });
    fireEvent.change(screen.getByLabelText('기준월'), { target: { value: '1900-01' } });
    const bar = await screen.findByRole('button', { name: /1899-08 수주 공급가액/ });
    expect(bar).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(bar);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  const openSettings = async () => {
    const button = await screen.findByRole('button', { name: '위젯 설정' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    return screen.findByRole('dialog', { name: '위젯 설정' });
  };

  it('offers only permitted widgets in the settings dialog', async () => {
    get.mockImplementation(async () => ({ item: { ...overview, canReadSales: false } }));
    mount();
    const dialog = await openSettings();
    expect(within(dialog).getByRole('button', { name: '최근 공지 빼기' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /수주 흐름/ })).not.toBeInTheDocument();
    // 기본 배치에서 뺀 위젯만 추가할 수 있게 남는다.
    expect(within(dialog).getByRole('button', { name: '내가 최종 확인할 문서 추가' })).toBeInTheDocument();
  });

  it('saves a switched-off widget and removes it from the screen', async () => {
    put.mockImplementation((async (_path: string, body: { widgets: Saved[] }) => ({ item: body })) as typeof apiPut);
    mount();
    const dialog = await openSettings();
    fireEvent.click(within(dialog).getByRole('button', { name: '최근 공지 빼기' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '최근 공지' })).not.toBeInTheDocument());
    expect(put).toHaveBeenCalledWith('/api/v1/dashboard/widgets', {
      widgets: expect.arrayContaining([{ key: 'gw.notice', x: 0, y: 0, enabled: false }]),
    });
  });

  it('adds a removed widget back and moves focus with it', async () => {
    mount();
    const dialog = await openSettings();
    fireEvent.click(within(dialog).getByRole('button', { name: '최근 공지 빼기' }));
    expect(within(dialog).queryByTestId('preview-gw.notice')).not.toBeInTheDocument();
    const add = within(dialog).getByRole('button', { name: '최근 공지 추가' });
    expect(add).toHaveFocus();
    fireEvent.click(add);
    expect(within(dialog).getByTestId('preview-gw.notice')).toHaveFocus();
    expect(within(dialog).queryByRole('button', { name: '최근 공지 추가' })).not.toBeInTheDocument();
  });

  it('moves a preview widget with the arrow keys and saves its position', async () => {
    put.mockImplementation((async (_path: string, body: { widgets: Saved[] }) => ({ item: body })) as typeof apiPut);
    mount();
    const dialog = await openSettings();
    const pending = within(dialog).getByTestId('preview-gw.pending');
    fireEvent.keyDown(pending, { key: 'ArrowRight' });
    expect(pending).toHaveAttribute('data-position', '1,2');
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/dashboard/widgets', {
      widgets: expect.arrayContaining([{ key: 'gw.pending', x: 1, y: 2, enabled: true }]),
    }));
  });

  it('keeps the dialog and its input when saving fails', async () => {
    put.mockRejectedValue(new Error('저장에 실패했습니다.'));
    mount();
    const dialog = await openSettings();
    fireEvent.click(within(dialog).getByRole('button', { name: '최근 공지 빼기' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await within(dialog).findByText('저장에 실패했습니다.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '최근 공지 추가' })).toBeInTheDocument();
  });

  it('does not request sales when every sales widget is switched off', async () => {
    saved = off('sales.summary', 'sales.trend', 'sales.due');
    mount();
    await screen.findByText('검증용 운영 공지');
    expect(get.mock.calls.some(([path]) => path.includes('/sales'))).toBe(false);
    expect(screen.getByLabelText('기준월')).toBeInTheDocument();
  });

  it('shows the default layout and blocks saving when settings cannot be loaded', async () => {
    saved = new Error('unavailable');
    mount();
    expect(await screen.findByText('검증용 운영 공지')).toBeInTheDocument();
    expect(screen.getByText(/위젯 설정을 불러오지 못해/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '위젯 설정' })).toBeDisabled();
  });

  it('keeps the chosen schedule day across a refresh', async () => {
    mount();
    const widget = await screen.findByRole('region', { name: '내 일정' });
    fireEvent.click(within(widget).getByRole('button', { name: '다음 달' }));
    const title = within(widget).getByText(/^\d{4} - \d{1,2}월$/).textContent!;
    fireEvent.click(screen.getByRole('button', { name: '종합현황 새로고침' }));
    await screen.findByRole('region', { name: '최근 공지' });
    expect(within(await screen.findByRole('region', { name: '내 일정' })).getByText(title)).toBeInTheDocument();
  });

  it('selects the day of the shared schedule it was opened for', async () => {
    mount('light', { scheduleTarget: { date: '2027-01-04' } });
    const widget = await screen.findByRole('region', { name: '내 일정' });
    expect(within(widget).getByText(/^2027-01-04 \(/)).toBeInTheDocument();
  });

  it('still shows the schedule when the overview cannot be loaded', async () => {
    get.mockRejectedValue(new Error('fail'));
    mount();
    expect(await screen.findByText(/종합현황을 불러오지 못했습니다/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '내 일정' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '내 할 일' })).toBeInTheDocument();
  });

  it('asks for todos only while the widget is on, and again on refresh', async () => {
    mount();
    await screen.findByRole('region', { name: '내 할 일' });
    await waitFor(() => expect(todoCalls).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: '종합현황 새로고침' }));
    await waitFor(() => expect(todoCalls.length).toBeGreaterThan(1));
  });

  it('does not call the todo API when the widget is off', async () => {
    saved = off('gw.task');
    mount();
    expect(await screen.findByText('검증용 운영 공지')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '내 할 일' })).not.toBeInTheDocument();
    expect(todoCalls).toHaveLength(0);
  });

  it('explains an empty screen when every widget is switched off', async () => {
    saved = off('gw.pending', 'gw.draft', 'gw.revision', 'gw.todo', 'gw.notice', 'gw.reference', 'gw.final',
      'sales.summary', 'sales.trend', 'sales.due', 'gw.schedule', 'gw.task');
    mount();
    expect(await screen.findByText(/켜진 위젯이 없습니다/)).toBeInTheDocument();
  });

  it('opens the todo it was sent to by a reminder', async () => {
    mount('light', { todoTarget: { todoId: 77 } });
    expect(await screen.findByRole('dialog', { name: '내 할 일' })).toBeInTheDocument();
  });
});

import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StockOpeningStatusPage } from '../src/pages/stock/opening/status/StockOpeningStatusPage';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

vi.mock('../src/shared/hooks/usePageSearchDefaults', () => ({
  usePageSearchDefaults: () => ({
    values: { openingDt: { from: '2026-11-01', to: '2026-12-31' } },
    loading: false,
    error: null,
    retry: vi.fn(),
    initialLoad: { loading: false, error: null, hasLoaded: true },
  }),
}));

vi.mock('../src/shared/components/feed/OwnerCommentsSection', () => ({ OwnerCommentsSection: () => null }));
vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({ ChangeHistoryPanel: () => null }));

const apiGetMock = vi.mocked(apiGet);

function renderPage(state: unknown) {
  const router = createMemoryRouter(
    [{
      path: '/',
      element: (
        <StockOpeningStatusPage
          selectedModule={{ id: 'stock', name: '재고관리', icon: null, tree: [], menus: [] }}
          currentMenuName="기초재고현황"
          breadcrumbItems={['구매자재', '재고관리', '기초재고현황']}
          content={{ title: '기초재고현황', description: '', cards: [], items: [] }}
          selectedMenuPermissions={{ read: true, excel: true }}
        />
      ),
    }],
    { initialEntries: [{ pathname: '/', state }] },
  );
  return render(<RouterProvider router={router} />);
}

describe('기초재고현황 근거 문서 링크 수신', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    apiGetMock.mockImplementation(async (url: string) =>
      url.includes('/stock/openings/55')
        ? { item: { stockOpeningId: 55, openingNo: 'SB-20261205-0001', openingDt: '2026-12-05', useAt: 'Y', remark: null,
            createdByName: null, createdAt: null, details: [] } }
        : { resultList: [] });
  });

  it('state.openingId로 들어오면 해당 기초재고 상세를 바로 연다', async () => {
    renderPage({ openingId: 55 });
    expect(await screen.findByText('문서번호: SB-20261205-0001')).toBeInTheDocument();
  });

  it('통합검색·공유 링크의 state.shortLinkDetail로 들어와도 상세를 연다', async () => {
    renderPage({ shortLinkDetail: { paramName: 'openingId', contentId: 55 } });
    expect(await screen.findByText('문서번호: SB-20261205-0001')).toBeInTheDocument();
  });

  it('잘못된 openingId는 무시한다', async () => {
    renderPage({ openingId: 'abc' });
    await screen.findByRole('grid', { name: '기초재고현황 목록' });
    expect(screen.queryByText(/^문서번호: /)).not.toBeInTheDocument();
  });

  it('닫은 조회 결과 메시지의 여백을 복원하고 다시 조회하면 메시지를 다시 표시한다', async () => {
    renderPage(null);
    const message = await screen.findByRole('status');
    const content = screen.getByRole('grid', { name: '기초재고현황 목록' }).parentElement?.parentElement;

    fireEvent.click(within(message).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(content).toHaveStyle({ paddingTop: '16px' });

    fireEvent.keyDown(screen.getByLabelText('기초재고현황 빠른 검색'), { key: 'Enter', code: 'Enter' });
    expect(await screen.findByRole('status')).toHaveTextContent('조회 결과가 없습니다.');
    expect(content).toHaveStyle({ paddingTop: '0px' });
  });
});

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { UnifiedSearch } from '../src/shared/components/search/UnifiedSearch';
import { UnifiedSearchPage } from '../src/pages/search/UnifiedSearchPage';
import { searchUnified } from '../src/shared/services/unifiedSearchService';
import type { SearchCategory } from '../src/shared/types/unifiedSearch.types';

const api = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

function response(title = '검색 공지', path = '/groupware/community/notice?dashboardPostId=21') {
  return { item: { groups: (['MENU', 'DOCUMENT', 'NOTICE', 'FILE'] as SearchCategory[]).map((type) => ({
    type,
    items: [{
      id: 21, type, title: `${title} ${type}`, description: '그룹웨어 · 작성자', path,
      ...(type === 'DOCUMENT' ? { docTypeLabel: '전자결재' } : type === 'FILE' ? { docTypeLabel: '결재 첨부' } : {}),
    }],
    totalCount: type === 'NOTICE' ? 23 : 1, offset: 0, limit: 5,
  })) } };
}

function Navigation() {
  const location = useLocation();
  const navigate = useNavigate();
  return <>
    <output data-testid="location">{location.pathname}{location.search}</output>
    <output data-testid="state">{JSON.stringify(location.state)}</output>
    <button onClick={() => navigate(-1)}>뒤로</button>
  </>;
}

function setup(initialEntry = '/groupware/overview') {
  render(<MemoryRouter initialEntries={[initialEntry]}>
    <UnifiedSearch /><Navigation />
    <Routes>
      <Route path="/search" element={<UnifiedSearchPage />} />
      <Route path="*" element={<p>업무 화면</p>} />
    </Routes>
  </MemoryRouter>);
}

function submit(keyword: string) {
  fireEvent.change(screen.getByLabelText('통합검색 검색어'), { target: { value: keyword } });
  fireEvent.click(screen.getByRole('button', { name: '통합검색 실행' }));
}

describe('unified search', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.apiGet.mockImplementation(async (url: string) => {
      const params = new URL(url, 'http://localhost').searchParams;
      const result = response(params.get('keyword') ?? '검색');
      const type = params.get('type') ?? 'ALL';
      const offset = Number(params.get('offset'));
      if (type !== 'ALL') {
        result.item.groups = result.item.groups.filter((group) => group.type === type).map((group) => ({
          ...group, offset, limit: 10,
        }));
      }
      return result;
    });
  });

  it.each(['header', 'page'])('keeps validation text only for the %s form as appropriate', async (variant) => {
      setup(variant === 'page' ? '/search' : '/groupware/overview');
      const field = screen.getByLabelText(variant === 'page' ? '결과 검색어' : '통합검색 검색어');
      const button = screen.getByRole('button', { name: variant === 'page' ? '다시 검색' : '통합검색 실행' });
      for (const value of ['', '   ']) {
        fireEvent.change(field, { target: { value } });
        fireEvent.click(button);
        expect(field).toHaveAttribute('aria-invalid', 'true');
        if (variant === 'page') {
          expect(screen.getByText('검색어는 2~100자로 입력해 주세요.')).toBeVisible();
        } else {
          expect(screen.queryByText('검색어는 2~100자로 입력해 주세요.')).not.toBeInTheDocument();
        }
        expect(api.apiGet).not.toHaveBeenCalled();
      }
      expect(screen.getByTestId('location')).toHaveTextContent(variant === 'page' ? '/search' : '/groupware/overview');
      fireEvent.change(field, { target: { value: '검색' } });
      expect(field).toHaveAttribute('aria-invalid', 'false');
  });

  it('encodes the query and retains bounded type-specific page sizes', async () => {
    await searchUnified('한글 & 공지', 'ALL', 0);
    await searchUnified('한글', 'NOTICE', 10);
    expect(api.apiGet).toHaveBeenNthCalledWith(1,
      `/api/v1/search?${new URLSearchParams({ keyword: '한글 & 공지', type: 'ALL', offset: '0', limit: '5' })}`);
    expect(api.apiGet).toHaveBeenNthCalledWith(2,
      `/api/v1/search?${new URLSearchParams({ keyword: '한글', type: 'NOTICE', offset: '10', limit: '10' })}`);
  });

  it('exposes an inline header field and submits directly to the result page without a dialog', async () => {
    setup();
    expect(screen.getByLabelText('통합검색 검색어')).toBeVisible();
    submit('a');
    expect(api.apiGet).not.toHaveBeenCalled();
    expect(screen.getByLabelText('통합검색 검색어')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('검색어는 2~100자로 입력해 주세요.')).not.toBeInTheDocument();
    submit(' 검색 ');
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.getByTestId('location')).toHaveTextContent('/search?keyword=%EA%B2%80%EC%83%89&type=ALL&page=1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '통합검색 결과' })).toBeVisible();
    expect(screen.getByLabelText('통합검색 검색어')).toHaveValue('검색');
    expect(document.querySelector('mark')).toHaveTextContent('검색');
  });

  it('highlights case-insensitive query matches in result descriptions as text', async () => {
    const data = response('SEARCH result');
    data.item.groups[0].items[0].description =
      'matching SEARCH phrase <script>alert(1)</script>';
    api.apiGet.mockResolvedValue(data);
    setup('/search?keyword=search&type=ALL&page=1');

    expect(await screen.findByRole('button', { name: /SEARCH result MENU/ })).toBeVisible();
    const description = await screen.findByText(
      (_, element) =>
        element?.tagName === 'P' &&
        element.textContent === 'matching SEARCH phrase <script>alert(1)</script>',
    );
    expect(within(description).getByText('SEARCH', { selector: 'mark' })).toBeVisible();
    expect(description.querySelector('script')).toBeNull();
    expect(description).toHaveTextContent('<script>alert(1)</script>');
  });

  it('preserves aggregate counts when switching to a category and paging by URL', async () => {
    setup('/search?keyword=공지&type=ALL&page=1');
    await screen.findByRole('tab', { name: '전체 26' });
    fireEvent.change(screen.getByLabelText('통합검색 검색어'), { target: { value: '미제출' } });
    fireEvent.click(screen.getByRole('button', { name: '공지 더보기' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: '공지 23' })).toHaveAttribute('aria-selected', 'true'));
    fireEvent.click(await screen.findByRole('button', { name: '다음' }));
    await screen.findByText('2페이지');
    expect(screen.getByTestId('location')).toHaveTextContent('type=NOTICE&page=2');
    expect(api.apiGet.mock.calls.some(([url]) => url.includes('offset=10') && !url.includes('미제출'))).toBe(true);
    expect(screen.getByRole('tab', { name: '전체 26' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    await screen.findByText('1페이지');
    expect(screen.getByLabelText('통합검색 검색어')).toHaveValue('공지');
  });

  it('restores a direct category/page URL and resets a new search to all results', async () => {
    setup('/search?keyword=이전&type=NOTICE&page=2');
    await screen.findByText('2페이지');
    expect(screen.getByLabelText('결과 검색어')).toHaveValue('이전');
    fireEvent.change(screen.getByLabelText('결과 검색어'), { target: { value: '새 검색' } });
    fireEvent.click(screen.getByRole('button', { name: '다시 검색' }));
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.getByTestId('location')).toHaveTextContent('type=ALL&page=1');
    expect(screen.getByLabelText('통합검색 검색어')).toHaveValue('새 검색');
  });

  it('ignores a previous keyword response after navigating to a new search', async () => {
    let resolveFirst!: (value: ReturnType<typeof response>) => void;
    api.apiGet.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    setup('/search?keyword=이전&type=ALL&page=1');
    submit('최신');
    await screen.findByRole('button', { name: /최신 MENU/ });
    await act(async () => { resolveFirst(response('옛 결과')); });
    expect(screen.queryByText('옛 결과 MENU')).not.toBeInTheDocument();
  });

  it('shows errors and retries without reporting failed searches as zero results', async () => {
    api.apiGet.mockRejectedValueOnce(new Error('조회 실패'));
    setup('/search?keyword=공지&type=ALL&page=1');
    expect(await screen.findByRole('alert')).toHaveTextContent('조회 실패');
    expect(screen.queryByRole('tab', { name: '전체 0' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '재시도' }));
    await screen.findByRole('tab', { name: '전체 26' });
  });

  it('shows the page connection error in the result area and keeps the search input', async () => {
    const { ApiNetworkError } = await import('../src/shared/services/apiErrors');
    api.apiGet.mockRejectedValueOnce(new ApiNetworkError());
    setup('/search?keyword=공지&type=ALL&page=1');
    const retry = await screen.findByRole('button', { name: '통합검색 결과 다시 불러오기' });
    expect(screen.getByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: '검색 유형' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '재시도' })).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('통합검색 검색어').length).toBeGreaterThan(0);
    fireEvent.click(retry);
    await screen.findByRole('tab', { name: '전체 26' });
  });

  it('shows an explicit empty state per category', async () => {
    api.apiGet.mockResolvedValue({ item: { groups: response().item.groups.map((group) => ({
      ...group, items: [], totalCount: 0,
    })) } });
    setup('/search?keyword=없음&type=ALL&page=1');
    const region = await screen.findByRole('region', { name: '메뉴 검색 결과' });
    expect(within(region).getByText('검색 결과가 없습니다.')).toBeVisible();
    expect(screen.getByRole('tab', { name: '전체 0' })).toBeVisible();
  });

  it('refreshes results when the same keyword is explicitly submitted again', async () => {
    setup('/search?keyword=검색&type=ALL&page=1');
    await screen.findByRole('tab', { name: '전체 26' });
    const calls = api.apiGet.mock.calls.length;
    submit('검색');
    await waitFor(() => expect(api.apiGet).toHaveBeenCalledTimes(calls + 1));
  });

  it('moves between category tabs with the keyboard', async () => {
    setup('/search?keyword=검색');
    const allTab = await screen.findByRole('tab', { name: '전체 26' });
    act(() => { allTab.focus(); });
    fireEvent.keyDown(allTab, { key: 'End' });
    await waitFor(() => expect(screen.getByRole('tab', { name: '파일 1' })).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getByRole('tab', { name: '파일 1' })).toHaveFocus();
  });

  it('shows five tabs with counts in order', async () => {
    setup('/search?keyword=검색');
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent))
      .toEqual(['전체 26', '메뉴 1', '문서 1', '공지 23', '파일 1']);
  });

  it('requests the FILE type with a 10-item page', async () => {
    setup('/search?keyword=검색&type=FILE&page=1');
    await screen.findByRole('tab', { name: '파일 1' });
    const expected = `/api/v1/search?${new URLSearchParams({ keyword: '검색', type: 'FILE', offset: '0', limit: '10' })}`;
    await waitFor(() => expect(api.apiGet).toHaveBeenCalledWith(expected));
  });

  it('shows the docTypeLabel badge only on items that carry it', async () => {
    setup('/search?keyword=검색');
    const doc = await screen.findByRole('button', { name: /검색 DOCUMENT/ });
    expect(within(doc).getByText('전자결재')).toBeVisible();
    expect(within(screen.getByRole('button', { name: /검색 FILE/ })).getByText('결재 첨부')).toBeVisible();
    expect(within(screen.getByRole('button', { name: /검색 MENU/ })).queryByText('전자결재')).not.toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: /검색 NOTICE/ })).queryByText('전자결재')).not.toBeInTheDocument();
    expect(screen.getAllByText(/^(전자결재|결재 첨부)$/)).toHaveLength(2);
  });

  it('navigates to the response path when a document item is clicked', async () => {
    setup('/search?keyword=검색');
    fireEvent.click(await screen.findByRole('button', { name: /검색 DOCUMENT/ }));
    expect(screen.getByTestId('location')).toHaveTextContent('/groupware/community/notice?dashboardPostId=21');
  });

  it('describes menu, document, notice and file in the guidance text', async () => {
    setup('/search');
    expect(screen.getByText('메뉴, 문서, 공지사항, 파일을 한곳에서 찾아보세요.')).toBeVisible();
  });

  it('renders a file whose parent cannot be opened as non-clickable', async () => {
    const data = response('열기불가');
    data.item.groups[3].items[0].path = '';
    api.apiGet.mockResolvedValue(data);
    setup('/search?keyword=열기불가');
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.queryByRole('button', { name: /열기불가 FILE/ })).not.toBeInTheDocument();
    const item = screen.getByText(/이동할 수 없는 파일/).closest('li') as HTMLElement;
    expect(item).toHaveTextContent('열기불가 FILE');
    fireEvent.click(item);
    expect(screen.getByTestId('location')).toHaveTextContent('/search?keyword=');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders same-id document items from different sources without duplicate React keys', async () => {
    const data = response('중복키');
    const doc = data.item.groups[1];
    doc.items = [
      { id: 7, type: 'DOCUMENT', title: '결재 중복키 문서', description: '전자결재', path: '/approval/7', docTypeLabel: '전자결재 문서' },
      { id: 7, type: 'DOCUMENT', title: '수주 중복키 문서', description: '영업', path: '/sales/orders/7', docTypeLabel: '수주' },
    ];
    api.apiGet.mockResolvedValue(data);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      setup('/search?keyword=중복키');
      expect(await screen.findByRole('button', { name: /결재 중복키 문서/ })).toBeVisible();
      expect(screen.getByRole('button', { name: /수주 중복키 문서/ })).toBeVisible();
      expect(spy.mock.calls.some((call) => String(call[0]).includes('same key'))).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });

  it('shows the keyword highlight and the badge on the same item', async () => {
    setup('/search?keyword=검색');
    const doc = await screen.findByRole('button', { name: /검색 DOCUMENT/ });
    expect(within(doc).getByText('검색', { selector: 'mark' })).toBeVisible();
    expect(within(doc).getByText('전자결재')).toBeVisible();
  });

  it('cycles across five tabs with ArrowRight, ArrowLeft and Home', async () => {
    setup('/search?keyword=검색&type=FILE&page=1');
    const fileTab = await screen.findByRole('tab', { name: '파일 1' });
    act(() => { fileTab.focus(); });
    fireEvent.keyDown(fileTab, { key: 'ArrowRight' });
    await waitFor(() => expect(screen.getByRole('tab', { name: '전체 26' })).toHaveAttribute('aria-selected', 'true'));
    fireEvent.keyDown(screen.getByRole('tab', { name: '전체 26' }), { key: 'ArrowLeft' });
    await waitFor(() => expect(screen.getByRole('tab', { name: '파일 1' })).toHaveAttribute('aria-selected', 'true'));
    fireEvent.keyDown(screen.getByRole('tab', { name: '파일 1' }), { key: 'Home' });
    await waitFor(() => expect(screen.getByRole('tab', { name: '전체 26' })).toHaveAttribute('aria-selected', 'true'));
  });

  it('restores the header keyword for a trailing-slash search URL', async () => {
    setup('/search/?keyword=검색');
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.getByLabelText('통합검색 검색어')).toHaveValue('검색');
  });

  it.each([
    '/search?keyword=a',
    '/search?keyword=검색&type=UNKNOWN',
    '/search?keyword=검색&type=NOTICE&page=-1',
    '/search?keyword=검색&type=NOTICE&page=1002',
    '/search?keyword=검색&type=ALL&page=2',
  ])('does not query invalid URL conditions: %s', async (entry) => {
    setup(entry);
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(api.apiGet).not.toHaveBeenCalled();
  });

  it.each(['https://example.com', '//example.com', '/\\example.com', '/menu\n'])(
    'does not navigate to an unsafe result path: %j',
    async (path) => {
      api.apiGet.mockResolvedValue(response('잘못된 경로', path));
      setup('/search?keyword=검색');
      fireEvent.click(await screen.findByRole('button', { name: /잘못된 경로 MENU/ }));
      expect(screen.getByRole('alert')).toHaveTextContent('이동 경로');
      expect(screen.getByTestId('location')).toHaveTextContent('/search?keyword=');
    },
  );

  const orderDocument = () => {
    const data = response('연관');
    data.item.groups[1].items = [{
      id: 10, type: 'DOCUMENT', title: 'SO-10 연관', description: '영업', path: '/sales/order/status',
      docTypeLabel: '수주', target: { docType: 'SALES_ORDER', id: 10 },
    } as never];
    return data;
  };
  const relatedDocuments = { item: {
    upstream: [],
    downstream: [{ depth: 1, item: {
      id: 20, type: 'DOCUMENT', title: 'DN-20', description: '2026-12-10', path: '/sales/delivery/delivery-status',
      docTypeLabel: '출하등록', target: { docType: 'SALES_DELIVERY', id: 20 },
    } }],
    truncated: false,
  } };

  it('opens the detail of a document result with its target state', async () => {
    api.apiGet.mockResolvedValue(orderDocument());
    setup('/search?keyword=연관');
    fireEvent.click(await screen.findByRole('button', { name: /^문서.*SO-10/ }));
    expect(screen.getByTestId('location')).toHaveTextContent('/sales/order/status');
    expect(screen.getByTestId('state')).toHaveTextContent('"paramName":"salesOrderId","contentId":10');
  });

  it('shows related documents under a result and opens the chosen one', async () => {
    api.apiGet.mockImplementation(async (url: string) => (
      url.startsWith('/api/v1/search/related') ? relatedDocuments : orderDocument()));
    setup('/search?keyword=연관');
    fireEvent.click(await screen.findByRole('button', { name: 'SO-10 연관 연관 문서' }));
    const child = await screen.findByRole('button', { name: /DN-20/ });
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/search/related?docType=SALES_ORDER&id=10');
    expect(screen.getByText('하위 문서')).toBeVisible();
    expect(screen.queryByText('상위 문서')).not.toBeInTheDocument();
    fireEvent.click(child);
    expect(screen.getByTestId('state')).toHaveTextContent('"paramName":"deliveryId","contentId":20');
  });

  it('shows the related document error with retry and the empty state', async () => {
    let fail = true;
    api.apiGet.mockImplementation(async (url: string) => {
      if (!url.startsWith('/api/v1/search/related')) return orderDocument();
      if (fail) throw new Error('연관 조회 실패');
      return { item: { upstream: [], downstream: [], truncated: false } };
    });
    setup('/search?keyword=연관');
    fireEvent.click(await screen.findByRole('button', { name: 'SO-10 연관 연관 문서' }));
    expect(await screen.findByText('연관 조회 실패')).toBeVisible();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('연관 문서가 없습니다.')).toBeVisible();
  });

  it('offers related documents only on linkable business documents', async () => {
    setup('/search?keyword=검색');
    await screen.findByRole('tab', { name: '전체 26' });
    expect(screen.queryByRole('button', { name: /연관 문서$/ })).not.toBeInTheDocument();
  });

  it('restores opened related documents and scroll position after going back', async () => {
    api.apiGet.mockImplementation(async (url: string) => (
      url.startsWith('/api/v1/search/related') ? relatedDocuments : orderDocument()));
    setup('/search?keyword=연관');
    fireEvent.click(await screen.findByRole('button', { name: 'SO-10 연관 연관 문서' }));
    const child = await screen.findByRole('button', { name: /DN-20/ });
    screen.getByRole('region', { name: '통합검색' }).scrollTop = 120;
    fireEvent.click(child);
    expect(screen.getByText('업무 화면')).toBeInTheDocument();

    // 다시 조회가 끝나기 전에도 떠날 때 모습이 바로 보인다.
    api.apiGet.mockImplementation(() => new Promise(() => undefined));
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(screen.getByRole('button', { name: /DN-20/ })).toBeInTheDocument();
    expect(screen.queryByText('검색 중입니다.')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '통합검색' }).scrollTop).toBe(120);
  });

  it('starts collapsed when the same search is submitted again', async () => {
    api.apiGet.mockImplementation(async (url: string) => (
      url.startsWith('/api/v1/search/related') ? relatedDocuments : orderDocument()));
    setup('/search?keyword=연관');
    fireEvent.click(await screen.findByRole('button', { name: 'SO-10 연관 연관 문서' }));
    fireEvent.click(await screen.findByRole('button', { name: /DN-20/ }));
    submit('연관');
    await screen.findByRole('button', { name: 'SO-10 연관 연관 문서' });
    expect(screen.queryByRole('button', { name: /DN-20/ })).not.toBeInTheDocument();
  });

  it('opens a selected result in its existing detail route', async () => {
    setup('/search?keyword=검색');
    fireEvent.click(await screen.findByRole('button', { name: /검색 NOTICE/ }));
    expect(screen.getByTestId('location')).toHaveTextContent('/groupware/community/notice?dashboardPostId=21');
  });
});

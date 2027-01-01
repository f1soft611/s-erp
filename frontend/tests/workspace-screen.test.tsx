import { listRooms } from '../src/pages/groupware/community/workspace/services/workspace.service';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

// 서버 대신 메모리 저장소로 서비스를 대체한다. 방 권한(myLevel)은 서버처럼 구성원 그룹에서 계산한다.
const fake = vi.hoisted(() => ({ me: 'u1', store: null as any, listError: null as unknown }));
const notify = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
const shortLink = vi.hoisted(() => ({ createShortLink: vi.fn() }));

vi.mock('../src/shared/services/shortLink.service', () => ({ createShortLink: shortLink.createShortLink }));

vi.mock('../src/shared/context/notification', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/context/notification')>()),
  useNotification: () => notify,
}));

vi.mock('../src/pages/groupware/community/workspace/data/workspaceUser', () => ({
  getWorkspaceUserId: () => fake.me,
}));

vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', async () => {
  const actual = await vi.importActual<typeof import('../src/pages/groupware/community/workspace/services/workspace.service')>(
    '../src/pages/groupware/community/workspace/services/workspace.service',
  );
  const { USER_NAMES } = await import('./fixtures/workspace');
  const rank: Record<string, number> = { read: 1, write: 2, admin: 3 };
  const isNumeric = (id: string) => /^[0-9]+$/.test(id);
  const levelOf = (room: any) => {
    let best: string | undefined;
    room.groups.forEach((group: any) => {
      if (group.members.some((member: any) => member.userId === fake.me) && (!best || rank[group.level] > rank[best])) best = group.level;
    });
    return best;
  };
  let seq = 5000;
  const findPost = (postId: string) => fake.store.posts.find((post: any) => post.id === postId);
  const findComment = (comments: any[], id: string): any => {
    for (const comment of comments) {
      if (comment.id === id) return comment;
      const nested = findComment(comment.replies, id);
      if (nested) return nested;
    }
    return undefined;
  };
  return {
    ...actual,
    fetchCurrentMember: vi.fn().mockResolvedValue(null),
    fetchFavorites: vi.fn().mockResolvedValue([]),
    fetchUnread: vi.fn().mockResolvedValue([]),
    markRoomRead: vi.fn().mockResolvedValue(undefined),
    setFavorite: vi.fn().mockResolvedValue(undefined),
    deleteRoom: vi.fn(async (roomId: string) => {
      fake.store.rooms = fake.store.rooms.filter((room: any) => room.id !== roomId);
    }),
    listRooms: vi.fn(async () => {
      if (fake.listError) throw fake.listError;
      return fake.store.rooms.flatMap((room: any) => {
        const myLevel = levelOf(room);
        return myLevel ? [{ ...structuredClone(room), myLevel }] : [];
      });
    }),
    saveRoom: vi.fn(async (room: any) => {
      const saved = { ...structuredClone(room), id: isNumeric(room.id) ? room.id : String((seq += 1)) };
      saved.columns = saved.columns.map((column: any) => ({ ...column, id: isNumeric(column.id) ? column.id : String((seq += 1)) }));
      const index = fake.store.rooms.findIndex((item: any) => item.id === saved.id);
      if (index >= 0) fake.store.rooms[index] = saved;
      else fake.store.rooms.push(saved);
      return saved;
    }),
    // 서버처럼 최신순으로 자르고, 커서는 건너뛴 개수로 흉내 낸다.
    listFieldGroups: vi.fn(async (roomId: string) => [
      { value: 'a', label: '정기', totalCount: fake.store.posts.filter((post: any) => post.roomId === roomId && post.values?.f1 === 'a').length },
      { value: 'b', label: '수시', totalCount: 0 },
      { value: '', label: '미지정', totalCount: fake.store.posts.filter((post: any) => post.roomId === roomId && !post.values?.f1).length },
    ]),
    fetchSheet: vi.fn(async (roomId: string) => {
      const items = fake.store.posts.filter((post: any) => post.roomId === roomId);
      return { items: structuredClone(items), total: items.length };
    }),
    saveSheet: vi.fn().mockResolvedValue(undefined),
    roomChartSource: () => ({
      fetch: async () => ({ saved: false, items: [{ groupColumnId: 1, measure: 'COUNT', sumColumnId: null, type: 'BAR', data: [{ key: 'A', label: 'A', value: 2 }] }] }),
      save: async () => {},
      reset: async () => {},
    }),
    importSheet: vi.fn().mockResolvedValue(1),
    fetchGantt: vi.fn(async () => ({
      items: [{ postId: '1001', title: '견적 문의 - A사', columnId: null, startDate: '2000-01-01', endDate: '2099-12-31', progress: '40',
        assigneeName: '김담당', assigneePosition: '과장', assigneeImage: null }],
      undated: 2, truncated: false,
    })),
    updateValues: vi.fn(async (postId: string, values: Record<string, unknown>) => {
      findPost(postId).values = { ...findPost(postId).values, ...values };
    }),
    listPosts: vi.fn(async (roomId: string, query: { size?: number; cursor?: string | null; columnId?: string | null; group?: { value: string } } = {}) => {
      const size = query.size ?? 20;
      const start = query.cursor ? Number(query.cursor) : 0;
      const all = structuredClone(
        fake.store.posts.filter((post: any) => post.roomId === roomId && (!query.columnId || post.columnId === query.columnId)
          && (!query.group || String(post.values?.f1 ?? '') === query.group.value)),
      ).sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt));
      return {
        items: all.slice(start, start + size),
        nextCursor: start + size < all.length ? String(start + size) : null,
        totalCount: all.length,
        columnCounts: [],
      };
    }),
    // 알림에서 글 상세를 열 때 쓰는 위치 조회와 단건 조회(서버처럼 없으면 오류).
    locateComment: vi.fn(async (commentId: string) => {
      const post = fake.store.posts.find((item: any) => findComment(item.comments, commentId));
      if (!post) throw new Error('댓글을 찾을 수 없습니다.');
      return { roomId: post.roomId, postId: post.id };
    }),
    getPost: vi.fn(async (postId: string) => {
      const post = findPost(postId);
      if (!post) throw new Error('글을 찾을 수 없습니다.');
      return structuredClone(post);
    }),
    createPost: vi.fn(async (input: any) => {
      const room = fake.store.rooms.find((item: any) => item.id === input.roomId);
      const post = {
        id: String((seq += 1)),
        roomId: input.roomId,
        title: input.title,
        body: input.body,
        authorId: fake.me,
        authorName: USER_NAMES[fake.me],
        createdAt: new Date().toISOString(),
        columnId: room.columns.length === 0 ? null : input.columnId ?? room.columns[0].id,
        attachments: [],
        comments: [],
      };
      fake.store.posts.push(post);
      return post;
    }),
    movePost: vi.fn(async (postId: string, columnId: string | null) => {
      findPost(postId).columnId = columnId;
    }),
    updateComment: vi.fn(async (postId: string, commentId: string, body: string) => {
      findComment(findPost(postId).comments, commentId).body = body;
    }),
    deleteComment: vi.fn(async (postId: string, commentId: string) => {
      findComment(findPost(postId).comments, commentId).deleted = true;
    }),
    addComment: vi.fn(async (postId: string, parentId: string | null, body: string) => {
      const post = findPost(postId);
      const comment = { id: String((seq += 1)), authorId: fake.me, authorName: USER_NAMES[fake.me], body, createdAt: new Date().toISOString(), replies: [] };
      if (parentId) findComment(post.comments, parentId).replies.push(comment);
      else post.comments.push(comment);
      return comment;
    }),
  };
});

// 서식 에디터와 공통 댓글 컴포넌트는 jsdom에서 불안정하므로 이 화면 테스트에서는 대체 구현을 쓴다.
// 두 컴포넌트의 실제 동작은 브라우저 검증에서 확인한다.
vi.mock('../src/shared/components/rich-text-editor/RichTextEditor', async () => {
  const React = await import('react');
  return {
    RichTextEditor: ({ onEditorReady, onContentChange, ariaLabel }: Record<string, any>) => {
      const [value, setValue] = React.useState('');
      const editor = React.useMemo(() => ({ value: '' }), []);
      const api = {
        getHTML: () => (editor.value ? `<p>${editor.value}</p>` : '<p></p>'),
        get isEmpty() {
          return editor.value === '';
        },
        commands: {},
      };
      React.useEffect(() => {
        onEditorReady?.(api);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return (
        <textarea
          aria-label={ariaLabel ?? '본문'}
          value={value}
          onChange={(event) => {
            editor.value = event.target.value;
            setValue(event.target.value);
            onContentChange?.(api);
          }}
        />
      );
    },
    RichTextEditorToolbar: () => null,
  };
});

vi.mock('../src/shared/components/feed/CommentThread', () => ({
  CommentThread: (props: Record<string, any>) => (
    <div data-testid="comment-thread-stub">
      {(props.comments as Array<{ id: string; content: string }>).map((comment) => (
        <p key={comment.id}>{comment.content.replace(/<[^>]+>/g, '')}</p>
      ))}
      {props.comments.length > 0 ? (
        <>
          <button type="button" onClick={() => void props.onEditComment(props.comments[0].id, '<p>수정한 댓글</p>', [])}>
            댓글 수정 대체 버튼
          </button>
          <button type="button" onClick={() => void props.onDeleteComment(props.comments[0].id)}>
            댓글 삭제 대체 버튼
          </button>
        </>
      ) : null}
      {props.showComposer ? (
        <button type="button" onClick={() => void props.onSubmitComment('<p>상세 창 댓글</p>', [])}>
          댓글 등록 대체 버튼
        </button>
      ) : null}
    </div>
  ),
}));

import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';
import { pageContentMap } from '../src/pages/dashboard/services/dashboardData';
import type { MenuPermission, ModuleItem } from '../src/pages/dashboard/types/dashboard';
import { ApiNetworkError } from '../src/shared/services/apiErrors';
import { createFixtureStore } from './fixtures/workspace';

beforeAll(() => preloadDashboardPages(), 60_000);
// 전체 테스트를 병렬로 돌릴 때 느려지는 환경을 고려해 화면 테스트 제한 시간을 늘린다.
vi.setConfig({ testTimeout: 20_000 });

const moduleItem: ModuleItem = { id: 'groupware', name: '그룹웨어', icon: null, tree: [], menus: [] };
const fullPermissions: MenuPermission = { read: true, create: true, update: true, delete: true, excel: true };

let currentPermissions: MenuPermission = fullPermissions;

const renderWorkspace = (
  permissions: MenuPermission = fullPermissions,
  user = fake.me,
  entry: string | { pathname: string; state: unknown } = '/',
) => {
  fake.me = user;
  currentPermissions = permissions;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
  );
  return render(
    <DashboardContent
      selectedModule={moduleItem}
      currentMenuName="Works"
      currentPageKey="workspace"
      breadcrumbItems={['그룹웨어', 'Works']}
      content={pageContentMap.workspace}
      selectedMenuPermissions={permissions}
      isTenantAdmin
    />,
    { wrapper },
  );
};

// 서버 연동 후에는 화면에서 사용자를 바꿀 수 없다. 다른 사용자로 다시 로그인한 것처럼 새로 그린다.
const switchUser = (userId: string) => {
  cleanup();
  renderWorkspace(currentPermissions, userId);
};

const openRoom = async () => {
  await screen.findByRole('button', { name: '영업팀 협업' });
  await screen.findByRole('heading', { level: 3, name: /요청/ });
};

const columnOf = (name: RegExp) =>
  screen.getByRole('heading', { level: 3, name }).closest('[data-column-id]') as HTMLElement;

const chooseView = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }));

describe('Workspace page', () => {
  beforeEach(() => {
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u1';
    fake.listError = null;
    notify.showSuccess.mockClear();
    notify.showError.mockClear();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('is registered with a title and opens the first room as a kanban board', async () => {
    expect(pageContentMap.workspace?.title).toBe('Works');
    renderWorkspace();
    await openRoom();
    expect(within(columnOf(/요청/)).getByText('견적 문의 - A사')).toBeTruthy();
    expect(screen.getByRole('button', { name: '칸반형 보기' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('puts the new-post button in the page header and offers kanban, feed, list and file views', async () => {
    renderWorkspace();
    await openRoom();
    expect(screen.getByRole('button', { name: '새 글' })).toBeTruthy();
    ['칸반형 보기', '피드형 보기', '리스트형 보기', '파일형 보기'].forEach((label) => {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    });
    // 문서작성 화면의 우측 요약 패널에 해당하는 방 정보 패널은 두지 않는다.
    expect(screen.queryByText('방 정보')).toBeNull();
  });

  it('상태가 없는 방에는 칸반 보기를 두지 않는다', async () => {
    fake.store.rooms[0].columns = [];
    renderWorkspace();
    // 상태 칸이 없으므로 방 이름이 보일 때까지만 기다린다.
    expect(await screen.findByRole('button', { name: '피드형 보기' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '칸반형 보기' })).toBeNull();
  });

  it('shows the room list and the table list together in the left menu', async () => {
    renderWorkspace();
    await openRoom();
    const menu = screen.getByRole('complementary', { name: 'Works 메뉴' });
    expect(screen.queryByTestId('view-mode-right-slot')).toBeNull();
    // 목록은 페이지 콘텐츠 영역 안의 왼쪽에 둔다(제목·버튼 줄 아래).
    expect(screen.getByTestId('workspace-page').contains(menu)).toBe(true);
    expect(screen.queryByLabelText('사용자 전환')).toBeNull();
    // 만들기 버튼 아래의 한 목록(전체)에 방을 둔다.
    const createButton = within(menu).getByRole('button', { name: '새로 만들기' });
    const allTitle = within(menu).getByRole('button', { name: '전체' });
    const roomButton = within(menu).getByRole('button', { name: '영업팀 협업' });
    const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(createButton, allTitle)).toBe(true);
    expect(before(allTitle, roomButton)).toBe(true);
    expect(within(menu).queryByRole('button', { name: '방 만들기' })).toBeNull();
  });

  it('filters rooms by the menu search box', async () => {
    renderWorkspace(fullPermissions, 'u4');
    await openRoom();
    const menu = screen.getByRole('complementary', { name: 'Works 메뉴' });
    const search = within(menu).getByRole('textbox', { name: '목록 검색' });
    fireEvent.change(search, { target: { value: ' 자유 ' } });
    expect(within(menu).getByRole('button', { name: '전사 자유게시' })).toBeTruthy();
    expect(within(menu).queryByRole('button', { name: '영업팀 협업' })).toBeNull();
    fireEvent.change(search, { target: { value: '' } });
    expect(within(menu).getByRole('button', { name: '영업팀 협업' })).toBeTruthy();
  });

  it('새로 만들기는 메뉴 없이 방 만들기 창을 연다', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '새로 만들기' }));
    expect(await screen.findByRole('dialog', { name: '방 만들기' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: '업무 표' })).toBeNull();
  });

  it('switches rooms from the left menu', async () => {
    renderWorkspace(fullPermissions, 'u4');
    await openRoom();
    const menu = screen.getByRole('complementary', { name: 'Works 메뉴' });
    fireEvent.click(await within(menu).findByRole('button', { name: '전사 자유게시' }));
    chooseView('피드형 보기');
    expect(await screen.findByText('점심 메뉴 추천 받습니다')).toBeTruthy();
  });

  it('keeps the post count, filter icon and column settings together on the left, away from the view buttons', async () => {
    renderWorkspace();
    await openRoom();
    expect(screen.getByText(/글 3건/)).toBeTruthy();
    // 내가 쓴 글·검색은 필터 아이콘을 누르기 전에는 보이지 않는다.
    expect(screen.queryByRole('checkbox', { name: '내가 쓴 글' })).toBeNull();
    const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const count = screen.getByText(/글 3건/);
    const filter = screen.getByRole('button', { name: '글 필터' });
    const columns = screen.getByRole('button', { name: '컬럼 설정' });
    const toggleGroup = screen.getByRole('group', { name: '글 보기 방식' });
    expect(before(count, filter)).toBe(true);
    expect(before(filter, columns)).toBe(true);
    // 왼쪽 그룹(글 N건과 같은 묶음) 안에 있고, 보기 전환 버튼 묶음 안에는 없다.
    expect(count.parentElement?.contains(columns)).toBe(true);
    expect(count.parentElement?.contains(filter)).toBe(true);
    expect(toggleGroup.contains(columns)).toBe(false);
  });

  it('filters to my posts from the filter menu and shows a removable chip', async () => {
    renderWorkspace(fullPermissions, 'u2');
    await openRoom();
    await waitFor(() => expect(screen.getByRole('button', { name: '글 필터' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '글 필터' }));
    fireEvent.click(screen.getByRole('checkbox', { name: '내가 쓴 글' }));
    await waitFor(() => expect(screen.getByText(/글 2건/)).toBeTruthy());
    fireEvent.click(screen.getByTestId('filter-delete-icon-mine'));
    await waitFor(() => expect(screen.getByText(/글 3건/)).toBeTruthy());
  });

  it('shows posts as shared feed cards in the feed view', async () => {
    renderWorkspace();
    await openRoom();
    chooseView('피드형 보기');
    const cards = await screen.findAllByTestId('workspace-feed-card');
    expect(cards.length).toBe(3);
    expect(within(cards[0]).getByText('계약서 검토')).toBeTruthy();
    expect(document.querySelector('[data-column-id]')).toBeNull();
  });

  it('shows rows with status and comment badges in the list view and opens the detail panel on click', async () => {
    renderWorkspace();
    await openRoom();
    chooseView('리스트형 보기');
    const list = await screen.findByRole('region', { name: '리스트형 글 목록' });
    expect(within(list).getByText('계약서 검토')).toBeTruthy();
    expect(within(list).getAllByText('진행중').length).toBeGreaterThan(0);
    expect(within(list).getByText('댓글 2')).toBeTruthy();
    fireEvent.click(within(list).getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('계약서 검토')).toBeTruthy();
    expect(within(panel).getByText('2차 초안을 올립니다. 3조 수정 부분 확인 부탁드립니다.')).toBeTruthy();
    // 상세는 피드와 완전히 같은 카드(아바타·작성자·날짜·상태 배지·제목)로 그린다.
    const card = within(panel).getByTestId('workspace-feed-card');
    expect(within(card).getByText('박지훈')).toBeTruthy();
    expect(within(card).getByText('진행중')).toBeTruthy();
    expect(within(card).getByRole('heading', { name: '계약서 검토' })).toBeTruthy();
  });

  it('opens the same right-side detail panel when a kanban card is clicked and closes it again', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('3조 확인했습니다. 단가 문구만 조정이 필요합니다.')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: '상세 닫기' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '글 상세' })).toBeNull());
  });

  it('shows the document number at the top of the post detail panel only when the post has one', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    let panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('문서번호: WS-20261126-0001')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: '상세 닫기' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '글 상세' })).toBeNull());
    fireEvent.click(screen.getByText('샘플 발송'));
    panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).queryByText(/문서번호/)).toBeNull();
  });

  it('opens the post detail from a shared workspace post link', async () => {
    renderWorkspace(fullPermissions, fake.me, {
      pathname: '/',
      state: { shortLinkDetail: { contentType: 'WORKSPACE_POST', contentId: 1002, paramName: 'workspacePostId' } },
    });
    const panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('문서번호: WS-20261126-0001')).toBeTruthy();
    expect(within(panel).getByRole('heading', { name: '계약서 검토' })).toBeTruthy();
  });

  it.each([
    ['read', 'u4'],
    ['write', 'u2'],
  ])('copies the post link from the more menu for a %s member and toasts success', async (_level, user) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    shortLink.createShortLink.mockResolvedValue('http://localhost/s/AAAAAAAAAAAAAAAAAAAAAA');
    renderWorkspace(fullPermissions, user);
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    notify.showSuccess.mockClear();
    fireEvent.click(within(panel).getByRole('button', { name: '글 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '문서 공유하기' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('http://localhost/s/AAAAAAAAAAAAAAAAAAAAAA'));
    expect(shortLink.createShortLink).toHaveBeenCalledWith('WORKSPACE_POST', 1002);
    expect(notify.showSuccess).toHaveBeenCalledWith('문서 링크가 복사되었습니다.');
  });

  it('offers the share link on a card in the feed view', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    shortLink.createShortLink.mockResolvedValue('http://localhost/s/AAAAAAAAAAAAAAAAAAAAAA');
    renderWorkspace();
    await openRoom();
    fireEvent.click(await screen.findByRole('button', { name: '피드형 보기' }));
    fireEvent.click((await screen.findAllByRole('button', { name: '글 더보기' }))[0]);
    fireEvent.click(await screen.findByRole('menuitem', { name: '문서 공유하기' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
  });

  it('shows an error when the share link cannot be created', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn() }, configurable: true });
    shortLink.createShortLink.mockRejectedValue(new Error('denied'));
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    notify.showError.mockClear();
    fireEvent.click(within(panel).getByRole('button', { name: '글 더보기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '문서 공유하기' }));
    await waitFor(() => expect(notify.showError).toHaveBeenCalled());
  });

  it('shows a success toast when a comment is edited or deleted', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    notify.showSuccess.mockClear();
    fireEvent.click(within(panel).getByRole('button', { name: '댓글 수정 대체 버튼' }));
    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalledWith('댓글을 수정했습니다.'));
    fireEvent.click(within(panel).getByRole('button', { name: '댓글 삭제 대체 버튼' }));
    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalledWith('댓글을 삭제했습니다.'));
    expect(notify.showError).not.toHaveBeenCalled();
  });

  it('adds a comment from the detail panel through the shared comment thread', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByText('계약서 검토'));
    const panel = await screen.findByRole('region', { name: '글 상세' });
    fireEvent.click(within(panel).getByRole('button', { name: '댓글 등록 대체 버튼' }));
    expect(await within(panel).findByText('상세 창 댓글')).toBeTruthy();
  });

  it('lists every attachment of the room in the file view', async () => {
    renderWorkspace();
    await openRoom();
    chooseView('파일형 보기');
    expect(await screen.findByText('A사_견적요청.xlsx')).toBeTruthy();
    expect(screen.getByText('계약서_v2.pdf')).toBeTruthy();
  });

  it('shows a moved card in the same column to every user', async () => {
    renderWorkspace();
    await openRoom();
    const card = screen.getByText('견적 문의 - A사').closest('[data-post-id]') as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: '카드 더보기' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '진행중' }));
    await waitFor(() => expect(within(columnOf(/진행중/)).getByText('견적 문의 - A사')).toBeTruthy());
    switchUser('u4');
    await openRoom();
    await waitFor(() => expect(within(columnOf(/진행중/)).getByText('견적 문의 - A사')).toBeTruthy());
  });

  it('gives a read-only user no write or settings controls', async () => {
    renderWorkspace();
    await openRoom();
    expect(screen.getByRole('button', { name: '방 설정' })).toBeTruthy();
    switchUser('u4');
    await openRoom();
    await waitFor(() => expect(screen.queryByRole('button', { name: '새 글' })).toBeNull());
    expect(screen.queryByRole('button', { name: '카드 더보기' })).toBeNull();
    expect(screen.queryByRole('button', { name: '방 설정' })).toBeNull();
  });

  it('removes the room from the screen after the admin deletes it', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    fireEvent.click(await screen.findByRole('button', { name: '방 삭제' }));
    fireEvent.change(screen.getByLabelText('방 이름 확인'), { target: { value: '영업팀 협업' } });
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: '영업팀 협업', hidden: true })).toBeNull(), { timeout: 5000 });
    expect(screen.queryByRole('heading', { level: 2, name: '영업팀 협업', hidden: true })).toBeNull();
  });

  it('closes the settings right away even while the room list is still reloading', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    fireEvent.click(await screen.findByRole('button', { name: '방 삭제' }));
    fireEvent.change(screen.getByLabelText('방 이름 확인'), { target: { value: '영업팀 협업' } });
    vi.mocked(listRooms).mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 5000 });
  });

  it('lets a writer without admin rights post but not open room settings', async () => {
    renderWorkspace(fullPermissions, 'u2');
    await openRoom();
    await waitFor(() => expect(screen.queryByRole('button', { name: '방 설정' })).toBeNull());
    fireEvent.click(await screen.findByRole('button', { name: '새 글' }));
    fireEvent.change(await screen.findByLabelText('제목'), { target: { value: '화면 테스트 글' } });
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    await waitFor(() => expect(within(columnOf(/요청/)).getByText('화면 테스트 글')).toBeTruthy());
  });

  it('keeps column visibility per user', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '컬럼 설정' }));
    fireEvent.click(screen.getByRole('checkbox', { name: '완료 표시' }));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: /완료/ })).toBeNull());
    switchUser('u2');
    expect(await screen.findByRole('heading', { level: 3, name: /완료/ })).toBeTruthy();
    switchUser('u1');
    await openRoom();
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: /완료/ })).toBeNull());
  });

  it('paints kanban columns with the room color and lets each user override it personally', async () => {
    renderWorkspace();
    await openRoom();
    // 설정 창이 닫히는 동안 뒤 화면이 aria-hidden일 수 있어 역할 대신 data 속성으로 컬럼을 찾는다.
    const requestColumnColor = () => document.querySelector('[data-column-id="11"]')?.getAttribute('data-column-color');
    // 방 설정에서 관리자가 컬럼 색을 정한다.
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    fireEvent.click(await screen.findByRole('tab', { name: /^상태/ }));
    fireEvent.click(screen.getByRole('button', { name: '상태 1 색상' }));
    fireEvent.click(screen.getByRole('button', { name: '색상 #ef4444' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(requestColumnColor()).toBe('#ef4444'));
    // 사용자별 컬럼 설정에서 같은 컬럼 색을 바꾸면 그 사용자 화면만 바뀐다.
    fireEvent.click(await screen.findByRole('button', { name: '컬럼 설정', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: '요청 색상' }));
    fireEvent.click(screen.getByRole('button', { name: '색상 #3b82f6' }));
    await waitFor(() => expect(requestColumnColor()).toBe('#3b82f6'));
    switchUser('u2');
    await openRoom();
    await waitFor(() => expect(requestColumnColor()).toBe('#ef4444'));
    switchUser('u1');
    await openRoom();
    await waitFor(() => expect(requestColumnColor()).toBe('#3b82f6'));
  });

  it('lets the room level decide writing and room settings even when the menu is read-only', async () => {
    renderWorkspace({ read: true, create: false, update: false, delete: false, excel: false });
    await openRoom();
    expect(screen.getByRole('button', { name: '새 글' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '방 설정' })).toBeTruthy();
    // 방 만들기는 메뉴 create 권한이 필요하다.
    expect(screen.queryByRole('button', { name: '새로 만들기' })).toBeNull();
  });

  it('explains when the user belongs to no room', async () => {
    renderWorkspace(fullPermissions, 'u5');
    expect(await screen.findByText('참여 중인 협업방이 없습니다.')).toBeTruthy();
    // 방이 없어도 좌측 패널에서 새 방을 만들 수 있다.
    expect(screen.getByRole('button', { name: '새로 만들기' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '새 글' })).toBeNull();
  });

  it('warns and shows no rooms when the menu read permission is missing', async () => {
    renderWorkspace({ ...fullPermissions, read: false });
    expect(await screen.findByText('조회 권한이 없어 Works를 볼 수 없습니다.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '영업팀 협업' })).toBeNull();
  });

  it('opens room settings for an admin and saves a renamed room', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    fireEvent.change(await screen.findByLabelText('방 이름'), { target: { value: '영업 2팀 협업' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    // 설정 창이 닫히는 동안 뒤 화면이 aria-hidden일 수 있어 hidden을 포함해 조회한다.
    expect(await screen.findByRole('button', { name: '영업 2팀 협업', hidden: true }, { timeout: 5000 })).toBeTruthy();
  });

  it('shows the page load error with a retry button when the first room load cannot reach the server', async () => {
    fake.listError = new ApiNetworkError();
    renderWorkspace();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('서버에 연결하지 못했습니다.');
    // 다른 페이지처럼 본문 전체를 덮고, 좌측 목록도 남기지 않는다.
    expect(screen.queryByRole('complementary', { name: 'Works 메뉴' })).toBeNull();
    expect(screen.queryByRole('button', { name: '새 글' })).toBeNull();
    fake.listError = null;
    notify.showSuccess.mockClear();
    notify.showError.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Works 다시 불러오기' }));
    await openRoom();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shares a saved room with every member: a room renamed by an admin is seen by a writer', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    fireEvent.change(await screen.findByLabelText('방 이름'), { target: { value: '영업 3팀 협업' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByRole('button', { name: '영업 3팀 협업', hidden: true }, { timeout: 5000 })).toBeTruthy();
    switchUser('u2');
    expect(await screen.findByRole('button', { name: '영업 3팀 협업' })).toBeTruthy();
  });

  const addPosts = (roomId: string, columnId: string | null, count: number, prefix: string) => {
    for (let index = 0; index < count; index += 1) {
      fake.store.posts.push({
        id: `${prefix}${index}`,
        roomId,
        title: `${prefix} ${index}`,
        body: '<p>본문</p>',
        authorId: 'u2',
        authorName: '이서연',
        createdAt: `2026-10-01T10:${String(index).padStart(2, '0')}:00`,
        columnId,
        attachments: [],
        comments: [],
      });
    }
  };

  it('pages a kanban column by 20 posts with the server total in its header', async () => {
    addPosts('1', '11', 30, '요청대량');
    renderWorkspace();
    await openRoom();
    const column = () => columnOf(/요청/);
    const existingInColumn = fake.store.posts.filter((post: any) => post.columnId === '11' && !String(post.id).startsWith('요청대량')).length;
    expect(within(column()).getAllByText(/^요청대량 /)).toHaveLength(20 - existingInColumn);
    // 헤더 건수는 불러온 수가 아니라 서버 전체 건수다.
    expect(column().querySelector('h3')?.textContent?.replace(/\s+/g, '')).toBe(`요청${fake.store.posts.filter((post: any) => post.columnId === '11').length}`);
    fireEvent.click(within(column()).getByRole('button', { name: '요청 컬럼 글 더 보기' }));
    await waitFor(() => expect(within(column()).getAllByText(/^요청대량 /)).toHaveLength(30));
    // 다른 컬럼은 그대로 한 번만 조회한다.
    const calls = (await import('../src/pages/groupware/community/workspace/services/workspace.service')).listPosts as any;
    expect(calls.mock.calls.filter(([, query]: any[]) => query?.columnId === '12' && query?.cursor).length).toBe(0);
  });

  it('loads the next 20 posts of the feed when the end of the list is reached', async () => {
    addPosts('2', null, 45, '피드대량');
    const observers: Array<{ callback: (entries: Array<{ isIntersecting: boolean }>) => void }> = [];
    class FakeObserver {
      callback: (entries: Array<{ isIntersecting: boolean }>) => void;
      constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void, options?: { rootMargin?: string }) {
        this.callback = callback;
        // 글 카드의 읽음 관찰자는 빼고 목록 끝 관찰자만 모은다.
        if (!options?.rootMargin?.includes('-25%')) observers.push(this);
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    try {
      renderWorkspace(fullPermissions, 'u2');
      fireEvent.click(await screen.findByRole('button', { name: '설계도면 공유' }));
      await waitFor(() => expect(screen.getAllByText(/^피드대량 /).length).toBeGreaterThan(0));
      // 방 전체 최신순 20건만 먼저 보인다(기존 글이 더 최신이라 대량 글은 나머지 자리만 채운다).
      const existing = fake.store.posts.filter((post: any) => post.roomId === '2' && !String(post.id).startsWith('피드대량')).length;
      expect(screen.getAllByText(/^피드대량 /)).toHaveLength(20 - existing);
// 상단 글 수는 불러온 20건이 아니라 서버 전체 건수다.      expect(screen.getByText(new RegExp('글 ' + (existing + fake.store.posts.filter((post: any) => String(post.id).startsWith('피드대량')).length) + '건'))).toBeTruthy();
      const { act } = await import('@testing-library/react');
      await waitFor(() => expect(observers.length).toBeGreaterThan(0));
      await act(async () => {
        observers[observers.length - 1].callback([{ isIntersecting: true }]);
      });
      await waitFor(() => expect(screen.getAllByText(/^피드대량 /)).toHaveLength(40 - existing));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  const rerenderWorkspace = (view: ReturnType<typeof renderWorkspace>) =>
    view.rerender(
      <DashboardContent
        selectedModule={moduleItem}
        currentMenuName="Works"
        currentPageKey="workspace"
        breadcrumbItems={['그룹웨어', 'Works']}
        content={pageContentMap.workspace}
        selectedMenuPermissions={fullPermissions}
        isTenantAdmin
      />,
    );

  it('opens the detail panel of the commented post from a notification link, even outside the first 20', async () => {
    // 요청 컬럼 글이 더 최신으로 25건 쌓여 알림의 글(1001)이 첫 20건 밖에 있다.
    for (let i = 0; i < 25; i += 1) {
      fake.store.posts.push({
        id: String(7000 + i), roomId: '1', title: `최신 글 ${i}`, body: '<p>본문</p>', authorId: 'u2', authorName: '이서연',
        createdAt: `2026-11-30T09:${String(i).padStart(2, '0')}:00`, columnId: '11', attachments: [], comments: [],
      });
    }
    window.history.replaceState({}, '', '/?roomId=1&commentId=9001');
    try {
      renderWorkspace(fullPermissions, 'u2');
      const panel = await screen.findByRole('region', { name: '글 상세' });
      expect(within(panel).getByText('견적 문의 - A사')).toBeTruthy();
      expect(within(panel).getByText('지난달 단가표 기준으로 산출해 보겠습니다.')).toBeTruthy();
      // 첫 20건 밖의 글이라 목록 카드는 없고 상세 패널에만 한 번 보인다.
      expect(screen.getAllByText('견적 문의 - A사')).toHaveLength(1);
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });

  it('opens the commented post from router state without an id in the address', async () => {
    renderWorkspace(fullPermissions, 'u2', {
      pathname: '/groupware/community/workspace',
      state: { workspaceTarget: { roomId: '1', commentId: '9001' } },
    });
    const panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('견적 문의 - A사')).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('tells the user and keeps the room open when the notified comment cannot be opened', async () => {
    notify.showError.mockClear();
    window.history.replaceState({}, '', '/?roomId=1&commentId=9999');
    try {
      renderWorkspace(fullPermissions, 'u2');
      await openRoom();
      await waitFor(() => expect(notify.showError).toHaveBeenCalledWith('댓글을 찾을 수 없습니다.'));
      expect(screen.queryByRole('region', { name: '글 상세' })).toBeNull();
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });

  it('opens the post when a notification changes ?commentId= while the page stays open', async () => {
    window.history.replaceState({}, '', '/?roomId=1');
    const view = renderWorkspace(fullPermissions, 'u2');
    await openRoom();
    expect(screen.queryByRole('region', { name: '글 상세' })).toBeNull();
    window.history.pushState({}, '', '/?roomId=1&commentId=9001');
    rerenderWorkspace(view);
    const panel = await screen.findByRole('region', { name: '글 상세' });
    expect(within(panel).getByText('견적 문의 - A사')).toBeTruthy();
    window.history.replaceState({}, '', '/');
  });

  it('selects another room when the notification link changes ?roomId= while the page stays open', async () => {
    window.history.replaceState({}, '', '/?roomId=1');
    const view = renderWorkspace(fullPermissions, 'u2');
    await openRoom();
    window.history.pushState({}, '', '/?roomId=2');
    view.rerender(
      <DashboardContent
        selectedModule={moduleItem}
        currentMenuName="Works"
        currentPageKey="workspace"
        breadcrumbItems={['그룹웨어', 'Works']}
        content={pageContentMap.workspace}
        selectedMenuPermissions={fullPermissions}
        isTenantAdmin
      />,
    );
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: /요청/ })).toBeNull());
    window.history.replaceState({}, '', '/');
  });
});

describe('Works 좁은 화면 메뉴', () => {
  // 화면 회전을 흉내 낼 수 있게 폭 판정을 바꾸고 구독자에게 알린다.
  let narrow = true;
  const listeners = new Set<() => void>();
  const rotate = (next: boolean) => act(() => {
    narrow = next;
    listeners.forEach((listener) => listener());
  });
  beforeEach(() => {
    narrow = true;
    listeners.clear();
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u4';
    fake.listError = null;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return narrow && query.includes('max-width:899.95px');
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const menuButton = (current: string) => screen.findByRole('button', { name: `Works 메뉴 열기 (현재: ${current})` });
  const openMenu = async (current = '영업팀 협업') => {
    fireEvent.click(await menuButton(current));
    return screen.findByRole('complementary', { name: 'Works 메뉴' });
  };
  const menuClosed = () => waitFor(() => expect(screen.queryByRole('complementary', { name: 'Works 메뉴' })).toBeNull());

  it('shows a menu button instead of the side menu', async () => {
    renderWorkspace(fullPermissions, 'u4');
    expect(await menuButton('영업팀 협업')).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Works 메뉴' })).toBeNull();
  });

  it('closes the drawer after picking a room', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    fireEvent.click(await within(menu).findByRole('button', { name: '전사 자유게시' }));
    await menuClosed();
    expect(await menuButton('전사 자유게시')).toBeTruthy();
  });

  it('closes the drawer after picking a room and names it', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    fireEvent.click(await within(menu).findByRole('button', { name: '전사 자유게시' }));
    await menuClosed();
    expect(await menuButton('전사 자유게시')).toBeTruthy();
  });

  it('closes the drawer before the create dialog', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: '새로 만들기' }));
    expect(await screen.findByRole('dialog', { name: '방 만들기' })).toBeTruthy();
    await menuClosed();
  });

  it('keeps the search keyword when reopened', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    const search = within(menu).getByRole('textbox', { name: '목록 검색' });
    fireEvent.change(search, { target: { value: '자유' } });
    fireEvent.keyDown(search, { key: 'Escape' });
    await menuClosed();
    const reopened = await openMenu();
    expect((within(reopened).getByRole('textbox', { name: '목록 검색' }) as HTMLInputElement).value).toBe('자유');
  });

  it('does not reopen the drawer after rotating to wide and back', async () => {
    renderWorkspace(fullPermissions, 'u4');
    await openMenu();
    await rotate(false);
    await rotate(true);
    await menuClosed();
  });

  it('points a user with no rooms at the menu button', async () => {
    fake.store.rooms = [];
    renderWorkspace(fullPermissions, 'u4');
    expect(await screen.findByText(/위 메뉴 버튼을 눌러 '새로 만들기'/)).toBeTruthy();
  });

  it('names the drawer for screen readers', async () => {
    renderWorkspace(fullPermissions, 'u4');
    await openMenu();
    expect(screen.getByRole('dialog', { name: 'Works 메뉴' })).toBeTruthy();
  });

  it('shows no menu button without read permission', async () => {
    renderWorkspace({ ...fullPermissions, read: false }, 'u4');
    expect(await screen.findByText('조회 권한이 없어 Works를 볼 수 없습니다.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Works 메뉴 열기/ })).toBeNull();
  });
});

describe('칸반 묶음 기준', () => {
  beforeEach(() => {
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u1';
    fake.listError = null;
    const room = fake.store.rooms[0];
    room.fields = [{
      key: 'f1', columnId: 1, name: '구분', type: 'SELECT', required: false, bulkEdit: false, autoFromKey: '',
      options: [{ id: 'a', name: '정기' }, { id: 'b', name: '수시' }],
    }];
    fake.store.posts.find((post: any) => post.id === '1001').values = { f1: 'a' };
  });

  const groupBy = async (name: string) => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '컬럼 설정' }));
    fireEvent.click(within(screen.getByRole('group', { name: '칸반 묶음 기준' })).getByRole('button', { name }));
    fireEvent.keyDown(screen.getByRole('presentation'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('presentation')).toBeNull());
    await screen.findByRole('heading', { level: 3, name: /정기/ });
  };

  it('항목 값별 칸으로 나누고 끌어 놓으면 항목 값을 바꾼다. 선택은 기억한다', async () => {
    await groupBy('구분');
    await waitFor(() => expect(within(columnOf(/정기/)).getByText('견적 문의 - A사')).toBeTruthy());
    expect(screen.queryByRole('heading', { level: 3, name: /요청/ })).toBeNull();
    expect(columnOf(/정기/).getAttribute('data-column-color')).toBeNull();

    const dataTransfer = { setData: vi.fn(), getData: () => '1001', effectAllowed: '', dropEffect: '' };
    fireEvent.drop(columnOf(/수시/), { dataTransfer });
    await waitFor(() => expect(within(columnOf(/수시/)).getByText('견적 문의 - A사')).toBeTruthy());
    expect(fake.store.posts.find((post: any) => post.id === '1001').values).toEqual({ f1: 'b' });

    switchUser('u1');
    expect(await screen.findByRole('heading', { level: 3, name: /수시/ })).toBeTruthy();
  });

  it('묶은 칸은 회색이고 칸 머리에서 고른 색은 본인에게 저장한다', async () => {
    await groupBy('구분');
    // 칸이 정해진 뒤 글을 다시 불러오는 동안에는 보드가 잠시 비므로 기다린다.
    await waitFor(() => expect(within(columnOf(/정기/)).getByText('견적 문의 - A사')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '정기 칸 색상' }));
    const swatch = within(screen.getByRole('presentation')).getAllByRole('button', { name: /색/ })[1];
    fireEvent.click(swatch);
    await waitFor(() => expect(columnOf(/정기/).getAttribute('data-column-color')).toMatch(/^#/));
    expect(Object.keys(localStorage).some((key) => key.includes(':group:1'))).toBe(true);
  });

  it('항목이 없는 방에는 묶음 선택이 없다', async () => {
    fake.store.rooms[0].fields = [];
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '컬럼 설정' }));
    expect(screen.queryByRole('group', { name: '칸반 묶음 기준' })).toBeNull();
  });
});

describe('표 보기', () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u1';
    fake.listError = null;
    fake.store.rooms[0].fields = [
      { key: 'f1', columnId: 1, name: '고객사', type: 'TEXT', required: false, bulkEdit: false, autoFromKey: '', options: [] },
    ];
  });

  const openSheet = async () => {
    renderWorkspace();
    await openRoom();
    chooseView('표형 보기');
    return screen.findByTestId('workspace-sheet');
  };

  it('항목이 있는 방에서만 표를 고를 수 있다', async () => {
    delete fake.store.rooms[0].fields;
    renderWorkspace();
    await openRoom();
    expect(screen.queryByRole('button', { name: '표형 보기' })).toBeNull();
  });

  it('글을 행으로 보여 주고, 글 작성 대신 행 추가·조회·저장을 쓴다. 바꾸기 전에는 저장할 수 없다', async () => {
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    expect(screen.getByText(/^등록일 \d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: '행 추가' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '저장' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: '글 작성' })).toBeNull();
  });

  it('표 위에 같은 조건의 차트를 보여 주고, 제목은 묶는 기준에 넣지 않는다', async () => {
    const sheet = await openSheet();
    expect(await within(sheet).findByRole('group', { name: '고객사별 건수' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: '차트 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '차트 추가' });
    fireEvent.mouseDown(within(dialog).getAllByRole('combobox')[0]);
    expect(screen.queryByRole('option', { name: '제목' })).toBeNull();
  });

  it('방 설정에서 알림을 켜서 저장한다', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    const dialog = await screen.findByRole('dialog', { name: '방 설정' });
    fireEvent.click(within(dialog).getByRole('tab', { name: '권한·알림' }));
    fireEvent.click(within(dialog).getByRole('switch', { name: '글 등록·변경 알림 사용' }));
    expect(dialog.textContent).toContain('담당자 항목을 지정하지 않으면');
    fireEvent.click(within(dialog).getByRole('button', { name: '지정하기' }));
    expect(within(dialog).getByRole('tab', { name: /^항목/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(within(dialog).getByRole('tab', { name: '기본' }));
    expect((within(dialog).getByRole('button', { name: '간트' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: '표' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '방 설정' })).toBeNull());
    expect(fake.store.rooms[0]).toMatchObject({ notify: true, defaultView: 'grid' });
  });

  it('다른 보기와 같은 필터 아이콘에서 검색어를 넣어 조회하고, 칩으로 해제한다', async () => {
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    expect(screen.queryByRole('textbox', { name: '표 검색어' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '글 필터' }));
    fireEvent.change(screen.getByRole('textbox', { name: '표 검색어' }), { target: { value: '없는 글' } });
    fireEvent.click(within(screen.getByRole('form', { name: '표 필터' })).getByRole('button', { name: '조회' }));
    expect(await screen.findByText('검색: 없는 글')).toBeTruthy();

    fireEvent.click(await screen.findByLabelText('검색어 필터 해제'));
    await waitFor(() => expect(screen.queryByText('검색: 없는 글')).toBeNull());
  });

  it('필터의 선택 항목은 체크박스로 여러 개 고른다', async () => {
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '글 필터' }));
    fireEvent.mouseDown(within(screen.getByRole('form', { name: '표 필터' })).getByRole('combobox', { name: '상태' }));
    const options = screen.getAllByRole('option');
    fireEvent.click(options[0]);
    fireEvent.click(options[1]);
    expect(options.slice(0, 2).map((option) => (within(option).getByRole('checkbox') as HTMLInputElement).checked)).toEqual([true, true]);
  });

  it('방 조회 권한만 있으면 행 추가와 저장이 없다', async () => {
    fake.store.rooms[0].groups = [{ id: 'g-read', name: '조회', level: 'read', members: [{ kind: 'user', userId: 'u1' }] }];
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    expect(screen.getByText('조회 전용 권한입니다.')).toBeTruthy();
    expect(sheet.textContent).not.toContain('더블클릭');
    expect(screen.queryByRole('button', { name: '행 추가' })).toBeNull();
    expect(screen.queryByRole('button', { name: '저장' })).toBeNull();
  });

  it('행을 추가하면 저장 전 변경이 보이고, 보기 방식을 바꾸기 전에 확인한다', async () => {
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '행 추가' }));
    await waitFor(() => expect(within(sheet).getByText('저장 전 변경 1건')).toBeTruthy());

    chooseView('리스트형 보기');
    fireEvent.click(await screen.findByRole('button', { name: '계속 편집' }));
    expect(screen.getByTestId('workspace-sheet')).toBeTruthy();

    await waitFor(() => expect(screen.queryByRole('button', { name: '계속 편집' })).toBeNull());
    fireEvent.click(await screen.findByRole('button', { name: '리스트형 보기' }));
    fireEvent.click(await screen.findByRole('button', { name: '버리고 이동' }));
    await waitFor(() => expect(screen.queryByTestId('workspace-sheet')).toBeNull());
  });

  it('엑셀 올리기 창을 열고 닫는다', async () => {
    // 휴대폰 폭에서는 올리기를 감추므로 넓은 화면으로 둔다.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width'), media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    }));
    const sheet = await openSheet();
    await waitFor(() => expect(within(sheet).getByText('견적 문의 - A사')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: '엑셀 올리기' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: '양식 내려받기' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('표 맨 앞의 번호를 누르면 글 상세가 열린다', async () => {
    const sheet = await openSheet();
    fireEvent.click((await within(sheet).findAllByRole('button', { name: /상세 보기$/ }))[0]);
    expect(await screen.findByRole('button', { name: '댓글 등록 대체 버튼' })).toBeTruthy();
  });
});

describe('간트 보기', () => {
  beforeEach(() => {
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u1';
    fake.listError = null;
    const room = fake.store.rooms[0];
    room.fields = ['시작일', '종료일'].map((name, index) => (
      { key: `f${index + 1}`, columnId: index + 1, name, type: 'DATE', required: false, bulkEdit: false, autoFromKey: '', options: [] }
    ));
  });

  it('시작일·종료일을 지정한 방에서만 고를 수 있다', async () => {
    renderWorkspace();
    await openRoom();
    expect(screen.queryByRole('button', { name: '간트 보기' })).toBeNull();
  });

  it('막대와 날짜 없는 건수를 보여 주고, 누르면 상세가 열린다. 지정 안 한 열은 없다', async () => {
    Object.assign(fake.store.rooms[0], { startFieldKey: 'f1', endFieldKey: 'f2' });
    renderWorkspace();
    await openRoom();
    chooseView('간트 보기');
    const gantt = await screen.findByTestId('workspace-gantt');
    expect(await within(gantt).findByText('날짜 없음 2건')).toBeTruthy();
    expect(within(gantt).queryByText('담당자')).toBeNull();
    expect(within(gantt).queryByText('진행률')).toBeNull();
    fireEvent.click(within(gantt).getByRole('button', { name: /^견적 문의 - A사, 2000-01-01 ~ 2099-12-31/ }));
    expect(await screen.findByRole('button', { name: '댓글 등록 대체 버튼' })).toBeTruthy();
  });
});

describe('방 템플릿', () => {
  beforeEach(() => {
    localStorage.clear();
    fake.store = createFixtureStore();
    fake.me = 'u1';
    fake.listError = null;
  });

  it('새 방에서 고르면 이름·상태·항목을 채운다. 기존 방 설정에는 없다', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '방 설정' }));
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('group', { name: '시작 방식' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: '새로 만들기' }));
    dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^클레임 접수/ }));
    expect((within(dialog).getByRole('textbox', { name: '방 이름' }) as HTMLInputElement).value).toBe('클레임 접수');
    fireEvent.click(within(dialog).getByRole('tab', { name: /^상태/ }));
    expect((within(dialog).getByRole('textbox', { name: '상태 1 이름' }) as HTMLInputElement).value).toBe('접수');
    fireEvent.click(within(dialog).getByRole('tab', { name: /^항목/ }));
    expect((within(dialog).getByRole('textbox', { name: '항목 1 이름' }) as HTMLInputElement).value).toBe('고객사');
  });
});

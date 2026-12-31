import { fetchApps } from '../src/pages/groupware/community/works/services/works.service';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

// 서버 대신 메모리 저장소로 서비스를 대체한다. 방 권한(myLevel)은 서버처럼 구성원 그룹에서 계산한다.
const fake = vi.hoisted(() => ({ me: 'u1', store: null as any, listError: null as unknown }));
const notify = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
const shortLink = vi.hoisted(() => ({ createShortLink: vi.fn() }));

// 대시보드는 Works 화면을 그리므로 업무 표 목록은 빈 값으로 대신한다.
vi.mock('../src/pages/groupware/community/works/services/works.service', () => ({
  fetchApps: vi.fn(async () => [{ appId: 1, name: '정비대장', myLevel: 'admin' }]),
  // 표를 여는 테스트는 화면 이름만 확인하므로 표 내용 조회는 끝나지 않게 둔다.
  WORKS_PAGE_SIZE: 100,
  fetchApp: vi.fn(() => new Promise(() => {})),
  fetchRows: vi.fn(() => new Promise(() => {})),
}));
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
    listPosts: vi.fn(async (roomId: string, query: { size?: number; cursor?: string | null; columnId?: string | null } = {}) => {
      const size = query.size ?? 20;
      const start = query.cursor ? Number(query.cursor) : 0;
      const all = structuredClone(
        fake.store.posts.filter((post: any) => post.roomId === roomId && (!query.columnId || post.columnId === query.columnId)),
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

  it('shows the room list and the table list together in the left menu', async () => {
    renderWorkspace();
    await openRoom();
    const menu = screen.getByRole('complementary', { name: 'Works 메뉴' });
    expect(screen.queryByTestId('view-mode-right-slot')).toBeNull();
    // 목록은 페이지 콘텐츠 영역 안의 왼쪽에 둔다(제목·버튼 줄 아래).
    expect(screen.getByTestId('workspace-page').contains(menu)).toBe(true);
    expect(screen.queryByLabelText('사용자 전환')).toBeNull();
    const roomsTitle = within(menu).getByText('협업방');
    const roomButton = within(menu).getByRole('button', { name: '영업팀 협업' });
    const createButton = within(menu).getByRole('button', { name: '새로 만들기' });
    const tablesTitle = within(menu).getByText('업무 표');
    const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(createButton, roomsTitle)).toBe(true);
    expect(before(roomsTitle, roomButton)).toBe(true);
    expect(before(roomButton, tablesTitle)).toBe(true);
    expect(within(menu).queryByRole('button', { name: '방 만들기' })).toBeNull();
  });

  it('filters rooms and tables by the menu search box', async () => {
    renderWorkspace(fullPermissions, 'u4');
    await openRoom();
    const menu = screen.getByRole('complementary', { name: 'Works 메뉴' });
    await within(menu).findByRole('button', { name: '정비대장' });
    const search = within(menu).getByRole('textbox', { name: '목록 검색' });
    fireEvent.change(search, { target: { value: '정비' } });
    expect(within(menu).getByRole('button', { name: '정비대장' })).toBeTruthy();
    expect(within(menu).queryByRole('button', { name: '전사 자유게시' })).toBeNull();
    fireEvent.change(search, { target: { value: ' 자유 ' } });
    expect(within(menu).getByRole('button', { name: '전사 자유게시' })).toBeTruthy();
    expect(within(menu).queryByRole('button', { name: '정비대장' })).toBeNull();
    fireEvent.change(search, { target: { value: '' } });
    expect(within(menu).getByRole('button', { name: '정비대장' })).toBeTruthy();
  });

  it('creates a room or a table from one button', async () => {
    renderWorkspace();
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: '새로 만들기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '업무 표' }));
    expect(await screen.findByRole('dialog', { name: '새 업무 표' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: '새로 만들기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '협업방' }));
    expect(await screen.findByRole('dialog', { name: '방 만들기' })).toBeTruthy();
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
    fireEvent.click(await screen.findByRole('menuitem', { name: '공유하기' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('http://localhost/s/AAAAAAAAAAAAAAAAAAAAAA'));
    expect(shortLink.createShortLink).toHaveBeenCalledWith('WORKSPACE_POST', 1002);
    expect(notify.showSuccess).toHaveBeenCalledWith('문서 링크가 복사되었습니다.');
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
    fireEvent.click(await screen.findByRole('menuitem', { name: '공유하기' }));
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
    fireEvent.click(await screen.findByRole('button', { name: '컬럼 1 색상' }));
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
    // 방·업무 표 만들기는 메뉴 create 권한이 필요하다.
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
    // 다른 페이지처럼 본문 전체를 덮고, 보던 업무 표와 좌측 목록도 남기지 않는다.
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
      constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
        this.callback = callback;
        observers.push(this);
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

  it('closes the drawer after picking a table and names it', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    fireEvent.click(await within(menu).findByRole('button', { name: '정비대장' }));
    await menuClosed();
    expect(await menuButton('정비대장')).toBeTruthy();
  });

  it('closes the drawer before the create dialog', async () => {
    renderWorkspace(fullPermissions, 'u4');
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: '새로 만들기' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: '협업방' }));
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

  it('shows a table list failure and retry without opening the drawer', async () => {
    vi.mocked(fetchApps).mockRejectedValueOnce(new Error('업무 표 목록을 조회하지 못했습니다.'));
    renderWorkspace(fullPermissions, 'u4');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('업무 표 목록을 조회하지 못했습니다.');
    fireEvent.click(within(alert).getByRole('button', { name: '재시도' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('shows no menu button without read permission', async () => {
    renderWorkspace({ ...fullPermissions, read: false }, 'u4');
    expect(await screen.findByText('조회 권한이 없어 Works를 볼 수 없습니다.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Works 메뉴 열기/ })).toBeNull();
  });
});

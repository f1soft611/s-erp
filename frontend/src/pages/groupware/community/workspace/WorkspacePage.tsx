import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MenuIcon from '@mui/icons-material/Menu';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { Alert, Box, Button, Card, Container, Drawer, Menu, MenuItem, TextField, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../../shared/components/PageLoadBoundary';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { useCopyWorkspacePostLink } from './hooks/useCopyWorkspacePostLink';
import { formatDocumentNoSubtitle } from '../../shared/utils/documentNoSubtitle';
import { PostDetailPanel } from '../../../../shared/components/feed/PostDetailPanel';
import type { CommonViewMode } from '../../../../shared/components/view-mode/commonViewTypes';
import { FeedView } from '../../../../shared/components/view-mode/FeedView';
import { FeedViewSkeleton } from '../../../../shared/components/view-mode/FeedViewSkeleton';
import { KanbanViewSkeleton } from '../../../../shared/components/view-mode/KanbanViewSkeleton';
import { readStoredViewMode, writeStoredViewMode } from '../../../../shared/components/view-mode/viewModeStorage';
import { FileView } from '../../../../shared/components/view-mode/FileView';
import { ListView } from '../../../../shared/components/view-mode/ListView';
import { ListViewSkeleton } from '../../../../shared/components/view-mode/ListViewSkeleton';
import { PageAreaOverlay } from '../../../../shared/components/view-mode/PageAreaOverlay';
import { PinnedViewToolbar } from '../../../../shared/components/view-mode/PinnedViewToolbar';
import { useNotification } from '../../../../shared/context/notification';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { KanbanBoard } from './components/KanbanBoard';
import { PostComposerDialog } from './components/PostComposerDialog';
import { RoomList } from './components/RoomList';
import { RoomSettingsDialog } from './components/RoomSettingsDialog';
import { WorkspaceFeedPost } from './components/WorkspaceFeedPost';
import { WorkspaceColumnSettings } from './components/WorkspaceColumnSettings';
import { WorkspaceFilterMenu } from './components/WorkspaceFilterMenu';
import { toFileItems, toListItems, type WorkspaceFileItem } from './data/workspaceFeedAdapter';
import { applyColumnColors } from './data/workspacePrefs';
import { can } from './data/workspacePermissions';
import { getWorkspaceUserId } from './data/workspaceUser';
import { useWorkspacePosts, type NewPostInput } from './hooks/useWorkspacePosts';
import { useWorkspaceMentionOptions } from './hooks/useWorkspaceMentionOptions';
import { useWorkspaceRooms } from './hooks/useWorkspaceRooms';
import { useWorkspaceViewPrefs } from './hooks/useWorkspaceViewPrefs';
import { useWorkspaceNotifiedPost } from './hooks/useWorkspaceNotifiedPost';
import { downloadAttachment, fetchCurrentMember } from './services/workspace.service';
import type { WorkspaceAttachment, WorkspaceMember, WorkspaceRoom } from './types/workspace.types';

type WorkspacePageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  selectedMenuPermissions?: MenuPermission;
  /** 좌측 메뉴의 업무 표 영역. content가 있으면 방 화면 대신 그 내용을 보여 준다. */
  sheets?: {
    /** 검색어로 거른 업무 표 목록. 표를 고를 때 onPick 을 부른다. */
    nav: (keyword: string, onPick: () => void) => ReactNode;
    /** 열어 둔 업무 표 이름. 좁은 화면의 메뉴 버튼에 보여 준다. */
    currentName: string | null;
    /** 업무 표 목록 조회 실패 문구. 좁은 화면에서는 서랍을 열지 않아도 보여 준다. */
    listError: string | null;
    content: ReactNode | null;
    /** 업무 표를 보는 동안 페이지 머리줄에 놓을 버튼. */
    actions: PermissionActionGroupDefinition[];
    /** 업무 표를 닫고 방으로 가도 되는지. 저장하지 않은 변경을 버리지 않으면 false. */
    onLeave: () => Promise<boolean>;
    onCreate: () => void;
    /** 첫 조회 실패 화면에서 다시 시도할 때 업무 표 목록도 다시 읽는다. */
    onRetry: () => void;
  };
};

// 알림 클릭은 주소에 ID를 두지 않고 라우터 state(`workspaceTarget`)로 넘긴다. 기존 `?roomId=`·`?commentId=` 주소도 계속 지원한다.
type WorkspaceTargetState = { roomId?: unknown; commentId?: unknown } | undefined;

const readRequestedRoomId = (target: WorkspaceTargetState): string | null => {
  if (typeof target?.roomId === 'string' && target.roomId) return target.roomId;
  try {
    return new URLSearchParams(window.location.search).get('roomId');
  } catch {
    return null;
  }
};

// 알림에서 넘어오면 댓글 ID로 그 댓글이 달린 글 상세까지 연다.
const readRequestedCommentId = (target: WorkspaceTargetState): string | null => {
  try {
    const value = typeof target?.commentId === 'string' ? target.commentId
      : new URLSearchParams(window.location.search).get('commentId');
    return value && /^[1-9][0-9]*$/.test(value) ? value : null;
  } catch {
    return null;
  }
};

const errorMessage = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function WorkspacePage({ selectedModule, currentMenuName, content, selectedMenuPermissions, sheets }: WorkspacePageProps) {
  const { showSuccess, showError } = useNotification();
  const theme = useTheme();
  // 좁은 화면에서는 가로 스크롤 대신 컬럼 탭으로 한 컬럼씩 본다.
  const isNarrow = useMediaQuery(theme.breakpoints.down('sm'));
  // 좌우로 나뉘는 넓이(900px 이상)에서만 칸반이 남은 높이를 채운다. 그보다 좁으면 우측 패널이 아래로 내려간다.
  const isSplit = useMediaQuery(theme.breakpoints.up('md'));
  // 메뉴가 본문 위에 놓이는 폭(900px 미만)에서는 버튼으로 줄이고 서랍에서 연다.
  const isCompact = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
  const [menuOpen, setMenuOpen] = useState(false);
  // 글·댓글 작성자 비교와 보기 개인 설정 키에 쓰는 로그인 사용자 코드. 방 권한은 서버가 판정해 room.myLevel로 준다.
  const userId = useMemo(() => getWorkspaceUserId(), []);
  const [defaultMember, setDefaultMember] = useState<WorkspaceMember | null>(null);
  // 알림에서 넘어오면 `?roomId=`로 해당 방을 먼저 선택한다(없으면 첫 방).
  const locationState = useLocation().state;
  const workspaceTarget = locationState?.workspaceTarget as WorkspaceTargetState;
  const sharedPost = locationState?.shortLinkDetail;
  const requestedPostId =
    sharedPost?.contentType === 'WORKSPACE_POST' && Number.isSafeInteger(sharedPost.contentId) && sharedPost.contentId > 0
      ? String(sharedPost.contentId)
      : null;
  const requestedRoomId = readRequestedRoomId(workspaceTarget);
  const requestedCommentId = readRequestedCommentId(workspaceTarget);
  // 알림 등으로 요청된 방이 없으면 마지막에 선택한 방을 이어서 연다(보기 방식과 같이 사용자별 localStorage).
  const lastRoomKey = `workspace-last-room:${userId}`;
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(() => {
    if (requestedRoomId) return requestedRoomId;
    try {
      return localStorage.getItem(lastRoomKey);
    } catch {
      return null;
    }
  });
  // 협업공간이 이미 열려 있을 때 같은 화면으로 다시 알림 이동하면 `?roomId=`만 바뀐다. 값이 바뀐 시점에 그 방을 선택한다.
  const lastRequestedRoomIdRef = useRef(requestedRoomId);
  useEffect(() => {
    if (lastRequestedRoomIdRef.current === requestedRoomId) return;
    lastRequestedRoomIdRef.current = requestedRoomId;
    if (requestedRoomId) setSelectedRoomId(requestedRoomId);
  }, [requestedRoomId]);
  const [viewByRoom, setViewByRoom] = useState<Record<string, CommonViewMode>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [settingsTarget, setSettingsTarget] = useState<'edit' | 'new' | null>(null);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);

  // 새 방의 기본 방 관리자로 넣을 로그인 사용자. 못 받아도 방 만들기에서 직접 추가할 수 있다.
  useEffect(() => {
    let active = true;
    fetchCurrentMember()
      .then((member) => {
        if (active) setDefaultMember(member);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const readDenied = selectedMenuPermissions != null && !selectedMenuPermissions.read;
  const canCreateRoom = selectedMenuPermissions ? Boolean(selectedMenuPermissions.create) : true;

  const roomsState = useWorkspaceRooms();
  const room: WorkspaceRoom | null =
    roomsState.rooms.find((item) => item.id === selectedRoomId) ?? roomsState.rooms[0] ?? null;
  const level = room?.myLevel ?? null;
  // 실제로 열린 방을 기억한다. 저장된 방이 사라졌으면 첫 방으로 대체되고 그 방이 저장된다.
  const currentRoomId = room?.id ?? null;
  useEffect(() => {
    if (!currentRoomId) return;
    try {
      localStorage.setItem(lastRoomKey, currentRoomId);
    } catch {
      // 저장소를 쓸 수 없어도 방 선택 자체는 동작해야 한다.
    }
  }, [currentRoomId, lastRoomKey]);
  // 글·댓글·방 설정은 방 권한(서버 myLevel)으로만 판정한다. 메뉴 권한은 진입(read)과 방 만들기(create)만 본다.
  const canWrite = can(level, 'write');
  const canAdmin = can(level, 'admin');

  const mentionOptions = useWorkspaceMentionOptions(room?.id ?? null, canWrite);
  const { prefs, update: updatePrefs } = useWorkspaceViewPrefs(userId, room);

  // 사용자별 컬럼 색을 방 설정의 색 위에 덮어씌운 방. 칸반·피드·상세는 이 방으로 그린다.
  const viewRoom = useMemo<WorkspaceRoom | null>(
    () => (room ? { ...room, columns: applyColumnColors(room.columns, prefs) } : null),
    [room, prefs],
  );
  const hasColumns = (room?.columns.length ?? 0) > 0;
  // 방별로 마지막에 고른 보기를 기억한다. 저장된 값이 없으면 방 기본 보기를 쓴다.
  const requestedView = room
    ? (viewByRoom[room.id] ?? readStoredViewMode(`workspace:${room.id}`) ?? room.defaultView)
    : 'feed';
  const view: CommonViewMode = requestedView === 'kanban' && !hasColumns ? 'feed' : requestedView;

  // 칸반 보기는 컬럼별로, 나머지 보기는 방 전체를 20건씩 불러온다. 보기를 바꾸면 해당 방식으로 다시 조회한다.
  const postsMode = view === 'kanban' && hasColumns ? 'columns' : 'flat';
  const columnIds = useMemo(() => (room ? room.columns.map((column) => column.id) : []), [room]);
  const postsState = useWorkspacePosts(room?.id ?? null, postsMode, columnIds);
  const { loadMore } = postsState;
  const loadMorePosts = useCallback(() => void loadMore(), [loadMore]);
  const flatPagination = {
    scrollRoot: null,
    hasNext: postsState.flat.hasMore,
    isLoadingMore: postsState.flat.loadingMore,
    error: postsState.flat.error ?? undefined,
    onLoadMore: loadMorePosts,
    onRetry: loadMorePosts,
    loadingLabel: '다음 글 불러오는 중',
  };

  // 칸반(보드) 보기에서는 보드가 남은 높이를 채워 가로 스크롤바가 화면 아래에 놓이게 한다.
  const fillKanban = view === 'kanban' && isSplit && room !== null && !readDenied;

  const visiblePosts = useMemo(() => {
    const keyword = prefs.keyword.trim().toLowerCase();
    return postsState.posts.filter((post) => {
      if (prefs.onlyMine && post.authorId !== userId) return false;
      if (!keyword) return true;
      return `${post.title} ${post.body.replace(/<[^>]+>/g, ' ')}`.toLowerCase().includes(keyword);
    });
  }, [postsState.posts, prefs.keyword, prefs.onlyMine, userId]);

  // 상단 글 수는 서버 전체 건수다. 검색·내 글 필터를 켠 동안에는 불러온 글 중 일치하는 건수를 보여준다.
  const filterActive = prefs.onlyMine || prefs.keyword.trim() !== '';
  const serverTotal =
    view === 'kanban' && hasColumns
      ? Object.values(postsState.columns).reduce((sum, column) => sum + column.totalCount, 0)
      : postsState.flat.totalCount;
  const postCount = filterActive ? visiblePosts.length : Math.max(serverTotal, visiblePosts.length);

  // 변경 함수는 입력 내용을 유지할 수 있게 오류를 다시 던진다. 창(작성·방 설정)이 없는 동작만 실패를 알림으로 보여주고,
  // 창이 있는 동작은 창 안 메시지로 보여준다.
  const guarded = async (action: () => Promise<unknown>, success: string | null, failure: string, toastFailure = true) => {
    try {
      await action();
      if (success) showSuccess(success);
    } catch (reason) {
      if (toastFailure) showError(errorMessage(reason, failure));
      throw reason;
    }
  };

  const handleMovePost = (postId: string, columnId: string) => {
    guarded(() => postsState.movePost(postId, columnId), null, '카드를 이동하지 못했습니다.').catch(() => undefined);
  };

  // 첨부만 실패해 이미 저장된 글(savedPostId)은 새로 만들지 않고 그 글을 수정한다.
  const handleCreatePost = (input: NewPostInput) => {
    const { savedPostId } = input;
    return guarded(
      () => (savedPostId ? postsState.updatePost(savedPostId, input) : postsState.createPost(input)),
      '글을 등록했습니다.',
      '글을 등록하지 못했습니다.',
      false,
    );
  };

  const handleUpdatePost = (postId: string, input: NewPostInput) =>
    guarded(() => postsState.updatePost(postId, input), '글을 수정했습니다.', '글을 수정하지 못했습니다.', false);

  const handleAddComment = (
    postId: string,
    parentId: string | null,
    html: string,
    files: File[],
    mentionedUserIds: number[] = [],
    mentionAll = false,
  ) =>
    guarded(
      () => postsState.addComment(postId, parentId, html, files, mentionedUserIds, mentionAll),
      null,
      '댓글을 등록하지 못했습니다.',
    );

  const handleEditComment = (postId: string, commentId: string, html: string, files: File[]) =>
    guarded(() => postsState.updateComment(postId, commentId, html, files), '댓글을 수정했습니다.', '댓글을 수정하지 못했습니다.');

  const handleDeleteComment = (postId: string, commentId: string) =>
    guarded(() => postsState.deleteComment(postId, commentId), '댓글을 삭제했습니다.', '댓글을 삭제하지 못했습니다.');

  const handleDownload = (attachment: WorkspaceAttachment) => {
    downloadAttachment(attachment).catch((reason) => showError(errorMessage(reason, '파일을 내려받지 못했습니다.')));
  };

  const handleSaveRoom = async (next: WorkspaceRoom) => {
    const saved = await roomsState.saveRoom(next);
    setSelectedRoomId(saved.id);
    showSuccess('방 설정을 저장했습니다.');
  };

  // 알림에서 넘어온 글은 최신 20건 밖일 수 있어 단건으로 가져온 글도 같이 찾는다(선택한 방의 글만).
  const copyPostLink = useCopyWorkspacePostLink();
  const notified = useWorkspaceNotifiedPost({
    requestedCommentId,
    requestedPostId,
    listedPosts: postsState.posts,
    onOpen: (roomId, postId) => {
      setSelectedRoomId(roomId);
      setDetailPostId(postId);
    },
    onError: showError,
  });
  const findPost = (postId: string | null) =>
    postsState.posts.find((post) => post.id === postId) ??
    (notified.post && notified.post.id === postId && notified.post.roomId === room?.id ? notified.post : null);
  const editingPost = findPost(editingPostId);
  const detailPost = findPost(detailPostId);
  const closeDetail = () => {
    setDetailPostId(null);
    notified.clear();
  };

  const pageActionGroups: PermissionActionGroupDefinition[] = [
    ...(room && canWrite
      ? [
          {
            key: 'workspace-post',
            actions: [{ key: 'create-post', label: '새 글', icon: AddOutlined, onClick: () => setComposerOpen(true) }],
          },
        ]
      : []),
    ...(room && canAdmin
      ? [
          {
            key: 'workspace-room',
            actions: [{ key: 'room-settings', label: '방 설정', icon: SettingsOutlined, onClick: () => setSettingsTarget('edit') }],
          },
        ]
      : []),
  ];

  const [menuKeyword, setMenuKeyword] = useState('');
  const [createAnchor, setCreateAnchor] = useState<HTMLElement | null>(null);
  // 화면을 돌려 배치가 바뀌면 열어 둔 서랍·만들기 메뉴를 닫는다. 가리키던 버튼이 사라지기 때문이다.
  useEffect(() => {
    setMenuOpen(false);
    setCreateAnchor(null);
  }, [isCompact]);
  const menuFilter = menuKeyword.trim().toLowerCase();
  const sheetContent = sheets?.content ?? null;
  const leaveSheet = async () => sheetContent === null || (await sheets!.onLeave());
  const closeMenu = () => setMenuOpen(false);
  const selectRoom = async (roomId: string) => {
    closeMenu();
    if (await leaveSheet()) setSelectedRoomId(roomId);
  };
  const createRoom = async () => {
    if (await leaveSheet()) setSettingsTarget('new');
  };
  const pickCreate = (action: () => void) => {
    setCreateAnchor(null);
    closeMenu();
    action();
  };

  const renderEmpty = () => (
    <Box sx={{ py: 6, textAlign: 'center' }}>
      <Typography color="text.secondary">표시할 글이 없습니다.</Typography>
      {canWrite ? (
        <Button size="small" variant="outlined" startIcon={<AddOutlined />} sx={{ mt: 1.5 }} onClick={() => setComposerOpen(true)}>
          첫 글 작성
        </Button>
      ) : null}
    </Box>
  );

  const renderPosts = (activeRoom: WorkspaceRoom) => {
    if (postsState.loading) {
      return (
        <Box role="status" aria-label="글 불러오는 중" sx={{ width: '100%', py: 2 }}>
          {view === 'list' ? (
            <ListViewSkeleton />
          ) : view === 'kanban' ? (
            <KanbanViewSkeleton layout={isNarrow ? 'tabs' : 'board'} />
          ) : (
            <FeedViewSkeleton />
          )}
        </Box>
      );
    }
    if (view === 'kanban') {
      return (
        <KanbanBoard
          room={activeRoom}
          posts={visiblePosts}
          prefs={prefs}
          canWrite={canWrite}
          layout={isNarrow ? 'tabs' : 'board'}
          fillHeight={fillKanban}
          onMovePost={handleMovePost}
          onOpenPost={setDetailPostId}
          currentUserId={userId}
          onEditPost={setEditingPostId}
          columnStats={postsState.columns}
          onLoadMore={(columnId) => void loadMore(columnId)}
          onToggleCollapse={(columnId) =>
            updatePrefs({
              collapsedColumnIds: prefs.collapsedColumnIds.includes(columnId)
                ? prefs.collapsedColumnIds.filter((id) => id !== columnId)
                : [...prefs.collapsedColumnIds, columnId],
            })
          }
        />
      );
    }
    if (visiblePosts.length === 0 && !postsState.flat.hasMore) return renderEmpty();
    if (view === 'list') {
      return (
        <ListView
          items={toListItems(visiblePosts, activeRoom)}
          ariaLabel="리스트형 글 목록"
          badgeOrder="status-category"
          onItemClick={(item) => setDetailPostId(String(item.id))}
          pagination={flatPagination}
        />
      );
    }
    if (view === 'file') {
      const files = toFileItems(visiblePosts);
      return (
        <FileView<WorkspaceFileItem>
          items={files}
          isLoading={postsState.flat.loadingMore}
          hasNext={postsState.flat.hasMore}
          error={postsState.flat.error ?? ''}
          onLoadMore={loadMorePosts}
          onRetry={loadMorePosts}
          onDownload={(item) => handleDownload(item.attachment)}
          onOpenSource={(item) => setDetailPostId(item.postId)}
        />
      );
    }
    return (
      <FeedView
        pagination={flatPagination}
        items={visiblePosts}
        renderItem={(post) => (
          <WorkspaceFeedPost
            key={post.id}
            room={activeRoom}
            post={post}
            currentUserId={userId}
            canWrite={canWrite}
            mentionOptions={mentionOptions}
            onAddComment={handleAddComment}
            onEditComment={handleEditComment}
            onDeleteComment={handleDeleteComment}
            onDownloadAttachment={handleDownload}
            onEditPost={(target) => setEditingPostId(target.id)}
          />
        )}
      />
    );
  };

  const renderRoom = () => {
    if (readDenied) return <Alert severity="warning">조회 권한이 없어 Works를 볼 수 없습니다.</Alert>;
    if (roomsState.error) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void roomsState.reload()}>
              재시도
            </Button>
          }
        >
          {roomsState.error}
        </Alert>
      );
    }
    if (roomsState.loading) {
      return (
        <Box role="status" aria-label="협업방 불러오는 중" sx={{ width: '100%', py: 2 }}>
          <FeedViewSkeleton />
        </Box>
      );
    }
    if (!room) {
      return (
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <Typography>참여 중인 협업방이 없습니다.</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {canCreateRoom
              ? `${isCompact ? '위 메뉴 버튼을 눌러' : '왼쪽'} '새로 만들기'로 새 협업방을 시작하거나, 방 관리자에게 참여를 요청하세요.`
              : '방 관리자에게 참여를 요청하세요.'}
          </Typography>
        </Box>
      );
    }
    return (
      <>
        <PinnedViewToolbar
          enableKanbanView
          enableFileView
          pinnedCount={postCount}
          mode={view}
          onChange={(next) => {
            writeStoredViewMode(`workspace:${room.id}`, next);
            setViewByRoom((current) => ({ ...current, [room.id]: next }));
          }}
          countLabel="글"
          modeLabel="글 보기 방식"
          filterAction={
            <>
              <WorkspaceFilterMenu prefs={prefs} onPrefsChange={updatePrefs} />
              {view === 'kanban' && hasColumns ? (
                <WorkspaceColumnSettings prefs={prefs} columns={room.columns} onPrefsChange={updatePrefs} />
              ) : null}
            </>
          }
        />
        {level === 'read' ? (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
            조회 전용 권한입니다.
          </Typography>
        ) : null}
        {postsState.error ? (
          <Alert
            severity="error"
            sx={{ mb: 1.5 }}
            action={
              <Button color="inherit" size="small" onClick={() => void postsState.reload()}>
                재시도
              </Button>
            }
          >
            {postsState.error}
          </Alert>
        ) : null}
        {renderPosts(viewRoom ?? room)}
      </>
    );
  };

  // 콘텐츠 왼쪽 패널: 협업방 목록과 업무 표 목록. 좁은 화면에서는 서랍 안에 놓인다.
  const renderMenu = () => (
    <Card
      component="aside"
      aria-label="Works 메뉴"
      sx={{
        width: isCompact ? '100%' : 240, flexShrink: 0, p: 1.5, boxSizing: 'border-box', overflowY: 'auto', boxShadow: 'none',
        ...(isCompact
          ? { height: '100%', borderRadius: 0 }
          : { m: 2, mr: 0, borderRadius: 1, border: '1px solid rgba(148,163,184,0.18)' }),
      }}
    >
      <TextField
        size="small"
        fullWidth
        placeholder="협업방·업무 표 검색"
        value={menuKeyword}
        onChange={(event) => setMenuKeyword(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': '목록 검색' } }}
        sx={{ mb: 1.5 }}
      />
      {canCreateRoom ? (
        <Button fullWidth size="small" variant="outlined" startIcon={<AddOutlined />} sx={{ mb: 1.5 }}
          onClick={(event) => setCreateAnchor(event.currentTarget)}>
          새로 만들기
        </Button>
      ) : null}
      <Menu anchorEl={createAnchor} open={createAnchor !== null} onClose={() => setCreateAnchor(null)}>
        <MenuItem onClick={() => pickCreate(() => void createRoom())}>협업방</MenuItem>
        {sheets ? <MenuItem onClick={() => pickCreate(sheets.onCreate)}>업무 표</MenuItem> : null}
      </Menu>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5, px: 1 }}>
        협업방
      </Typography>
      <RoomList
        rooms={roomsState.rooms.filter((item) => item.name.toLowerCase().includes(menuFilter))}
        selectedRoomId={sheetContent === null ? (room?.id ?? null) : null}
        onSelect={(roomId) => void selectRoom(roomId)}
      />
      {sheets?.nav(menuFilter, closeMenu)}
    </Card>
  );

  const currentName = sheetContent === null ? (room?.name ?? '협업방 선택') : (sheets!.currentName ?? '업무 표');
  const renderCompactMenu = () => (
    <>
      <Button
        variant="outlined"
        color="inherit"
        startIcon={<MenuIcon />}
        endIcon={<ExpandMore />}
        aria-label={`Works 메뉴 열기 (현재: ${currentName})`}
        onClick={() => setMenuOpen(true)}
        sx={{ flexShrink: 0, mx: 2, mt: 1, justifyContent: 'flex-start', minWidth: 0, borderColor: 'divider' }}
      >
        <Typography component="span" variant="body2" noWrap sx={{ flex: 1, minWidth: 0, textAlign: 'left', fontWeight: 700 }}>
          {currentName}
        </Typography>
      </Button>
      {sheets?.listError ? (
        <Alert severity="error" sx={{ flexShrink: 0, mx: 2, mt: 1 }}
          action={<Button color="inherit" size="small" onClick={sheets.onRetry}>재시도</Button>}>
          {sheets.listError}
        </Alert>
      ) : null}
      <Drawer anchor="left" open={menuOpen} onClose={closeMenu}
        slotProps={{ paper: { 'aria-label': 'Works 메뉴', sx: { width: 'min(280px, 85vw)' } } }}>
        {renderMenu()}
      </Drawer>
    </>
  );

  return (
    <Box
      data-testid="workspace-page"
      sx={{ flex: 1, position: 'relative', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <PageHeader
        breadcrumbItems={[selectedModule.name, '커뮤니티', currentMenuName]}
        description={content.description}
        actionGroups={!readDenied && roomsState.pageError ? [] : sheetContent === null ? pageActionGroups : sheets!.actions}
      />

      <PageLoadBoundary
        error={readDenied ? null : roomsState.pageError}
        loading={roomsState.pageLoading}
        label="Works"
        onRetry={() => {
          void roomsState.reload();
          sheets?.onRetry();
        }}
      >
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
      {readDenied ? null : isCompact ? renderCompactMenu() : renderMenu()}
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {sheetContent ?? (
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <Container maxWidth="xl" sx={{ p: 2, boxSizing: 'border-box', ...(fillKanban ? { height: '100%' } : { minHeight: '100%' }) }}>
          <Box sx={fillKanban ? { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 } : {}}>
            {renderRoom()}
          </Box>
        </Container>
      </Box>
      )}
      </Box>
      </Box>
      </PageLoadBoundary>

      {room ? (
        <PostComposerDialog open={composerOpen} room={room} onClose={() => setComposerOpen(false)} onSubmit={handleCreatePost} />
      ) : null}
      {room && editingPost ? (
        <PostComposerDialog
          open
          room={room}
          post={editingPost}
          onClose={() => setEditingPostId(null)}
          onSubmit={(input) => handleUpdatePost(editingPost.id, input)}
        />
      ) : null}
      {room && detailPost ? (
        <PageAreaOverlay onClose={closeDetail}>
          <PostDetailPanel title="글 상세" subtitle={formatDocumentNoSubtitle(detailPost.docNo)} onClose={closeDetail}>
            <WorkspaceFeedPost
              room={viewRoom ?? room}
              post={detailPost}
              currentUserId={userId}
              canWrite={canWrite}
              mentionOptions={mentionOptions}
              onAddComment={handleAddComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
              onDownloadAttachment={handleDownload}
              onEditPost={(target) => setEditingPostId(target.id)}
              onSharePost={(target) => void copyPostLink(target.id)}
            />
          </PostDetailPanel>
        </PageAreaOverlay>
      ) : null}
      <RoomSettingsDialog
        open={settingsTarget !== null}
        room={settingsTarget === 'edit' ? room : null}
        defaultMember={defaultMember}
        onClose={() => setSettingsTarget(null)}
        onSave={handleSaveRoom}
      />
    </Box>
  );
}

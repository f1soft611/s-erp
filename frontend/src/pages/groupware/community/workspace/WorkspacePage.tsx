import { RoomGanttView } from './components/RoomGanttView';
import { RoomSheetView } from './components/RoomSheetView';
import { KanbanGroupHeader } from './components/KanbanGroupHeader';
import { groupColumnId, groupValueOf, useKanbanGroups } from './hooks/useKanbanGroups';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MenuIcon from '@mui/icons-material/Menu';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { Alert, Box, Button, Card, Drawer, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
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
import { RoomNav } from '../works/components/RoomNav';
import { buildNavSections, navKey, type NavItem } from '../works/data/roomNav';
import { useRoomFavorites } from '../works/hooks/useRoomFavorites';
import { useRoomUnread } from '../works/hooks/useRoomUnread';
import { useRoomNavPrefs } from '../works/hooks/useRoomNavPrefs';
import { RoomColorMark } from './components/RoomColorMark';
import { RoomSettingsDialog } from './components/RoomSettingsDialog';
import { WorkspaceFeedPost } from './components/WorkspaceFeedPost';
import { WorkspaceColumnSettings } from './components/WorkspaceColumnSettings';
import { isViewAvailable } from './data/roomViews';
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
import type { WorkspaceAttachment, WorkspaceMember, WorkspaceRoom, WorkspacePost } from './types/workspace.types';

type WorkspacePageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  selectedMenuPermissions?: MenuPermission;
};

// 알림 클릭은 주소에 ID를 두지 않고 라우터 state(`workspaceTarget`)로 넘긴다. 기존 `?roomId=`·`?commentId=` 주소도 계속 지원한다.
type WorkspaceTargetState = { roomId?: unknown; commentId?: unknown; postId?: unknown } | undefined;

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

// 방 알림은 글 하나를 가리키면 그 글 상세까지 연다.
const readRequestedPostId = (target: WorkspaceTargetState): string | null => {
  try {
    const value = typeof target?.postId === 'string' ? target.postId
      : new URLSearchParams(window.location.search).get('postId');
    return value && /^[1-9][0-9]*$/.test(value) ? value : null;
  } catch {
    return null;
  }
};

const errorMessage = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function WorkspacePage({ selectedModule, currentMenuName, content, selectedMenuPermissions }: WorkspacePageProps) {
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
      : readRequestedPostId(workspaceTarget);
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
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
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
    ? (viewByRoom[room.id] ?? readStoredViewMode(`workspace:${room.id}`, ['kanban', 'feed', 'list', 'file', 'grid', 'gantt']) ?? room.defaultView)
    : 'feed';
  const hasFields = (room?.fields?.length ?? 0) > 0;
  const hasPeriod = Boolean(room?.startFieldKey && room?.endFieldKey);
  const view: CommonViewMode =
    isViewAvailable(room, requestedView) ? requestedView : 'feed';
  const [ganttTotal, setGanttTotal] = useState(0);
  // 표 보기: 저장 전 변경이 있으면 화면을 벗어나기 전에 확인한다.
  const [sheetDirty, setSheetDirty] = useState(false);
  const [sheetTotal, setSheetTotal] = useState(0);
  const [sheetActions, setSheetActions] = useState<PermissionActionGroupDefinition[]>([]);
  const leaveGrid = async () =>
    !sheetDirty ||
    confirm({
      title: '저장하지 않은 변경이 있습니다',
      description: '이동하면 표에 입력한 내용이 사라집니다.',
      confirmLabel: '버리고 이동',
      cancelLabel: '계속 편집',
    });

  // 칸반 보기는 컬럼별로, 나머지 보기는 방 전체를 20건씩 불러온다. 보기를 바꾸면 해당 방식으로 다시 조회한다.
  const postsMode = view === 'kanban' && hasColumns ? 'columns' : 'flat';
  const columnIds = useMemo(() => (room ? room.columns.map((column) => column.id) : []), [room]);
  // 항목으로 묶으면 상태 컬럼 대신 값별 칸을 불러온다.
  const kanbanGroups = useKanbanGroups(userId, room);
  const groupField = postsMode === 'columns' ? kanbanGroups.field : null;
  const boardIds = groupField ? kanbanGroups.columns.map((column) => column.id) : columnIds;
  const postsState = useWorkspacePosts(room?.id ?? null, postsMode, boardIds, groupField?.columnId ?? null);
  const reloadGroups = kanbanGroups.reload;
  useEffect(() => {
    reloadGroups();
  }, [postsState.revision, reloadGroups]);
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
  const fillKanban = (view === 'kanban' || view === 'grid' || view === 'gantt') && isSplit && room !== null && !readDenied;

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
  const postCount = view === 'grid' ? sheetTotal : view === 'gantt' ? ganttTotal : filterActive ? visiblePosts.length : Math.max(serverTotal, visiblePosts.length);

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
    if (groupField) {
      const value = groupValueOf(columnId);
      const next = value === '' ? null : groupField.type === 'SELECT' ? value : Number(value);
      const updatedAt = findPost(postId)?.updatedAt;
      guarded(() => postsState.updateValues(postId, { [groupField.key]: next }, updatedAt), null, '카드를 이동하지 못했습니다.').catch(() => undefined);
      return;
    }
    guarded(() => postsState.movePost(postId, columnId), null, '카드를 이동하지 못했습니다.').catch(() => undefined);
  };

  // 첨부만 실패해 이미 저장된 글(savedPostId)은 새로 만들지 않고 그 글을 수정한다.
  // 작성 창이 투표·설문을 이어서 저장할 수 있게 저장한 글 번호를 돌려준다.
  const handleCreatePost = async (input: NewPostInput) => {
    const { savedPostId } = input;
    let postId = savedPostId;
    await guarded(
      async () => {
        if (savedPostId) await postsState.updatePost(savedPostId, input);
        else postId = (await postsState.createPost(input)).id;
      },
      '글을 등록했습니다.',
      '글을 등록하지 못했습니다.',
      false,
    );
    return postId;
  };

  const handleUpdatePost = (postId: string, input: NewPostInput) =>
    guarded(() => postsState.updatePost(postId, input), '글을 수정했습니다.', '글을 수정하지 못했습니다.', false);

  const handleDeletePost = async (target: WorkspacePost) => {
    const confirmed = await confirm({
      title: '글을 삭제할까요?',
      description: `'${target.title}' 글이 목록과 검색에서 사라집니다.`,
      confirmLabel: '삭제',
      cancelLabel: '취소',
    });
    if (!confirmed) return;
    await guarded(() => postsState.deletePost(target.id), '글을 삭제했습니다.', '글을 삭제하지 못했습니다.')
      .then(() => {
        if (detailPostId === target.id) closeDetail();
      })
      .catch(() => undefined);
  };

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

  const handleEditComment = (
    postId: string,
    commentId: string,
    html: string,
    files: File[],
    mentionedUserIds?: number[],
    mentionAll?: boolean,
  ) =>
    guarded(() => postsState.updateComment(postId, commentId, html, files, mentionedUserIds, mentionAll), '댓글을 수정했습니다.', '댓글을 수정하지 못했습니다.');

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

  const handleDeleteRoom = async (roomId: string) => {
    await roomsState.removeRoom(roomId, () => {
      setSettingsTarget(null);
      setDetailPostId(null);
      setSelectedRoomId(null);
      showSuccess('방을 삭제했습니다.');
    });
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
  // 표의 행은 불러온 글 목록 밖일 수 있어 단건으로 가져와 연다.
  const openSheetPost = (postId: string) => {
    notified.open(postId).then(() => setDetailPostId(postId)).catch((reason) => showError(errorMessage(reason, '글을 열지 못했습니다.')));
  };
  const closeDetail = () => {
    setDetailPostId(null);
    notified.clear();
  };

  const pageActionGroups: PermissionActionGroupDefinition[] = [
    // 표 보기에서는 글 작성 대신 행 추가·조회·저장을 쓴다.
    ...(view === 'grid' ? sheetActions : []),
    ...(room && canWrite && view !== 'grid'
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
            actions: [{
              key: 'room-settings',
              label: '방 설정',
              icon: SettingsOutlined,
              onClick: () => void leaveGrid().then((leave) => {
                if (leave) setSettingsTarget('edit');
              }),
            }],
          },
        ]
      : []),
  ];

  const [menuKeyword, setMenuKeyword] = useState('');
  const [sheetFilterSlot, setSheetFilterSlot] = useState<HTMLDivElement | null>(null);
  // 화면을 돌려 배치가 바뀌면 열어 둔 서랍을 닫는다. 가리키던 버튼이 사라지기 때문이다.
  useEffect(() => {
    setMenuOpen(false);
  }, [isCompact]);
  const closeMenu = () => setMenuOpen(false);
  const selectRoom = async (roomId: string) => {
    closeMenu();
    if (await leaveGrid()) setSelectedRoomId(roomId);
  };
  const createRoom = async () => {
    if (await leaveGrid()) setSettingsTarget('new');
  };
  const favorites = useRoomFavorites(!readDenied);
  const unread = useRoomUnread(!readDenied, room?.id ?? null);
  const selectedKey = room ? navKey({ type: 'ROOM', id: room.id }) : null;
  const navPrefs = useRoomNavPrefs(userId, selectedKey);
  const navItems: NavItem[] = [
    ...roomsState.rooms.map((item): NavItem => ({ type: 'ROOM', id: item.id, name: item.name, color: item.color })),
  ];
  const selectNavItem = (item: NavItem) => void selectRoom(item.id);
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
      // 항목으로 묶으면 칸을 컬럼처럼 넘기고, 글은 항목 값이 가리키는 칸에 놓는다.
      const boardRoom = groupField ? { ...activeRoom, columns: kanbanGroups.columns } : activeRoom;
      const boardPosts = groupField
        ? visiblePosts.map((post) => ({ ...post, columnId: groupColumnId(groupField.key, post.values?.[groupField.key]) }))
        : visiblePosts;
      const boardPrefs = groupField
        ? { ...prefs, hiddenColumnIds: [], collapsedColumnIds: kanbanGroups.prefs.collapsed, columnOrder: boardIds }
        : prefs;
      const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
      return (
        <KanbanBoard
          room={boardRoom}
          posts={boardPosts}
          prefs={boardPrefs}
          renderColumnHeader={groupField ? (column) => (
            <KanbanGroupHeader
              column={column}
              group={kanbanGroups.groups.find((group) => groupColumnId(groupField.key, group.value) === column.id)}
              showPhoto={groupField.type === 'USER'}
              onColorChange={(color) => {
                const { [column.id]: _previous, ...rest } = kanbanGroups.prefs.colors;
                kanbanGroups.update({ colors: color ? { ...rest, [column.id]: color } : rest });
              }}
            />
          ) : undefined}
          canWrite={canWrite}
          layout={isNarrow ? 'tabs' : 'board'}
          fillHeight={fillKanban}
          onMovePost={handleMovePost}
          onOpenPost={setDetailPostId}
          currentUserId={userId}
          onEditPost={setEditingPostId}
          editAnyPost={(activeRoom.fields?.length ?? 0) > 0}
          columnStats={postsState.columns}
          onLoadMore={(columnId) => void loadMore(columnId)}
          onToggleCollapse={(columnId) =>
            groupField
              ? kanbanGroups.update({ collapsed: toggleIn(kanbanGroups.prefs.collapsed, columnId) })
              : updatePrefs({ collapsedColumnIds: toggleIn(prefs.collapsedColumnIds, columnId) })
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
            onDeletePost={(target) => void handleDeletePost(target)}
            onSharePost={(target) => void copyPostLink(target.id)}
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
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1, minWidth: 0 }}>
          <RoomColorMark color={room.color} />
          <Typography variant="subtitle1" component="h2" noWrap title={room.name} sx={{ fontWeight: 700 }}>
            {room.name}
          </Typography>
        </Stack>
        <PinnedViewToolbar
          enableKanbanView={hasColumns}
          enableFileView
          enableGridView={hasFields}
          enableGanttView={hasPeriod}
          pinnedCount={postCount}
          mode={view}
          onChange={(next) => {
            void leaveGrid().then((leave) => {
              if (!leave) return;
              writeStoredViewMode(`workspace:${room.id}`, next);
              setViewByRoom((current) => ({ ...current, [room.id]: next }));
            });
          }}
          countLabel="글"
          modeLabel="글 보기 방식"
          filterAction={
            <>
              {view === 'grid' || view === 'gantt' ? null : <WorkspaceFilterMenu prefs={prefs} onPrefsChange={updatePrefs} />}
              {view === 'grid' ? <Box ref={setSheetFilterSlot} sx={{ display: 'flex', minWidth: 0 }} /> : null}
              {view === 'kanban' && hasColumns ? (
                <WorkspaceColumnSettings
                  prefs={prefs}
                  columns={room.columns}
                  onPrefsChange={updatePrefs}
                  groupFields={kanbanGroups.fields}
                  groupKey={kanbanGroups.field?.key ?? ''}
                  onGroupChange={(fieldKey) => kanbanGroups.update({ fieldKey })}
                />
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
        {groupField && kanbanGroups.error ? (
          <Alert severity="error" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={kanbanGroups.reload}>재시도</Button>}>
            {kanbanGroups.error}
          </Alert>
        ) : null}
        {view === 'grid' ? (
          <RoomSheetView
            filterSlot={sheetFilterSlot}
            key={room.id}
            room={room}
            userId={userId}
            canWrite={canWrite}
            revision={postsState.revision}
            onOpenPost={openSheetPost}
            onDirtyChange={setSheetDirty}
            onTotalChange={setSheetTotal}
            onSaved={() => {
              void postsState.reload();
              kanbanGroups.reload();
            }}
            onActionsChange={setSheetActions}
          />
        ) : view === 'gantt' ? (
          <RoomGanttView
            key={room.id}
            room={room}
            revision={postsState.revision}
            onOpenPost={openSheetPost}
            onTotalChange={setGanttTotal}
          />
        ) : renderPosts(viewRoom ?? room)}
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
        placeholder="방 검색"
        value={menuKeyword}
        onChange={(event) => setMenuKeyword(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': '목록 검색' } }}
        sx={{ mb: 1.5 }}
      />
      {canCreateRoom ? (
        <Button fullWidth size="small" variant="outlined" startIcon={<AddOutlined />} sx={{ mb: 1.5 }}
          onClick={() => {
            closeMenu();
            void createRoom();
          }}>
          새로 만들기
        </Button>
      ) : null}
      {favorites.error ? (
        <Alert severity="error" sx={{ mb: 1 }}
          action={favorites.error.retry
            ? <Button color="inherit" size="small" onClick={() => void favorites.reload()}>재시도</Button>
            : undefined}>
          {favorites.error.text}
        </Alert>
      ) : null}
      <RoomNav
        sections={buildNavSections(navItems, favorites.favorites, navPrefs.recent, menuKeyword)}
        keyword={menuKeyword}
        selectedKey={selectedKey}
        favorites={favorites.favorites}
        favoritesLoading={favorites.loading}
        collapsed={navPrefs.collapsed}
        onToggleSection={navPrefs.toggleSection}
        onToggleFavorite={(item) => void favorites.toggle(item)}
        onSelect={selectNavItem}
        unread={unread}
      />
    </Card>
  );

  const currentName = room?.name ?? '협업방 선택';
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
        actionGroups={!readDenied && roomsState.pageError ? [] : pageActionGroups}
      />

      <PageLoadBoundary
        error={readDenied ? null : roomsState.pageError}
        loading={roomsState.pageLoading}
        label="Works"
        onRetry={() => void roomsState.reload()}
      >
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
      {readDenied ? null : isCompact ? renderCompactMenu() : renderMenu()}
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <Box sx={{ p: 2, boxSizing: 'border-box', ...(fillKanban ? { height: '100%' } : { minHeight: '100%' }) }}>
          <Box sx={fillKanban ? { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 } : {}}>
            {renderRoom()}
          </Box>
        </Box>
      </Box>
      </Box>
      </Box>
      </PageLoadBoundary>

      {confirmDialog}
      {room ? (
        <PostComposerDialog open={composerOpen} room={room} onClose={() => setComposerOpen(false)} onSubmit={handleCreatePost} />
      ) : null}
      {room && editingPost ? (
        <PostComposerDialog
          open
          room={room}
          post={editingPost}
          fieldsOnly={editingPost.authorId !== userId}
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
              onDeletePost={(target) => void handleDeletePost(target)}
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
        onDelete={room ? () => handleDeleteRoom(room.id) : undefined}
      />
    </Box>
  );
}

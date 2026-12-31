import { uploadEach } from '../../../../../shared/components/feed/attachmentUpload';
import { getStoredAuth } from '../../../../../shared/services/authService';
import {
  apiDelete,
  apiDownload,
  apiGet,
  apiGetBlob,
  apiPost,
  apiPostFormData,
  apiPut,
} from '../../../../../shared/services/apiClient';
import { fetchReactionSummaries } from '../../../../../shared/services/reaction.service';
import { isHexColor } from '../data/workspaceColors';
import { defaultPrefs, reconcilePrefs } from '../data/workspacePrefs';
import type {
  WorkspaceAttachment,
  WorkspaceColumn,
  WorkspaceComment,
  WorkspaceGroup,
  WorkspaceLevel,
  WorkspaceMember,
  WorkspacePost,
  WorkspaceRoom,
  WorkspaceViewMode,
  WorkspaceViewPrefs,
} from '../types/workspace.types';

// 화면은 이 파일의 함수만 사용한다. 서버 응답(사양서 4.1)의 숫자 ID는 여기서 문자열로 바꾼다.

const API = '/api/v1/groupware/workspace';
const PROFILE_API = '/api/v1/users/me/profile';
const USER_OPTIONS_API = '/api/v1/co/workflow/forms/users';

type Id = number | string;

type AttachmentApi = { fileId: Id; name: string; size?: number; type?: string; downloadUrl: string };
type CommentApi = {
  commentId: Id;
  parentCommentId?: Id | null;
  writerId: string;
  writerName?: string;
  writerProfileImage?: string | null;
  body?: string;
  createdAt: string;
  deleted?: boolean;
  commentType?: string | null;
  eventType?: string | null;
  attachments?: AttachmentApi[];
  replies?: CommentApi[];
};
type PostApi = {
  postId: Id;
  roomId: Id;
  title: string;
  docNo?: string | null;
  body?: string;
  columnId?: Id | null;
  writerId: string;
  writerName?: string;
  writerProfileImage?: string | null;
  createdAt: string;
  attachments?: AttachmentApi[];
  comments?: CommentApi[];
};
type MemberApi = { type: 'USER' | 'DEPARTMENT'; id: Id; name?: string };
type RoomApi = {
  roomId: Id;
  name: string;
  defaultView: WorkspaceViewMode;
  myLevel?: WorkspaceLevel;
  updatedAt?: string;
  columns?: Array<{ columnId: Id; name: string; color?: string | null }>;
  groups?: Array<{ groupId: Id; name: string; level: WorkspaceLevel; members?: MemberApi[] }>;
};

const toAttachment = (item: AttachmentApi): WorkspaceAttachment => ({
  fileId: String(item.fileId),
  name: item.name,
  size: Number(item.size ?? 0) || 0,
  type: item.type ?? '',
  downloadUrl: item.downloadUrl,
});

const toComment = (item: CommentApi): WorkspaceComment => ({
  id: String(item.commentId),
  authorId: item.writerId,
  authorName: item.writerName ?? '',
  authorProfileImage: item.writerProfileImage ?? null,
  body: item.body ?? '',
  createdAt: item.createdAt,
  replies: (item.replies ?? []).map(toComment),
  ...((item.attachments ?? []).length > 0 ? { attachments: (item.attachments ?? []).map(toAttachment) } : {}),
  ...(item.deleted ? { deleted: true } : {}),
  ...(item.commentType === 'SYSTEM' ? { systemEventType: item.eventType ?? '' } : {}),
});

const toPost = (item: PostApi): WorkspacePost => ({
  id: String(item.postId),
  roomId: String(item.roomId),
  title: item.title,
  ...(item.docNo ? { docNo: item.docNo } : {}),
  body: item.body ?? '',
  authorId: item.writerId,
  authorName: item.writerName ?? '',
  authorProfileImage: item.writerProfileImage ?? null,
  createdAt: item.createdAt,
  columnId: item.columnId == null ? null : String(item.columnId),
  attachments: (item.attachments ?? []).map(toAttachment),
  comments: (item.comments ?? []).map(toComment),
});

/** 글 목록·단건에 서버 좋아요·북마크 요약을 한 번에 붙인다. 조회 실패 시 0/false로 둔다. */
async function withReactions(posts: WorkspacePost[]): Promise<WorkspacePost[]> {
  const ids = posts.map((post) => Number(post.id)).filter((id) => Number.isSafeInteger(id) && id > 0);
  if (ids.length === 0) return posts;
  const summaries = await fetchReactionSummaries('WORKSPACE_POST', ids);
  return posts.map((post) => {
    const state = summaries[Number(post.id)];
    return { ...post, likeCount: state?.likeCount ?? 0, liked: state?.liked ?? false, bookmarked: state?.bookmarked ?? false };
  });
}

const toMember = (item: MemberApi): WorkspaceMember =>
  item.type === 'DEPARTMENT'
    ? { kind: 'department', departmentId: String(item.id), name: item.name }
    : { kind: 'user', userId: String(item.id), name: item.name };

const toRoom = (item: RoomApi): WorkspaceRoom => ({
  id: String(item.roomId),
  name: item.name,
  defaultView: item.defaultView,
  ...(item.myLevel ? { myLevel: item.myLevel } : {}),
  ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
  columns: (item.columns ?? []).map((column) => ({
    id: String(column.columnId),
    name: column.name,
    ...(column.color ? { color: column.color } : {}),
  })),
  groups: (item.groups ?? []).map((group) => ({
    id: String(group.groupId),
    name: group.name,
    level: group.level,
    members: (group.members ?? []).map(toMember),
  })),
});

// 서버가 만든 ID는 숫자 문자열이다. 방 설정 초안에서 새로 만든 컬럼·그룹은 임시 ID라 null로 보낸다.
const serverId = (id: string | null): number | null => (id !== null && /^\d+$/.test(id) ? Number(id) : null);

const toMemberRequest = (member: WorkspaceMember) =>
  member.kind === 'department'
    ? { type: 'DEPARTMENT' as const, id: Number(member.departmentId) }
    : { type: 'USER' as const, id: Number(member.userId) };

const toRoomRequest = (room: WorkspaceRoom) => ({
  name: room.name.trim(),
  defaultView: room.columns.length === 0 ? 'feed' : room.defaultView,
  ...(room.updatedAt ? { updatedAt: room.updatedAt } : {}),
  columns: room.columns.map((column: WorkspaceColumn) => ({
    columnId: serverId(column.id),
    name: column.name,
    color: column.color && isHexColor(column.color) ? column.color : null,
  })),
  groups: room.groups.map((group: WorkspaceGroup) => ({
    name: group.name,
    level: group.level,
    members: group.members.map(toMemberRequest),
  })),
});

/** 새 방의 기본 방 관리자로 넣을 로그인 사용자. 프로필을 못 받으면 null이며 사용자가 직접 추가한다. */
export async function fetchCurrentMember(): Promise<WorkspaceMember | null> {
  // 내 프로필 API를 직접 호출해 대시보드 업무 서비스에 의존하지 않는다(업무 간 import 금지, ARCH-004).
  const profile = await apiGet<{ userId?: string; employeeId?: number | string | null; name?: string | null }>(PROFILE_API);
  const userId = String(profile.employeeId ?? '').trim();
  return /^[0-9]+$/.test(userId) ? { kind: 'user', userId, name: profile.name ?? profile.userId ?? '' } : null;
}

export async function listRooms(): Promise<WorkspaceRoom[]> {
  const result = await apiGet<{ items?: RoomApi[] }>(`${API}/rooms`);
  return (result.items ?? []).map(toRoom);
}

export async function saveRoom(room: WorkspaceRoom): Promise<WorkspaceRoom> {
  const id = serverId(room.id);
  const body = toRoomRequest(room);
  const result =
    id === null
      ? await apiPost<{ item: RoomApi }>(`${API}/rooms`, body)
      : await apiPut<{ item: RoomApi }>(`${API}/rooms/${id}`, body);
  return toRoom(result.item);
}

export const WORKSPACE_POST_PAGE_SIZE = 20;

export type WorkspacePostPage = {
  items: WorkspacePost[];
  /** 다음 페이지 커서. 마지막 페이지면 null. */
  nextCursor: string | null;
  /** 조건(방 전체 또는 컬럼)에 맞는 전체 글 건수. */
  totalCount: number;
  /** 컬럼 조건 없는 첫 조회에서만 채워지는 방 전체 컬럼별 건수. */
  columnCounts: Array<{ columnId: string; totalCount: number }>;
};

export type WorkspacePostPageQuery = {
  size?: number;
  cursor?: string | null;
  columnId?: string | null;
};

export async function listPosts(roomId: string, query: WorkspacePostPageQuery = {}): Promise<WorkspacePostPage> {
  const params = new URLSearchParams();
  params.set('size', String(query.size ?? WORKSPACE_POST_PAGE_SIZE));
  if (query.cursor) params.set('cursor', query.cursor);
  if (query.columnId) params.set('columnId', query.columnId);
  const result = await apiGet<{
    items?: PostApi[];
    nextCursor?: string | null;
    totalCount?: number;
    columnCounts?: Array<{ columnId: Id; totalCount: number }>;
  }>(`${API}/rooms/${roomId}/posts?${params.toString()}`);
  return {
    items: await withReactions((result.items ?? []).map(toPost)),
    nextCursor: result.nextCursor ?? null,
    totalCount: result.totalCount ?? 0,
    columnCounts: (result.columnCounts ?? []).map((item) => ({ columnId: String(item.columnId), totalCount: item.totalCount })),
  };
}

/** 알림의 댓글이 달린 방·글을 찾는다. 삭제됐거나 읽을 수 없는 방이면 서버가 404를 준다. */
export async function locateComment(commentId: string): Promise<{ roomId: string; postId: string }> {
  const result = await apiGet<{ roomId: Id; postId: Id }>(`${API}/comments/${commentId}/location`);
  return { roomId: String(result.roomId), postId: String(result.postId) };
}

/** 글 한 건(댓글·첨부 포함). 목록의 첫 페이지 밖에 있는 글도 열 수 있다. */
export async function getPost(postId: string): Promise<WorkspacePost> {
  const result = await apiGet<{ item: PostApi }>(`${API}/posts/${postId}`);
  return (await withReactions([toPost(result.item)]))[0];
}

const UPLOAD_FAILED = '첨부 파일을 올리지 못했습니다.';
const errorText = (reason: unknown) => (reason instanceof Error && reason.message ? reason.message : UPLOAD_FAILED);

async function uploadFile(path: string, file: File): Promise<WorkspaceAttachment[]> {
  const formData = new FormData();
  formData.append('files', file);
  const result = await apiPostFormData<{ items?: AttachmentApi[] }>(path, formData);
  return (result.items ?? []).map(toAttachment);
}

// 글·댓글은 먼저 저장되므로 첨부는 한 건씩 올리고, 실패한 파일만 다시 올릴 수 있게 한다.
async function uploadAfterSave(path: string, files: File[], onRetried?: () => void) {
  let reason: unknown;
  const { uploaded, failed } = await uploadEach(
    files,
    (file) => uploadFile(path, file).catch((error) => {
      reason = error;
      throw error;
    }),
    onRetried,
  );
  return { uploaded: uploaded.flat(), failed, reason };
}

/** 글은 저장됐고 첨부만 실패했다. 창은 postId 를 기억해 새 글을 또 만들지 않는다. */
export class PostAttachmentError extends Error {
  readonly postId: string;

  constructor(postId: string, reason: unknown) {
    super(`글은 저장했지만 첨부 파일을 올리지 못했습니다. ${errorText(reason)}`);
    this.postId = postId;
  }
}

export type PostCreateInput = {
  roomId: string;
  title: string;
  body: string;
  columnId: string | null;
  files: File[];
};

export async function createPost(input: PostCreateInput): Promise<WorkspacePost> {
  const result = await apiPost<{ item: PostApi }>(`${API}/rooms/${input.roomId}/posts`, {
    title: input.title.trim(),
    body: input.body,
    columnId: serverId(input.columnId),
  });
  const post = toPost(result.item);
  const { uploaded, failed, reason } = await uploadAfterSave(`${API}/posts/${post.id}/attachments`, input.files);
  if (failed.length > 0) throw new PostAttachmentError(post.id, reason);
  return { ...post, attachments: [...post.attachments, ...uploaded] };
}

export type PostUpdateInput = {
  title: string;
  body: string;
  columnId: string | null;
  files: File[];
  /** 수정 창에서 지운 기존 첨부의 파일 ID. */
  removedAttachmentIds: string[];
};

/** 작성자 본인만 글을 수정할 수 있다(서버가 판정). 댓글·작성자·작성일은 유지된다. */
export async function updatePost(postId: string, input: PostUpdateInput): Promise<WorkspacePost> {
  const result = await apiPut<{ item: PostApi }>(`${API}/posts/${postId}`, {
    title: input.title.trim(),
    body: input.body,
    columnId: serverId(input.columnId),
  });
  const post = toPost(result.item);
  const { uploaded, failed, reason } = await uploadAfterSave(`${API}/posts/${postId}/attachments`, input.files);
  if (failed.length > 0) throw new PostAttachmentError(postId, reason);
  for (const fileId of input.removedAttachmentIds) {
    await apiDelete(`${API}/posts/${postId}/attachments/${fileId}`);
  }
  const removed = new Set(input.removedAttachmentIds);
  return { ...post, attachments: [...post.attachments.filter((item) => !removed.has(item.fileId)), ...uploaded] };
}

export async function movePost(postId: string, columnId: string | null): Promise<WorkspacePost> {
  const result = await apiPut<{ item: PostApi }>(`${API}/posts/${postId}/column`, { columnId: serverId(columnId) });
  return toPost(result.item);
}

export async function addComment(
  postId: string,
  parentCommentId: string | null,
  body: string,
  files: File[] = [],
  mentionedUserIds: number[] = [],
  mentionAll = false,
  onUploadRetried?: () => void,
): Promise<WorkspaceComment> {
  const result = await apiPost<{ item: CommentApi }>(`${API}/posts/${postId}/comments`, {
    parentCommentId: serverId(parentCommentId),
    body: body.trim(),
    hasAttachments: files.length > 0,
    mentionedUserIds,
    mentionAll,
  });
  const comment = toComment(result.item);
  const { uploaded } = await uploadAfterSave(`${API}/posts/${postId}/comments/${comment.id}/attachments`, files, onUploadRetried);
  return uploaded.length > 0 ? { ...comment, attachments: [...(comment.attachments ?? []), ...uploaded] } : comment;
}

export async function updateComment(
  postId: string,
  commentId: string,
  body: string,
  files: File[] = [],
  onUploadRetried?: () => void,
): Promise<WorkspaceComment> {
  const result = await apiPut<{ item: CommentApi }>(`${API}/posts/${postId}/comments/${commentId}`, {
    body: body.trim(),
  });
  const comment = toComment(result.item);
  const { uploaded } = await uploadAfterSave(`${API}/posts/${postId}/comments/${commentId}/attachments`, files, onUploadRetried);
  return uploaded.length > 0 ? { ...comment, attachments: [...(comment.attachments ?? []), ...uploaded] } : comment;
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  await apiDelete(`${API}/posts/${postId}/comments/${commentId}`);
}

export function downloadAttachment(attachment: WorkspaceAttachment): Promise<void> {
  return apiDownload(attachment.downloadUrl, attachment.name);
}

/** 이미지 미리보기용. 내려받기 API는 인증이 필요해 blob으로 받는다. */
export function fetchAttachmentBlob(attachment: WorkspaceAttachment): Promise<Blob> {
  return apiGetBlob(attachment.downloadUrl);
}

// 사용자 번호는 테넌트 DB마다 따로 매겨져 테넌트코드로 구분한다. 예전 저장값은 없을 때만 이어받는다.
const legacyPrefsKey = (userId: string, roomId: string) => `s-erp:workspace:${userId}:prefs:${roomId}`;
const prefsKey = (userId: string, roomId: string) => {
  const tenantCode = getStoredAuth()?.tenantCode;
  return tenantCode ? `s-erp:workspace:${tenantCode}:${userId}:prefs:${roomId}` : legacyPrefsKey(userId, roomId);
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export function loadPrefs(userId: string, room: WorkspaceRoom): WorkspaceViewPrefs {
  const base = defaultPrefs(room.columns);
  try {
    const raw = localStorage.getItem(prefsKey(userId, room.id))
      ?? localStorage.getItem(legacyPrefsKey(userId, room.id));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<WorkspaceViewPrefs>;
    const prefs: WorkspaceViewPrefs = {
      hiddenColumnIds: isStringArray(parsed.hiddenColumnIds) ? parsed.hiddenColumnIds : [],
      collapsedColumnIds: isStringArray(parsed.collapsedColumnIds) ? parsed.collapsedColumnIds : [],
      columnOrder: isStringArray(parsed.columnOrder) ? parsed.columnOrder : base.columnOrder,
      columnColors:
        parsed.columnColors && typeof parsed.columnColors === 'object'
          ? Object.fromEntries(Object.entries(parsed.columnColors).filter(([, color]) => isHexColor(color)))
          : {},
      onlyMine: parsed.onlyMine === true,
      keyword: typeof parsed.keyword === 'string' ? parsed.keyword : '',
    };
    return reconcilePrefs(prefs, room.columns);
  } catch {
    return base;
  }
}

export function savePrefs(userId: string, roomId: string, prefs: WorkspaceViewPrefs): void {
  try {
    localStorage.setItem(prefsKey(userId, roomId), JSON.stringify(prefs));
  } catch {
    // 저장이 막혀도 화면은 계속 동작한다.
  }
}

/** 방을 읽을 수 있는 멘션 가능 사용자 ID(본인 제외). */
export type WorkspaceMentionCandidate = { userId: number; name: string; departmentName: string };

/** 멘션 후보가 될 수 있는 사원 목록(사원 선택 목록 API). 방 접근 가능 여부는 listMentionUserIds로 거른다. */
export async function listMentionCandidates(): Promise<WorkspaceMentionCandidate[]> {
  const result = await apiGet<{ resultList?: Array<{ userId?: unknown; userNm?: unknown; departmentNm?: unknown }> }>(USER_OPTIONS_API);
  return (result.resultList ?? []).flatMap((row) => {
    const userId = Number(row.userId);
    return Number.isSafeInteger(userId) && userId > 0
      ? [{ userId, name: String(row.userNm ?? ''), departmentName: String(row.departmentNm ?? '') }]
      : [];
  });
}

export async function listMentionUserIds(roomId: string): Promise<number[]> {
  const result = await apiGet<{ resultList?: unknown[] }>(`${API}/rooms/${roomId}/mention-users`);
  return (result.resultList ?? []).flatMap((value) => {
    const userId = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
    return Number.isSafeInteger(userId) && userId > 0 ? [userId] : [];
  });
}

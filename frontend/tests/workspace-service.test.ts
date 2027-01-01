import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
  apiPostFormData: vi.fn(),
  apiDownload: vi.fn(),
  apiGetBlob: vi.fn(),
}));
vi.mock('../src/shared/services/apiClient', () => api);


import {
  addComment,
  createPost,
  deleteComment,
  downloadAttachment,
  fetchAttachmentBlob,
  fetchCurrentMember,
  getPost,
  locateComment,
  listMentionCandidates,
  listMentionUserIds,
  listPosts,
  listRooms,
  loadPrefs,
  movePost,
  savePrefs,
  saveRoom,
  deleteRoom,
  updateComment,
  updatePost,
} from '../src/pages/groupware/community/workspace/services/workspace.service';
import type { WorkspaceRoom } from '../src/pages/groupware/community/workspace/types/workspace.types';

const BASE = '/api/v1/groupware/workspace';

const roomApi = {
  roomId: 7,
  name: '영업팀 협업',
  defaultView: 'kanban',
  myLevel: 'admin',
  updatedAt: '2026-11-30T09:00:00',
  columns: [
    { columnId: 11, name: '요청', color: '#ef4444' },
    { columnId: 12, name: '진행중', color: null },
  ],
  groups: [
    {
      groupId: 101,
      name: '관리자',
      level: 'admin',
      members: [
        { type: 'USER', id: 3, name: '박지훈' },
        { type: 'DEPARTMENT', id: 9, name: '생산팀' },
      ],
    },
  ],
};

const attachmentApi = { fileId: 55, name: 'a.pdf', size: 10, type: 'application/pdf', downloadUrl: `${BASE}/posts/1/attachments/55/download` };

describe('workspace service', () => {
  beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset());
    localStorage.clear();
  });

  it('maps rooms from the server with string ids, member kinds and the server-decided level', async () => {
    api.apiGet.mockResolvedValue({ items: [roomApi] });
    const [room] = await listRooms();
    expect(api.apiGet).toHaveBeenCalledWith(`${BASE}/rooms`);
    expect(room).toEqual({
      id: '7',
      name: '영업팀 협업',
      defaultView: 'kanban',
      myLevel: 'admin',
      updatedAt: '2026-11-30T09:00:00',
      columns: [
        { id: '11', name: '요청', color: '#ef4444' },
        { id: '12', name: '진행중' },
      ],
      groups: [
        {
          id: '101',
          name: '관리자',
          level: 'admin',
          members: [
            { kind: 'user', userId: '3', name: '박지훈' },
            { kind: 'department', departmentId: '9', name: '생산팀' },
          ],
        },
      ],
    });
  });

  it('creates a new room with POST, sending temporary ids as null and members as type/id', async () => {
    api.apiPost.mockResolvedValue({ item: roomApi });
    const draft: WorkspaceRoom = {
      id: 'room-temp-1',
      name: ' 새 방 ',
      defaultView: 'kanban',
      columns: [
        { id: 'col-temp-1', name: '할 일', color: '#22c55e' },
        { id: 'col-temp-2', name: '메모', color: 'red' },
      ],
      groups: [
        {
          id: 'g-temp',
          name: '관리자',
          level: 'admin',
          members: [
            { kind: 'user', userId: '3', name: '박지훈' },
            { kind: 'department', departmentId: '9', name: '생산팀' },
          ],
        },
      ],
    };
    const saved = await saveRoom(draft);
    expect(api.apiPut).not.toHaveBeenCalled();
    expect(api.apiPost).toHaveBeenCalledWith(`${BASE}/rooms`, {
      name: '새 방',
      defaultView: 'kanban',
      notify: false,
      columns: [
        { columnId: null, name: '할 일', color: '#22c55e' },
        { columnId: null, name: '메모', color: null },
      ],
      groups: [
        {
          name: '관리자',
          level: 'admin',
          members: [
            { type: 'USER', id: 3 },
            { type: 'DEPARTMENT', id: 9 },
          ],
        },
      ],
    });
    expect(saved.id).toBe('7');
  });

  it('updates an existing room with PUT, keeping server column ids and the updatedAt for the conflict check', async () => {
    api.apiPut.mockResolvedValue({ item: roomApi });
    api.apiGet.mockResolvedValue({ items: [roomApi] });
    const [room] = await listRooms();
    await saveRoom({ ...room, columns: [] });
    const [path, body] = api.apiPut.mock.calls[0];
    expect(path).toBe(`${BASE}/rooms/7`);
    expect(body).toMatchObject({ updatedAt: '2026-11-30T09:00:00', columns: [], defaultView: 'feed' });
    await saveRoom(room);
    expect(api.apiPut.mock.calls[1][1].columns).toEqual([
      { columnId: 11, name: '요청', color: '#ef4444' },
      { columnId: 12, name: '진행중', color: null },
    ]);
  });

  it('lets the server message reach the caller when saving a room is rejected', async () => {
    api.apiPut.mockRejectedValue(new Error('다른 사용자가 방 설정을 먼저 저장했습니다. 다시 열어 주세요.'));
    await expect(saveRoom({ ...roomWithId(), id: '7' })).rejects.toThrow('다른 사용자가');
  });

  it('maps posts with writer, comments, replies, deleted markers and attachments', async () => {
    api.apiGet.mockResolvedValue({
      items: [
        {
          postId: 1001,
          roomId: 7,
          title: '글',
          body: '<p>본문</p>',
          columnId: null,
          writerId: 'kim',
          writerName: '김민수',
          writerProfileImage: '/img/kim.png',
          createdAt: '2026-11-26T09:12:00',
          attachments: [attachmentApi],
          comments: [
            {
              commentId: 9001,
              parentCommentId: null,
              writerId: 'lee',
              writerName: '이서연',
              body: '',
              createdAt: '2026-11-26T09:40:00',
              deleted: true,
              attachments: [],
              replies: [{ commentId: 9002, parentCommentId: 9001, writerId: 'kim', writerName: '김민수', body: '답', createdAt: '2026-11-26T09:50:00', attachments: [attachmentApi], replies: [] }],
            },
          ],
        },
      ],
    });
    const page = await listPosts('7');
    const [post] = page.items;
    expect(api.apiGet).toHaveBeenCalledWith(`${BASE}/rooms/7/posts?size=20`);
    expect(page).toMatchObject({ nextCursor: null, totalCount: 0, columnCounts: [] });
    expect(post).toMatchObject({ id: '1001', roomId: '7', columnId: null, authorId: 'kim', authorName: '김민수', authorProfileImage: '/img/kim.png' });
    expect(post.attachments[0]).toEqual({ fileId: '55', name: 'a.pdf', size: 10, type: 'application/pdf', downloadUrl: attachmentApi.downloadUrl });
    expect(post.comments[0]).toMatchObject({ id: '9001', deleted: true, authorId: 'lee' });
    expect(post.comments[0].replies[0]).toMatchObject({ id: '9002' });
    expect(post.comments[0].replies[0].attachments?.[0].fileId).toBe('55');
  });

  it('locates a comment and fetches one post with its comments and attachments', async () => {
    api.apiGet.mockResolvedValueOnce({ roomId: 1, postId: 32 });
    await expect(locateComment('542')).resolves.toEqual({ roomId: '1', postId: '32' });
    expect(api.apiGet).toHaveBeenLastCalledWith(`${BASE}/comments/542/location`);

    api.apiGet.mockResolvedValueOnce({
      item: {
        postId: 32, roomId: 1, title: '글', body: '<p>본문</p>', columnId: 2, writerId: 'kim', writerName: '김민수',
        createdAt: '2026-11-30T10:00:00', attachments: [attachmentApi],
        comments: [{ commentId: 542, writerId: 'lee', body: '<p>댓글</p>', createdAt: '2026-11-30T10:05:00', replies: [] }],
      },
    });
    const post = await getPost('32');
    expect(api.apiGet).toHaveBeenCalledWith(`${BASE}/posts/32`);
    expect(post).toMatchObject({ id: '32', roomId: '1', columnId: '2', authorName: '김민수' });
    expect(post.attachments[0].fileId).toBe('55');
    expect(post.comments[0]).toMatchObject({ id: '542', authorId: 'lee' });
    expect(post.comments[0].systemEventType).toBeUndefined();
  });

  it('merges the server like/bookmark state into listed and single posts', async () => {
    api.apiGet.mockImplementation(async (path: string) => {
      if (path.includes('/common/reactions/summary')) {
        return { items: { '1001': { likeCount: 3, liked: true, bookmarked: false } } };
      }
      if (path.includes('/posts/1001')) {
        return { item: { postId: 1001, roomId: 7, title: '글', body: '', writerId: 'kim', createdAt: '2026-11-30T10:00:00' } };
      }
      return {
        items: [
          { postId: 1001, roomId: 7, title: '글', body: '', writerId: 'kim', createdAt: '2026-11-30T10:00:00' },
          { postId: 1002, roomId: 7, title: '다른 글', body: '', writerId: 'kim', createdAt: '2026-11-30T10:01:00' },
        ],
      };
    });

    const page = await listPosts('7');
    expect(page.items[0]).toMatchObject({ likeCount: 3, liked: true, bookmarked: false });
    expect(page.items[1]).toMatchObject({ likeCount: 0, liked: false, bookmarked: false });
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/common/reactions/summary?targetType=WORKSPACE_POST&ids=1001%2C1002');

    const post = await getPost('1001');
    expect(post).toMatchObject({ likeCount: 3, liked: true });
    api.apiGet.mockReset();
  });

  it('keeps the event type only for system comments', async () => {
    api.apiGet.mockResolvedValueOnce({
      item: {
        postId: 32, roomId: 1, title: '글', body: '', writerId: 'kim', createdAt: '2026-11-30T10:00:00',
        comments: [
          { commentId: 1, writerId: 'kim', body: '변경', createdAt: '2026-11-30T10:05:00', commentType: 'SYSTEM', eventType: 'DOC_UPDATED', replies: [] },
          { commentId: 2, writerId: 'lee', body: '댓글', createdAt: '2026-11-30T10:06:00', commentType: 'USER', replies: [] },
        ],
      },
    });
    const post = await getPost('32');
    expect(post.comments[0].systemEventType).toBe('DOC_UPDATED');
    expect(post.comments[1].systemEventType).toBeUndefined();
  });

  it('requests a page with size, cursor and column and maps cursor, totals and column counts', async () => {
    api.apiGet.mockResolvedValue({ items: [], nextCursor: 'abc', totalCount: 45, columnCounts: [{ columnId: 11, totalCount: 7 }] });
    const page = await listPosts('7', { size: 20, cursor: 'c1', columnId: '11' });
    expect(api.apiGet).toHaveBeenLastCalledWith(`${BASE}/rooms/7/posts?size=20&cursor=c1&columnId=11`);
    expect(page).toEqual({ items: [], nextCursor: 'abc', totalCount: 45, columnCounts: [{ columnId: '11', totalCount: 7 }] });
  });

  it('creates a post, then uploads its files as multipart and returns them on the post', async () => {
    api.apiPost
      .mockResolvedValueOnce({ item: { postId: 20, roomId: 7, title: '새 글', body: '본문', columnId: 11, writerId: 'kim', createdAt: '2026-11-30T10:00:00' } });
    api.apiPostFormData.mockResolvedValue({ items: [attachmentApi] });
    const file = new File(['hello'], 'a.pdf', { type: 'application/pdf' });
    const created = await createPost({ roomId: '7', title: ' 새 글 ', body: '본문', columnId: '11', files: [file] });
    expect(api.apiPost).toHaveBeenCalledWith(`${BASE}/rooms/7/posts`, { title: '새 글', body: '본문', columnId: 11 });
    const [path, formData] = api.apiPostFormData.mock.calls[0];
    expect(path).toBe(`${BASE}/posts/20/attachments`);
    expect((formData as FormData).getAll('files')).toEqual([file]);
    expect(created.attachments.map((item) => item.fileId)).toEqual(['55']);
  });

  it('does not call the upload API when there are no files', async () => {
    api.apiPost.mockResolvedValue({ item: { postId: 20, roomId: 7, title: 't', columnId: null, writerId: 'kim', createdAt: 'x' } });
    await createPost({ roomId: '7', title: 't', body: '', columnId: null, files: [] });
    expect(api.apiPostFormData).not.toHaveBeenCalled();
  });

  it('tells the user the post was saved when only the attachment upload fails', async () => {
    api.apiPost.mockResolvedValue({ item: { postId: 20, roomId: 7, title: 't', columnId: null, writerId: 'kim', createdAt: 'x' } });
    api.apiPostFormData.mockRejectedValue(new Error('용량 초과'));
    await expect(
      createPost({ roomId: '7', title: 't', body: '', columnId: null, files: [new File(['x'], 'big.bin')] }),
    ).rejects.toThrow('글은 저장했지만 첨부 파일을 올리지 못했습니다. 용량 초과');
  });

  it('updates a post, deletes removed attachments and uploads new ones', async () => {
    api.apiPut.mockResolvedValue({ item: { postId: 20, roomId: 7, title: '수정', columnId: 12, writerId: 'kim', createdAt: 'x', attachments: [attachmentApi, { ...attachmentApi, fileId: 56 }] } });
    api.apiPostFormData.mockResolvedValue({ items: [{ ...attachmentApi, fileId: 57 }] });
    const updated = await updatePost('20', {
      title: ' 수정 ',
      body: '<p>수정</p>',
      columnId: '12',
      files: [new File(['n'], 'new.txt')],
      removedAttachmentIds: ['56'],
    });
    expect(api.apiPut).toHaveBeenCalledWith(`${BASE}/posts/20`, { title: '수정', body: '<p>수정</p>', columnId: 12 });
    expect(api.apiDelete).toHaveBeenCalledWith(`${BASE}/posts/20/attachments/56`);
    expect(updated.attachments.map((item) => item.fileId)).toEqual(['55', '57']);
  });

  it('moves a card with the column endpoint', async () => {
    api.apiPut.mockResolvedValue({ item: { postId: 20, roomId: 7, title: 't', columnId: 12, writerId: 'kim', createdAt: 'x' } });
    const moved = await movePost('20', '12');
    expect(api.apiPut).toHaveBeenCalledWith(`${BASE}/posts/20/column`, { columnId: 12 });
    expect(moved.columnId).toBe('12');
  });

  it('adds a comment or reply and uploads the comment attachments to the comment', async () => {
    api.apiPost.mockResolvedValue({ item: { commentId: 31, parentCommentId: 30, writerId: 'kim', body: '답글', createdAt: 'x', replies: [] } });
    api.apiPostFormData.mockResolvedValue({ items: [attachmentApi] });
    const created = await addComment('20', '30', ' 답글 ', [new File(['x'], 'a.pdf')]);
    expect(api.apiPost).toHaveBeenCalledWith(`${BASE}/posts/20/comments`, { parentCommentId: 30, body: '답글', hasAttachments: true, mentionedUserIds: [], mentionAll: false });
    expect(api.apiPostFormData.mock.calls[0][0]).toBe(`${BASE}/posts/20/comments/31/attachments`);
    expect(created.attachments?.[0].fileId).toBe('55');
    await addComment('20', null, '최상위');
    expect(api.apiPost).toHaveBeenLastCalledWith(`${BASE}/posts/20/comments`, { parentCommentId: null, body: '최상위', hasAttachments: false, mentionedUserIds: [], mentionAll: false });
  });

  it('edits and deletes a comment through the post comment endpoints', async () => {
    api.apiPut.mockResolvedValue({ item: { commentId: 31, writerId: 'kim', body: '수정본', createdAt: 'x', replies: [] } });
    const updated = await updateComment('20', '31', '<p>수정본</p>');
    expect(api.apiPut).toHaveBeenCalledWith(`${BASE}/posts/20/comments/31`, { body: '<p>수정본</p>' });
    expect(updated.body).toBe('수정본');
    await deleteComment('20', '31');
    expect(api.apiDelete).toHaveBeenCalledWith(`${BASE}/posts/20/comments/31`);
  });

  it('downloads and previews an attachment through its authenticated download url', async () => {
    const attachment = { fileId: '55', name: 'a.pdf', size: 10, type: 'application/pdf', downloadUrl: attachmentApi.downloadUrl };
    await downloadAttachment(attachment);
    expect(api.apiDownload).toHaveBeenCalledWith(attachmentApi.downloadUrl, 'a.pdf');
    api.apiGetBlob.mockResolvedValue(new Blob(['x']));
    await fetchAttachmentBlob(attachment);
    expect(api.apiGetBlob).toHaveBeenCalledWith(attachmentApi.downloadUrl);
  });

  it('uses the profile employee id as the default admin member only when it is a user id', async () => {
    api.apiGet.mockResolvedValue({ userId: 'kim', employeeId: 42, name: '김민수' });
    await expect(fetchCurrentMember()).resolves.toEqual({ kind: 'user', userId: '42', name: '김민수' });
    expect(api.apiGet).toHaveBeenLastCalledWith('/api/v1/users/me/profile');
    api.apiGet.mockResolvedValue({ userId: 'kim', employeeId: '', name: '김민수' });
    await expect(fetchCurrentMember()).resolves.toBeNull();
  });

  it('keeps no workspace data in localStorage; only per-login-user view prefs are stored', async () => {
    api.apiGet.mockResolvedValue({ items: [roomApi] });
    const [room] = await listRooms();
    savePrefs('kim', room.id, {
      hiddenColumnIds: ['12', 'gone'],
      collapsedColumnIds: [],
      columnOrder: ['12', 'gone', '11'],
      columnColors: {},
      onlyMine: true,
      keyword: '',
    });
    expect(Object.keys(localStorage)).toEqual(['s-erp:workspace:kim:prefs:7']);
    const mine = loadPrefs('kim', room);
    expect(mine.hiddenColumnIds).toEqual(['12']);
    expect(mine.columnOrder).toEqual(['12', '11']);
    expect(loadPrefs('lee', room).onlyMine).toBe(false);
  });

  it('ignores malformed personal colors when loading prefs', async () => {
    api.apiGet.mockResolvedValue({ items: [roomApi] });
    const [room] = await listRooms();
    localStorage.setItem(
      's-erp:workspace:kim:prefs:7',
      JSON.stringify({ columnColors: { 12: '#3b82f6', 11: 'javascript:alert(1)', gone: '#ef4444' } }),
    );
    expect(loadPrefs('kim', room).columnColors).toEqual({ 12: '#3b82f6' });
  });
});

function roomWithId(): WorkspaceRoom {
  return { id: 'x', name: '방', defaultView: 'feed', columns: [], groups: [] };
}

describe('workspace service mentions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads the mentionable user ids of a room as numbers', async () => {
    api.apiGet.mockResolvedValue({ resultList: [8, '9', 'x', -1] });
    await expect(listMentionUserIds('7')).resolves.toEqual([8, 9]);
    expect(api.apiGet).toHaveBeenCalledWith(`${BASE}/rooms/7/mention-users`);
  });

  it('loads mention candidates from the employee option API and drops rows without a numeric id', async () => {
    api.apiGet.mockResolvedValue({ resultList: [{ userId: '8', userNm: '이서연', departmentNm: '영업', profileImage: 'p.png' }, { userId: 'x', userNm: '무효' }] });
    await expect(listMentionCandidates()).resolves.toEqual([{ userId: 8, name: '이서연', departmentName: '영업', profileImage: 'p.png' }]);
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/workflow/forms/users');
  });

  it('sends mentions when a comment is edited', async () => {
    api.apiPut.mockResolvedValue({ item: { commentId: 31, writerId: 'kim', body: 'x', createdAt: 'x', replies: [] } });
    await updateComment('20', '31', '<p>@a</p>', [], undefined, [8], false);
    expect(api.apiPut).toHaveBeenCalledWith(`${BASE}/posts/20/comments/31`, { body: '<p>@a</p>', mentionedUserIds: [8], mentionAll: false });
  });

  it('sends the mentioned user ids and the mention-all flag with a comment', async () => {
    api.apiPost.mockResolvedValue({ item: { commentId: 31, writerId: 'kim', body: 'x', createdAt: 'x', replies: [] } });
    await addComment('20', null, '<p>@a</p>', [], [8, 9], true);
    expect(api.apiPost).toHaveBeenCalledWith(`${BASE}/posts/20/comments`, {
      parentCommentId: null,
      body: '<p>@a</p>',
      hasAttachments: false,
      mentionedUserIds: [8, 9],
      mentionAll: true,
    });
  });
});

describe('워크스페이스 화면 설정의 테넌트 구분', () => {
  it('테넌트마다 따로 저장하고, 기존 설정은 이어받는다', async () => {
    const { loadPrefs, savePrefs } = await import('../src/pages/groupware/community/workspace/services/workspace.service');
    const room = { id: '1', columns: [] } as never;
    window.localStorage.clear();
    window.localStorage.setItem('s-erp:workspace:5:prefs:1', JSON.stringify({ keyword: '기존' }));
    window.localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'T1111111111' }));
    expect(loadPrefs('5', room).keyword).toBe('기존');

    savePrefs('5', '1', { ...loadPrefs('5', room), keyword: '첫째' });
    window.localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'T2222222222' }));
    savePrefs('5', '1', { ...loadPrefs('5', room), keyword: '둘째' });
    window.localStorage.setItem('s-erp-auth', JSON.stringify({ tenantCode: 'T1111111111' }));
    expect(loadPrefs('5', room).keyword).toBe('첫째');
    window.localStorage.clear();
  });
});

describe('방 색상과 삭제', () => {
  it('색상을 읽고 보내며, 삭제는 방 API를 호출한다', async () => {
    api.apiGet.mockResolvedValueOnce({ items: [{ ...roomApi, color: '#1e88e5' }] });
    const [room] = await listRooms();
    expect(room.color).toBe('#1e88e5');
    api.apiPut.mockResolvedValueOnce({ item: roomApi });
    await saveRoom(room);
    expect(api.apiPut.mock.calls.at(-1)?.[1]).toMatchObject({ color: '#1e88e5' });
    await deleteRoom('7');
    expect(api.apiDelete).toHaveBeenCalledWith(`${BASE}/rooms/7`);
  });
});

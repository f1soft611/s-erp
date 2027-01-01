import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OwnerCommentHost } from '../src/shared/comments/useOwnerComments';

const commonMocks = vi.hoisted(() => ({
  createCommonComment: vi.fn(),
  deleteCommonComment: vi.fn(),
  deleteCommonFile: vi.fn(),
  downloadCommonFile: vi.fn(),
  fetchCommonComments: vi.fn(),
  uploadCommonFile: vi.fn(),
  updateCommonComment: vi.fn(),
}));

const apiMocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

describe('commonContentApi mentions', () => {
  beforeEach(() => {
    vi.resetModules();
    apiMocks.apiGet.mockReset();
    apiMocks.apiPost.mockReset();
  });

  it('createCommonComment_sendsMentionFields', async () => {
    vi.doMock('../src/shared/services/apiClient', () => ({
      apiDelete: vi.fn(),
      apiDownload: vi.fn(),
      apiGet: apiMocks.apiGet,
      apiGetBlob: vi.fn(),
      apiPost: apiMocks.apiPost,
      apiPostFormData: vi.fn(),
      apiPut: vi.fn(),
    }));
    const api = await vi.importActual<
      typeof import('../src/shared/services/commonContentApi')
    >('../src/shared/services/commonContentApi');
    apiMocks.apiPost.mockResolvedValue({ item: { commentId: 1 } });

    await api.createCommonComment('SALES_ORDER', 3, '<p>x</p>', undefined, {
      mentionedUserIds: [5, 6],
      mentionAll: false,
    });
    expect(apiMocks.apiPost.mock.calls[0][1]).toMatchObject({
      ownerType: 'SALES_ORDER',
      ownerId: 3,
      mentionedUserIds: [5, 6],
      mentionAll: false,
    });

    await api.createCommonComment('SALES_ORDER', 3, '<p>x</p>');
    const body = apiMocks.apiPost.mock.calls[1][1];
    expect('mentionedUserIds' in body).toBe(false);
    expect('mentionAll' in body).toBe(false);
  });

  it('fetchCommonMentionUsers_mapsRows', async () => {
    vi.doMock('../src/shared/services/apiClient', () => ({
      apiDelete: vi.fn(),
      apiDownload: vi.fn(),
      apiGet: apiMocks.apiGet,
      apiGetBlob: vi.fn(),
      apiPost: apiMocks.apiPost,
      apiPostFormData: vi.fn(),
      apiPut: vi.fn(),
    }));
    const api = await vi.importActual<
      typeof import('../src/shared/services/commonContentApi')
    >('../src/shared/services/commonContentApi');
    apiMocks.apiGet.mockResolvedValue({
      resultList: [
        { userId: 11, userNm: '홍길동', departmentNm: '영업팀' },
        { userId: 0, userNm: '무효' },
        { userId: 'abc', userNm: '무효2' },
        { userId: -3, userNm: '무효3' },
        { userId: '12', userNm: '김철수', self: true, profileImage: 'data:image/png;base64,AA==' },
      ],
    });
    const rows = await api.fetchCommonMentionUsers('SALES_ORDER', 3);
    expect(apiMocks.apiGet.mock.calls[0][0]).toBe(
      '/api/v1/common/comments/mention-users?ownerType=SALES_ORDER&ownerId=3',
    );
    expect(rows).toEqual([
      { userId: 11, name: '홍길동', departmentName: '영업팀', profileImage: undefined, highlightOnly: false },
      { userId: 12, name: '김철수', departmentName: undefined, profileImage: 'data:image/png;base64,AA==', highlightOnly: true },
    ]);
  });
});

describe('useOwnerComments', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.doMock('../src/shared/services/commonContentApi', () => commonMocks);
    commonMocks.createCommonComment.mockResolvedValue({
      commentId: 51,
      writerName: '사용자',
      content: '새 댓글',
    });
    commonMocks.uploadCommonFile.mockResolvedValue({
      fileId: 9,
      fileName: 'a.pdf',
    });
  });

  const host: OwnerCommentHost = {
    id: 3,
    commentCount: 0,
    comments: [],
  };

  it('useOwnerComments_usesGivenOwnerAndFileOwnerTypes', async () => {
    const { useOwnerComments } =
      await import('../src/shared/comments/useOwnerComments');
    const showSuccess = vi.fn();
    const { result } = renderHook(() => {
      const [items, setItems] = useState<OwnerCommentHost[]>([host]);
      const comments = useOwnerComments({
        ownerType: 'SALES_ORDER',
        fileOwnerType: 'SALES_ORDER_COMMENT',
        setItems,
        showError: vi.fn(),
        showSuccess,
      });
      return { items, comments };
    });
    const file = new File(['x'], 'a.pdf');
    await act(async () => {
      await result.current.comments.handleAddComment(
        3,
        '<p>새 댓글</p>',
        undefined,
        [file],
        undefined,
        { mentionedUserIds: [5], mentionAll: false },
      );
    });
    expect(commonMocks.createCommonComment).toHaveBeenCalledWith(
      'SALES_ORDER',
      3,
      '<p>새 댓글</p>',
      undefined,
      { mentionedUserIds: [5], mentionAll: false },
    );
    expect(commonMocks.uploadCommonFile).toHaveBeenCalledWith(
      'SALES_ORDER_COMMENT',
      51,
      file,
    );
    expect(result.current.items[0].commentCount).toBe(1);
    expect(showSuccess).toHaveBeenCalledWith('댓글이 등록되었습니다.');

    await act(async () => {
      await result.current.comments.handleDeleteComment(3, 51);
    });
    expect(commonMocks.deleteCommonComment).toHaveBeenCalledWith(
      'SALES_ORDER',
      3,
      51,
    );
    result.current.comments.handleDownloadCommentAttachment(51, '9', 'a.pdf');
    expect(commonMocks.downloadCommonFile).toHaveBeenCalledWith(
      'SALES_ORDER_COMMENT',
      51,
      '9',
      'a.pdf',
    );
  });

  it('useNoticeComments_delegatesWithNoticeTypes', async () => {
    const { useNoticeComments } =
      await import('../src/pages/groupware/community/notice/hooks/useNoticeComments');
    const showSuccess = vi.fn();
    const showError = vi.fn();
    const { result } = renderHook(() => {
      const [noticeItems, setNoticeItems] = useState<OwnerCommentHost[]>([
        host,
      ] as never);
      const comments = useNoticeComments({
        setNoticeItems: setNoticeItems as never,
        showError,
        showSuccess,
      });
      return { noticeItems, comments };
    });
    const file = new File(['x'], 'a.pdf');
    await act(async () => {
      await result.current.comments.handleAddComment(
        3,
        '<p>새 댓글</p>',
        undefined,
        [file],
      );
    });
    expect(commonMocks.createCommonComment).toHaveBeenCalledWith(
      'NOTICE',
      3,
      '<p>새 댓글</p>',
      undefined,
    );
    expect(commonMocks.uploadCommonFile).toHaveBeenCalledWith(
      'NOTICE_COMMENT',
      51,
      file,
    );
    expect(showSuccess).toHaveBeenCalledWith('댓글이 등록되었습니다.');

    commonMocks.createCommonComment.mockRejectedValueOnce(new Error('x'));
    await act(async () => {
      await expect(
        result.current.comments.handleAddComment(3, '<p>실패</p>'),
      ).rejects.toThrow();
    });
    expect(showError).toHaveBeenCalledWith('댓글 저장에 실패했습니다.');
  });
});

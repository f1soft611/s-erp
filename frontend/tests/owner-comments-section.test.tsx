import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMocks = vi.hoisted(() => ({
  fetchCommonComments: vi.fn(),
  fetchCommonMentionUsers: vi.fn(),
  createCommonComment: vi.fn(),
  deleteCommonComment: vi.fn(),
  fetchCommonFileBlob: vi.fn(),
}));
const notify = vi.hoisted(() => ({ showSuccess: vi.fn() }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const captured = vi.hoisted(() => ({ props: null as any }));

vi.mock('../src/shared/services/commonContentApi', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../src/shared/services/commonContentApi')
  >()),
  fetchCommonComments: apiMocks.fetchCommonComments,
  fetchCommonMentionUsers: apiMocks.fetchCommonMentionUsers,
  createCommonComment: apiMocks.createCommonComment,
  deleteCommonComment: apiMocks.deleteCommonComment,
  fetchCommonFileBlob: apiMocks.fetchCommonFileBlob,
}));
const authMocks = vi.hoisted(() => ({ getStoredAuth: vi.fn() }));
vi.mock('../src/shared/services/authService', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../src/shared/services/authService')
  >()),
  getStoredAuth: authMocks.getStoredAuth,
}));
vi.mock('../src/shared/context/notification', () => ({
  useNotification: () => ({
    showSuccess: notify.showSuccess,
    showError: vi.fn(),
    showWarning: vi.fn(),
    showInfo: vi.fn(),
  }),
}));
vi.mock('../src/shared/components/feed/CommentThread', async (importOriginal) => {
  const original = await importOriginal<
    typeof import('../src/shared/components/feed/CommentThread')
  >();
  const Real = original.CommentThread;
  return {
    ...original,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    CommentThread: (props: any) => {
      captured.props = props;
      return <Real {...props} />;
    },
  };
});

import { FeedLinkPreviews } from '../src/shared/components/feed/FeedLinkPreviews';
import { OwnerCommentsSection } from '../src/shared/components/feed/OwnerCommentsSection';
import { loadShortLinkPreview } from '../src/shared/components/feed/shortLinkPreview';

vi.mock('../src/shared/components/feed/shortLinkPreview', () => ({ loadShortLinkPreview: vi.fn() }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const page = (comments: any[] = []) => ({
  comments,
  hasPrevious: false,
  nextBeforeCommentId: null,
  resultCnt: comments.length,
});

describe('OwnerCommentsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    captured.props = null;
    authMocks.getStoredAuth.mockReturnValue({ userId: 'me' });
    apiMocks.fetchCommonMentionUsers.mockResolvedValue([
      { userId: 3, name: '홍길동' },
    ]);
    apiMocks.fetchCommonFileBlob.mockResolvedValue(new Blob(['img']));
    URL.createObjectURL = vi.fn(() => 'blob:comment-preview');
    URL.revokeObjectURL = vi.fn();
  });

  const withAttachment = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    attachments: any[],
    extra: Record<string, unknown> = {},
  ) =>
    page([
      {
        commentId: 1,
        content: '<p>사진 첨부</p>',
        writerName: '김',
        attachments,
        ...extra,
      },
    ]);

  it('section_imageAttachment_fetchesBlobAndShowsPreview_clickOpensViewer', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      withAttachment([{ fileId: 7, fileName: 'site.png', mimeType: 'image/png' }]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    const open = await screen.findByRole('button', {
      name: '댓글 이미지 미리보기 1: site.png',
    });
    expect(apiMocks.fetchCommonFileBlob).toHaveBeenCalledTimes(1);
    expect(apiMocks.fetchCommonFileBlob).toHaveBeenCalledWith(
      'SALES_ORDER_COMMENT',
      1,
      '7',
    );
    expect(screen.getByTestId('comment-image-previews-1')).toBeTruthy();
    fireEvent.click(open);
    const canvas = await screen.findByTestId('image-viewer-canvas');
    expect(canvas.querySelector('img')?.getAttribute('src')).toBe(
      'blob:comment-preview',
    );
    expect(canvas.querySelector('img')?.getAttribute('alt')).toBe('site.png');
  });

  it('section_imageBlobFailure_showsPreviewErrorText', async () => {
    apiMocks.fetchCommonFileBlob.mockRejectedValue(new Error('x'));
    apiMocks.fetchCommonComments.mockResolvedValue(
      withAttachment([{ fileId: 7, fileName: 'site.png', mimeType: 'image/png' }]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(
      await screen.findByText('이미지 미리보기를 불러오지 못했습니다.'),
    ).toBeTruthy();
  });

  it('section_nonImageAttachment_isNotFetched', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      withAttachment([
        { fileId: 8, fileName: 'a.pdf', mimeType: 'application/pdf' },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('a.pdf')).toBeTruthy();
    expect(apiMocks.fetchCommonFileBlob).not.toHaveBeenCalled();
    expect(screen.queryByTestId('comment-image-previews-1')).toBeNull();
  });

  it('section_sameImage_isFetchedOnce_acrossQuietReload', async () => {
    const withImage = withAttachment([
      { fileId: 7, fileName: 'site.png', mimeType: 'image/png' },
    ]);
    apiMocks.fetchCommonComments.mockResolvedValue(withImage);
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={0} />,
    );
    await screen.findByRole('button', { name: /댓글 이미지 미리보기 1/ });
    rerender(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={1} />,
    );
    await waitFor(() =>
      expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(2),
    );
    await screen.findByRole('button', { name: /댓글 이미지 미리보기 1/ });
    expect(apiMocks.fetchCommonFileBlob).toHaveBeenCalledTimes(1);
  });

  it('section_unmount_revokesPreviewUrl', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      withAttachment([{ fileId: 7, fileName: 'site.png', mimeType: 'image/png' }]),
    );
    const { unmount } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />,
    );
    await screen.findByRole('button', { name: /댓글 이미지 미리보기 1/ });
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:comment-preview');
  });

  it('section_loadsCommentsAndMentionCandidates', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      page([{ commentId: 1, content: '<p>첫 댓글</p>', writerName: '김' }]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('첫 댓글')).toBeTruthy();
    expect(apiMocks.fetchCommonComments).toHaveBeenCalledWith(
      'SALES_ORDER',
      5,
      { limit: 3 },
    );
    expect(apiMocks.fetchCommonMentionUsers).toHaveBeenCalledWith(
      'SALES_ORDER',
      5,
    );
    expect(screen.getByText('댓글 (1)')).toBeTruthy();
  });

  it('section_showsLoadingThenList', async () => {
    let resolve: (v: unknown) => void = () => undefined;
    apiMocks.fetchCommonComments.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(screen.getByLabelText('댓글 불러오는 중')).toBeTruthy();
    await act(async () => {
      resolve(
        page([{ commentId: 1, content: '<p>목록</p>', writerName: '김' }]),
      );
    });
    expect(await screen.findByText('목록')).toBeTruthy();
    expect(screen.queryByLabelText('댓글 불러오는 중')).toBeNull();
  });

  it('section_loadFailure_showsAlertInsideSection_keepsOtherContent', async () => {
    apiMocks.fetchCommonComments.mockRejectedValue(new Error('x'));
    render(
      <div>
        <p>다른 내용</p>
        <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />
      </div>,
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('댓글을 불러오지 못했습니다.');
    expect(screen.getByTestId('owner-comments-section').contains(alert)).toBe(
      true,
    );
    expect(screen.getByText('다른 내용')).toBeTruthy();
  });

  it('section_rendersSystemComment_withBadge_withoutEditDeleteReply', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      page([
        {
          commentId: 9,
          commentType: 'SYSTEM',
          eventType: 'DOC_CREATED',
          content: '수주가 등록되었습니다.',
          writerName: '시스템',
          writerId: 'me',
        },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect((await screen.findByTestId('system-event-badge')).textContent).toBe(
      '등록',
    );
    expect(screen.getByText('수주가 등록되었습니다.')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /수정|삭제|답글|메뉴/ }),
    ).toBeNull();
    expect(captured.props.comments[0].isEditable).toBe(false);
    expect(captured.props.comments[0].isSystemEvent).toBe(true);
  });

  it('section_submitsMentions_toCreateCommonComment', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(page());
    apiMocks.createCommonComment.mockResolvedValue({
      commentId: 11,
      content: '<p>@홍길동</p>',
      writerName: '김',
    });
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    await waitFor(() => expect(captured.props?.mentionOptions).toHaveLength(1));
    await act(async () => {
      await captured.props.onSubmitComment('<p>@홍길동</p>', [], [3], false);
    });
    expect(apiMocks.createCommonComment).toHaveBeenCalledWith(
      'SALES_ORDER',
      5,
      '<p>@홍길동</p>',
      undefined,
      { mentionedUserIds: [3], mentionAll: false },
    );
    expect(notify.showSuccess).toHaveBeenCalledWith('댓글이 등록되었습니다.');
  });

  const deferredLoads = () => {
    const resolvers: Record<number, (v: unknown) => void> = {};
    apiMocks.fetchCommonComments.mockImplementation(
      (_type: string, id: number) =>
        new Promise((resolve) => {
          resolvers[id] = resolve;
        }),
    );
    return resolvers;
  };
  const one = (id: number, text: string) =>
    page([{ commentId: id, content: `<p>${text}</p>`, writerName: '김' }]);

  it('section_ownerIdChange_reloads_clearsOldList', async () => {
    const resolvers = deferredLoads();
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />,
    );
    await waitFor(() => expect(resolvers[5]).toBeTruthy());
    await act(async () => {
      resolvers[5](one(1, 'A댓글'));
    });
    expect(await screen.findByText('A댓글')).toBeTruthy();

    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={6} />);
    await waitFor(() => expect(resolvers[6]).toBeTruthy());
    expect(screen.queryByText('A댓글')).toBeNull();
    expect(apiMocks.fetchCommonComments).toHaveBeenLastCalledWith(
      'SALES_ORDER',
      6,
      { limit: 3 },
    );
    expect(apiMocks.fetchCommonMentionUsers).toHaveBeenLastCalledWith(
      'SALES_ORDER',
      6,
    );
  });

  it('section_lateInitialResponseForOldOwner_isDiscarded', async () => {
    const resolvers = deferredLoads();
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />,
    );
    await waitFor(() => expect(resolvers[5]).toBeTruthy());
    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={6} />);
    await waitFor(() => expect(resolvers[6]).toBeTruthy());
    await act(async () => {
      resolvers[6](one(2, 'B댓글'));
    });
    await act(async () => {
      resolvers[5](one(1, 'A댓글'));
    });
    expect(screen.getByText('B댓글')).toBeTruthy();
    expect(screen.queryByText('A댓글')).toBeNull();
  });

  it('section_staleLoadPrevious_afterOwnerChange_isDiscarded', async () => {
    let resolvePrevious: (v: unknown) => void = () => undefined;
    apiMocks.fetchCommonComments.mockImplementation(
      (_type: string, id: number, options: { beforeCommentId?: number }) => {
        if (options.beforeCommentId !== undefined) {
          return new Promise((resolve) => {
            resolvePrevious = resolve;
          });
        }
        return Promise.resolve(
          id === 5
            ? {
                ...one(10, 'A최근'),
                hasPrevious: true,
                nextBeforeCommentId: 10,
                resultCnt: 3,
              }
            : one(20, 'B최근'),
        );
      },
    );
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />,
    );
    const button = await screen.findByRole('button', {
      name: /이전 댓글 보기/,
    });
    await act(async () => {
      button.click();
    });
    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={6} />);
    expect(await screen.findByText('B최근')).toBeTruthy();
    await act(async () => {
      resolvePrevious(one(9, 'A이전'));
    });
    expect(screen.queryByText('A이전')).toBeNull();
    expect(screen.getByText('B최근')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
  });

  const docUrl = window.location.origin + '/s/' + 'A'.repeat(22);

  it('section_forwardsRenderContentPreview_toThread_forCommentAndReply', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      page([
        {
          commentId: 1,
          content: '<p>본문</p>',
          writerName: '김',
        },
        { commentId: 2, parentCommentId: 1, content: '<p>답글내용</p>', writerName: '이' },
      ]),
    );
    const renderContentPreview = vi.fn((html: string) => (
      <div data-testid="preview-stub">{html}</div>
    ));
    render(
      <OwnerCommentsSection
        ownerType="SALES_ORDER"
        ownerId={5}
        renderContentPreview={renderContentPreview}
      />,
    );
    await screen.findByText('본문');
    fireEvent.click(screen.getAllByRole('button').find((b) => b.getAttribute('aria-expanded') === 'false')!);
    expect(captured.props.renderContentPreview).toBe(renderContentPreview);
    const htmls = screen.getAllByTestId('preview-stub').map((n) => n.textContent);
    expect(htmls).toContain('<p>본문</p>');
    expect(htmls).toContain('<p>답글내용</p>');
  });

  it('section_documentLinkInComment_rendersPreviewCard_viaFeedLinkPreviews', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      page([{ commentId: 1, content: '<p>' + docUrl + '</p>', writerName: '김' }]),
    );
    const resolveDocument = vi.fn();
    vi.mocked(loadShortLinkPreview).mockResolvedValue({
      label: '결재 문서', title: '공유 문서', subtitle: '업무연락', description: '',
    });
    render(
      <OwnerCommentsSection
        ownerType="SALES_ORDER"
        ownerId={5}
        renderContentPreview={(html) => (
          <FeedLinkPreviews html={html} resolveDocument={resolveDocument} />
        )}
      />,
    );
    expect(
      await screen.findByRole('link', { name: /공유 문서/ }),
    ).toBeTruthy();
    expect(resolveDocument).not.toHaveBeenCalled();
  });

  it('section_salesLinkInComment_rendersRegisteredLabelCard', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue(
      page([
        {
          commentId: 1,
          content: '<p>' + docUrl + '</p>',
          writerName: '김',
        },
      ]),
    );
    vi.mocked(loadShortLinkPreview).mockResolvedValue({
      label: '수주 문서', title: '수주번호', subtitle: '', description: '',
    });
    render(
      <OwnerCommentsSection
        ownerType="SALES_ORDER"
        ownerId={5}
        renderContentPreview={(html) => (
          <FeedLinkPreviews html={html} resolveDocument={vi.fn()} />
        )}
      />,
    );
    expect(await screen.findByRole('link', { name: /수주번호/ })).toBeTruthy();
  });

  it('section_loadsLatest3_showsRemainingCount_andHidesButtonWhenExhausted', async () => {
    const latest = [4, 5, 6].map((id) => ({
      commentId: id,
      content: '<p>최근' + id + '</p>',
      writerName: '김',
    }));
    apiMocks.fetchCommonComments.mockImplementation(
      (_t: string, _id: number, options: { beforeCommentId?: number }) =>
        Promise.resolve(
          options.beforeCommentId === undefined
            ? { comments: latest, hasPrevious: true, nextBeforeCommentId: 4, resultCnt: 6 }
            : {
                comments: [1, 2, 3].map((id) => ({
                  commentId: id,
                  content: '<p>이전' + id + '</p>',
                  writerName: '김',
                })),
                hasPrevious: false,
                nextBeforeCommentId: null,
                resultCnt: 6,
              },
        ),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    const button = await screen.findByRole('button', { name: '이전 댓글 보기 (3)' });
    expect(apiMocks.fetchCommonComments).toHaveBeenNthCalledWith(1, 'SALES_ORDER', 5, { limit: 3 });
    expect(screen.queryByText('이전1')).toBeNull();
    await act(async () => {
      button.click();
    });
    expect(await screen.findByText('이전1')).toBeTruthy();
    expect(screen.getByText('최근6')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
  });

  const rootsOf = (ids: number[], prefix: string) =>
    ids.map((id) => ({
      commentId: id,
      content: '<p>' + prefix + id + '</p>',
      writerName: '김',
    }));

  it('section_hasPreviousWithMissingResultCnt_stillShowsButtonWithoutNumber', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue({
      comments: rootsOf([4, 5, 6], '최근'),
      hasPrevious: true,
      nextBeforeCommentId: 4,
      resultCnt: 0,
    });
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    const button = await screen.findByRole('button', { name: '이전 댓글 보기' });
    expect(button.textContent).not.toMatch(/\(\d+\)/);
  });

  it('section_resultCnt10_with3Loaded_showsRemaining7', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue({
      comments: rootsOf([8, 9, 10], '최근'),
      hasPrevious: true,
      nextBeforeCommentId: 8,
      resultCnt: 10,
    });
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(
      await screen.findByRole('button', { name: '이전 댓글 보기 (7)' }),
    ).toBeTruthy();
  });

  it('section_remainingCountsRootsOnly_whenRepliesAreLoaded', async () => {
    apiMocks.fetchCommonComments.mockResolvedValue({
      comments: [
        ...rootsOf([8, 9, 10], '최근'),
        { commentId: 11, parentCommentId: 10, content: '<p>답글</p>', writerName: '이' },
      ],
      hasPrevious: true,
      nextBeforeCommentId: 8,
      resultCnt: 10,
    });
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(
      await screen.findByRole('button', { name: '이전 댓글 보기 (7)' }),
    ).toBeTruthy();
  });

  it('section_loadPreviousUsesCursor_keepsButtonUntilHasPreviousFalse', async () => {
    apiMocks.fetchCommonComments.mockImplementation(
      (_t: string, _id: number, options: { beforeCommentId?: number }) => {
        if (options.beforeCommentId === undefined) {
          return Promise.resolve({
            comments: rootsOf([8, 9, 10], '최근'),
            hasPrevious: true,
            nextBeforeCommentId: 8,
            resultCnt: 0,
          });
        }
        if (options.beforeCommentId === 8) {
          return Promise.resolve({
            comments: rootsOf([5, 6, 7], '중간'),
            hasPrevious: true,
            nextBeforeCommentId: 5,
            resultCnt: 0,
          });
        }
        return Promise.resolve({
          comments: rootsOf([2, 3, 4], '오래'),
          hasPrevious: false,
          nextBeforeCommentId: null,
          resultCnt: 0,
        });
      },
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    const firstButton = await screen.findByRole('button', { name: /이전 댓글 보기/ });
    await act(async () => {
      firstButton.click();
    });
    expect(await screen.findByText('중간5')).toBeTruthy();
    expect(apiMocks.fetchCommonComments).toHaveBeenLastCalledWith(
      'SALES_ORDER',
      5,
      expect.objectContaining({ beforeCommentId: 8 }),
    );
    await act(async () => {
      screen.getByRole('button', { name: /이전 댓글 보기/ }).click();
    });
    expect(await screen.findByText('오래2')).toBeTruthy();
    expect(apiMocks.fetchCommonComments).toHaveBeenLastCalledWith(
      'SALES_ORDER',
      5,
      expect.objectContaining({ beforeCommentId: 5 }),
    );
    expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
  });

  it('section_reloadKeyRefetch_refreshesHasPreviousAndCount', async () => {
    apiMocks.fetchCommonComments.mockResolvedValueOnce(one(1, '기존'));
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={0} />,
    );
    expect(await screen.findByText('기존')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
    apiMocks.fetchCommonComments.mockResolvedValueOnce({
      comments: rootsOf([8, 9, 10], '최근'),
      hasPrevious: true,
      nextBeforeCommentId: 8,
      resultCnt: 10,
    });
    rerender(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={1} />,
    );
    expect(
      await screen.findByRole('button', { name: '이전 댓글 보기 (7)' }),
    ).toBeTruthy();
  });

  it('section_onSettled_calledOnSuccess_andNoOwnSpinner', async () => {
    const onSettled = vi.fn();
    let resolve: (v: unknown) => void = () => undefined;
    apiMocks.fetchCommonComments.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} onSettled={onSettled} />);
    expect(screen.queryByLabelText('댓글 불러오는 중')).toBeNull();
    expect(onSettled).not.toHaveBeenCalled();
    await act(async () => { resolve(page([{ commentId: 1, content: '<p>x</p>', writerName: '김' }])); });
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith(5);
  });

  it('section_onSettled_calledOnFailure_withAlertInside', async () => {
    const onSettled = vi.fn();
    apiMocks.fetchCommonComments.mockRejectedValue(new Error('x'));
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} onSettled={onSettled} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onSettled).toHaveBeenCalledWith(5);
  });

  it('section_onSettled_ignoresStaleOwnerResponse', async () => {
    const onSettled = vi.fn();
    const resolvers = deferredLoads();
    const { rerender } = render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} onSettled={onSettled} />);
    await waitFor(() => expect(resolvers[5]).toBeTruthy());
    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={6} onSettled={onSettled} />);
    await waitFor(() => expect(resolvers[6]).toBeTruthy());
    await act(async () => { resolvers[5](one(1, 'A')); });
    expect(onSettled).not.toHaveBeenCalled();
    await act(async () => { resolvers[6](one(2, 'B')); });
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith(6);
  });

  it('section_reloadKeyChange_quietlyRefetches_withoutSpinnerOrSettled', async () => {
    const onSettled = vi.fn();
    apiMocks.fetchCommonComments.mockResolvedValueOnce(one(1, '기존'));
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={0} />,
    );
    expect(await screen.findByText('기존')).toBeTruthy();
    expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(1);
    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={0} />);
    expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(1);

    apiMocks.fetchCommonComments.mockResolvedValueOnce(
      page([
        { commentId: 2, content: '수주가 수정되었습니다.', writerName: '시스템', commentType: 'SYSTEM', eventType: 'DOC_UPDATED' },
        { commentId: 1, content: '<p>기존</p>', writerName: '김' },
      ]),
    );
    rerender(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={1} onSettled={onSettled} />,
    );
    expect(screen.queryByLabelText('댓글 불러오는 중')).toBeNull();
    expect(screen.getByText('기존')).toBeTruthy();
    expect(await screen.findByText('수주가 수정되었습니다.')).toBeTruthy();
    expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(2);
    expect(apiMocks.fetchCommonComments).toHaveBeenLastCalledWith('SALES_ORDER', 5, { limit: 3 });
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('section_reloadFailure_keepsExistingList_withoutAlert', async () => {
    apiMocks.fetchCommonComments.mockResolvedValueOnce(one(1, '기존'));
    const { rerender } = render(
      <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={0} />,
    );
    expect(await screen.findByText('기존')).toBeTruthy();
    apiMocks.fetchCommonComments.mockRejectedValueOnce(new Error('x'));
    rerender(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} reloadKey={1} />);
    await waitFor(() => expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(2));
    expect(screen.getByText('기존')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('section_deleteComment_updatesScreenOnly_noRefetch', async () => {
    apiMocks.deleteCommonComment.mockResolvedValue(undefined);
    apiMocks.fetchCommonComments.mockResolvedValueOnce(
      page([
        { commentId: 2, content: '<p>둘째</p>', writerName: '김', writerId: 'me' },
        { commentId: 1, content: '<p>첫째</p>', writerName: '김', writerId: 'me' },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('둘째')).toBeTruthy();
    await act(async () => {
      await captured.props.onDeleteComment(2);
    });
    expect(apiMocks.deleteCommonComment).toHaveBeenCalledWith('SALES_ORDER', 5, 2);
    expect(screen.queryByText('둘째')).toBeNull();
    expect(screen.getByText('첫째')).toBeTruthy();
    expect(screen.queryByLabelText('댓글 불러오는 중')).toBeNull();
    // 삭제는 화면에서만 반영하며 목록을 다시 조회하지 않는다.
    expect(apiMocks.fetchCommonComments).toHaveBeenCalledTimes(1);
  });

  it('section_deleteCommentWithoutReplies_removedFromScreenImmediately', async () => {
    apiMocks.deleteCommonComment.mockResolvedValue(undefined);
    apiMocks.fetchCommonComments.mockResolvedValueOnce(
      page([
        { commentId: 2, content: '<p>둘째</p>', writerName: '김', writerId: 'me' },
        { commentId: 1, content: '<p>첫째</p>', writerName: '김', writerId: 'me' },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('둘째')).toBeTruthy();
    await act(async () => {
      await captured.props.onDeleteComment(2);
    });
    expect(screen.queryByText('둘째')).toBeNull();
    expect(screen.queryByText(/작성자에 의해 삭제/)).toBeNull();
    expect(screen.getByText('첫째')).toBeTruthy();
  });

  it('section_deleteCommentWithReplies_keepsDeletedPlaceholder', async () => {
    apiMocks.deleteCommonComment.mockResolvedValue(undefined);
    apiMocks.fetchCommonComments.mockResolvedValueOnce(
      page([
        { commentId: 1, content: '<p>원댓글</p>', writerName: '김', writerId: 'me' },
        { commentId: 2, parentCommentId: 1, content: '<p>답글</p>', writerName: '이', writerId: 'x' },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('원댓글')).toBeTruthy();
    await act(async () => {
      await captured.props.onDeleteComment(1);
    });
    expect(screen.getByText(/작성자에 의해 삭제/)).toBeTruthy();
    expect(captured.props.comments[0].replies).toHaveLength(1);
  });

  it('section_deleteLastReplyOfDeletedParent_removesWholeThread_noPlaceholderFlash', async () => {
    apiMocks.deleteCommonComment.mockResolvedValue(undefined);
    apiMocks.fetchCommonComments.mockResolvedValueOnce(
      page([
        { commentId: 1, content: '[작성자에 의해 삭제 되었습니다.]', deletedYn: 'Y', writerName: '김' },
        { commentId: 2, parentCommentId: 1, content: '<p>답글</p>', writerName: '이', writerId: 'me' },
        { commentId: 3, content: '<p>다른댓글</p>', writerName: '박', writerId: 'x' },
      ]),
    );
    render(<OwnerCommentsSection ownerType="SALES_ORDER" ownerId={5} />);
    expect(await screen.findByText('다른댓글')).toBeTruthy();
    expect(screen.getByText(/작성자에 의해 삭제/)).toBeTruthy();
    await act(async () => {
      await captured.props.onDeleteComment(2);
    });
    expect(screen.queryByText(/작성자에 의해 삭제/)).toBeNull();
    expect(screen.getByText('다른댓글')).toBeTruthy();
    expect(captured.props.comments).toHaveLength(1);
  });
});

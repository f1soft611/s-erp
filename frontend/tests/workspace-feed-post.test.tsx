import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const thread = vi.hoisted(() => ({ props: null as null | Record<string, any> }));
const reactionApi = vi.hoisted(() => ({ setReaction: vi.fn(), fetchReactionSummaries: vi.fn() }));
vi.mock('../src/shared/services/reaction.service', () => reactionApi);

// 이미지 첨부 미리보기는 인증이 필요한 내려받기 API를 blob으로 받아 만든다.
vi.mock('../src/pages/groupware/community/workspace/services/workspace.service', () => ({
  fetchAttachmentBlob: vi.fn().mockResolvedValue(new Blob(['x'], { type: 'image/png' })),
}));

vi.mock('../src/shared/components/change-history/ChangeHistoryPanel', () => ({
  ChangeHistoryPanel: (props: { docType: string; docId: number }) => (
    <div data-testid="history-panel-stub">{props.docType}:{props.docId}</div>
  ),
}));

vi.mock('../src/shared/components/feed/CommentThread', () => ({
  CommentThread: (props: Record<string, any>) => {
    thread.props = props;
    return <div data-testid="comment-thread-stub" />;
  },
}));

vi.mock('../src/pages/groupware/documents/write/components/DocumentLinkPreviews', () => ({
  DocumentLinkPreviews: (props: { html: string }) => <div data-testid="link-previews-stub">{props.html}</div>,
}));

vi.mock('../src/shared/components/poll', () => ({
  PollSection: (props: { ownerType: string; ownerId: number }) => (
    <div data-testid="poll-section-stub">{props.ownerType}:{props.ownerId}</div>
  ),
}));

import { WorkspaceFeedPost } from '../src/pages/groupware/community/workspace/components/WorkspaceFeedPost';
import { attachment, createFixtureStore } from './fixtures/workspace';
import type { WorkspacePost } from '../src/pages/groupware/community/workspace/types/workspace.types';

const store = createFixtureStore();
const salesRoom = store.rooms[0];
const designRoom = store.rooms[1];
const IMAGE = 'data:image/png;base64,iVBORw0KGgo=';

const basePost = store.posts.find((post) => post.id === '1002') as WorkspacePost;
const imagePost: WorkspacePost = {
  ...basePost,
  id: 'post-img',
  body: `<p>현장 사진입니다</p><p><img src="${IMAGE}" alt="현장 사진"></p>`,
  attachments: [
    attachment('5101', 'photo.png', 4, 'image/png'),
    attachment('5102', 'spec.pdf', 99, 'application/pdf'),
  ],
};

const handlers = () => ({
  onAddComment: vi.fn().mockResolvedValue(undefined),
  onEditComment: vi.fn().mockResolvedValue(undefined),
  onDeleteComment: vi.fn().mockResolvedValue(undefined),
  onDownloadAttachment: vi.fn(),
});

const renderPost = (
  post: WorkspacePost,
  overrides: Partial<Parameters<typeof WorkspaceFeedPost>[0]> = {},
) => {
  const fns = handlers();
  render(
    <WorkspaceFeedPost
      room={salesRoom}
      post={post}
      currentUserId="u3"
      canWrite
      {...fns}
      {...overrides}
    />,
  );
  return fns;
};

describe('WorkspaceFeedPost', () => {
  it('shows the polls attached to the post', () => {
    renderPost(basePost);
    expect(screen.getByTestId('poll-section-stub')).toHaveTextContent('WORKSPACE_POST:1002');
  });

  it('shows the server like state and saves a toggle, rolling back with an error on failure', async () => {
    reactionApi.setReaction.mockReset();
    reactionApi.setReaction.mockRejectedValueOnce(new Error('boom'));
    renderPost({ ...basePost, id: '1002', likeCount: 2, liked: false, bookmarked: true });

    expect(screen.getByRole('button', { name: '좋아요 2' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '북마크 취소' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: '좋아요 2' }));
    expect(await screen.findByText('좋아요를 저장하지 못했습니다. 다시 시도해 주세요.')).toBeInTheDocument();
    expect(reactionApi.setReaction).toHaveBeenCalledWith('WORKSPACE_POST', 1002, 'LIKE', true);
    expect(screen.getByRole('button', { name: '좋아요 2' })).toHaveAttribute('aria-pressed', 'false');
  });

  beforeAll(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  beforeEach(() => {
    thread.props = null;
  });

  it('uses the shared feed card with author, date, status badge and title', () => {
    renderPost(basePost);
    const card = screen.getByTestId('workspace-feed-card');
    expect(within(card).getByText('박지훈')).toBeTruthy();
    expect(within(card).getByText('계약서 검토')).toBeTruthy();
    expect(within(card).getByText('진행중')).toBeTruthy();
  });

  it('paints the status badge with the column color', () => {
    const colored = { ...salesRoom, columns: salesRoom.columns.map((column) => (column.id === '12' ? { ...column, color: '#3b82f6' } : column)) };
    renderPost(basePost, { room: colored });
    expect(screen.getByText('진행중').closest('[data-column-color]')?.getAttribute('data-column-color')).toBe('#3b82f6');
  });

  it('shows no status badge for a room without columns', () => {
    renderPost({ ...basePost, columnId: null }, { room: designRoom });
    expect(screen.queryByText('진행중')).toBeNull();
  });

  it('collapses a body that has an image into text plus an image preview strip, and expands on demand', () => {
    renderPost(imagePost);
    const body = screen.getByTestId('workspace-post-body');
    expect(body.getAttribute('data-expanded')).toBe('false');
    expect(body.querySelector('img')).toBeNull();
    expect(screen.getByRole('button', { name: /본문 이미지 미리보기 1/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '더보기' }));
    const expanded = screen.getByTestId('workspace-post-body');
    expect(expanded.getAttribute('data-expanded')).toBe('true');
    expect(expanded.querySelector('img')?.getAttribute('src')).toBe(IMAGE);
  });

  it('opens the image viewer when a body image preview is clicked', () => {
    renderPost(imagePost);
    fireEvent.click(screen.getByRole('button', { name: /본문 이미지 미리보기 1/ }));
    expect(screen.getByRole('dialog', { name: '이미지 보기' })).toBeTruthy();
  });

  it('lists attachments with file icons only and delegates downloads', async () => {
    const { onDownloadAttachment } = renderPost(imagePost);
    const list = screen.getByTestId('workspace-attachment-list');
    expect(within(list).getByText('photo.png')).toBeTruthy();
    expect(within(list).getByText('spec.pdf')).toBeTruthy();
    await screen.findByRole('button', { name: '본문 이미지 미리보기 2: photo.png' });
    expect(within(list).queryByRole('img', { name: 'photo.png' })).toBeNull();
    fireEvent.click(within(list).getAllByRole('button', { name: '첨부 파일 다운로드' })[1]);
    expect(onDownloadAttachment).toHaveBeenCalledWith(imagePost.attachments[1]);
  });

  it('previews an image attachment in the strip under a collapsed body and enlarges it on click', async () => {
    renderPost({ ...imagePost, body: '<p>짧은 본문</p>' });
    fireEvent.click(await screen.findByRole('button', { name: '본문 이미지 미리보기 1: photo.png' }));
    const dialog = screen.getByRole('dialog', { name: '이미지 보기' });
    expect(within(dialog).getByRole('img').getAttribute('src')).toBe('blob:preview');
  });

  it('shows image attachments large under an expanded body instead of the strip', async () => {
    renderPost({ ...imagePost, body: '<p>짧은 본문</p>' });
    expect(screen.queryByTestId('workspace-attachment-images')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '더보기' }));
    const large = await screen.findByTestId('workspace-attachment-images');
    expect((await within(large).findByRole('img', { name: 'photo.png' })).getAttribute('src')).toBe('blob:preview');
    expect(screen.queryByTestId('feed-body-image-previews')).toBeNull();
    fireEvent.click(within(large).getByRole('button', { name: '첨부 이미지 크게 보기: photo.png' }));
    expect(screen.getByRole('dialog', { name: '이미지 보기' })).toBeTruthy();
  });

  it('passes mapped comments to the shared thread and lets only the author edit', () => {
    renderPost(basePost, { currentUserId: 'u1' });
    const comments = thread.props?.comments as Array<Record<string, any>>;
    expect(comments[0]).toMatchObject({ id: '9002', author: '김민수', isEditable: true });
    expect(comments[0].replies[0]).toMatchObject({ id: '9003', author: '박지훈', isEditable: false });
    expect(thread.props?.showComposer).toBe(true);
  });

  it('orders the more menu as share, divider, edit, history and opens the change history', () => {
    renderPost(basePost, { currentUserId: basePost.authorId, onSharePost: vi.fn(), onEditPost: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: '글 더보기' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((entry) => entry.textContent))
      .toEqual(['문서 공유하기', '글 수정', '이력보기']);
    expect(within(menu).getAllByRole('separator')).toHaveLength(1);
    fireEvent.click(within(menu).getByRole('menuitem', { name: '이력보기' }));
    expect(screen.getByTestId('history-panel-stub')).toHaveTextContent(`WORKSPACE_POST:${basePost.id}`);
  });

  describe('previous comments (same behaviour as the notice feed)', () => {
    const manyComments = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: `c${index + 1}`, authorId: 'u1', authorName: '김민수', body: `<p>댓글 ${index + 1}</p>`,
        createdAt: '2026-12-01T10:00:00', attachments: [], replies: [],
      }));

    it('shows only the latest 3 comments with a remaining-count button, then reveals all', () => {
      renderPost({ ...basePost, comments: manyComments(5) });
      expect((thread.props?.comments as Array<{ id: string }>).map((comment) => comment.id)).toEqual(['c3', 'c4', 'c5']);
      fireEvent.click(screen.getByRole('button', { name: '이전 댓글 보기 (2)' }));
      expect((thread.props?.comments as Array<{ id: string }>).map((comment) => comment.id)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
      expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
    });

    it('shows no previous-comments button for 3 comments or fewer', () => {
      renderPost({ ...basePost, comments: manyComments(3) });
      expect(screen.queryByRole('button', { name: /이전 댓글 보기/ })).toBeNull();
      expect(thread.props?.comments).toHaveLength(3);
    });
  });

  it('hides the comment composer for a user who cannot write', () => {
    renderPost(basePost, { canWrite: false });
    expect(thread.props?.showComposer).toBe(false);
    const comments = thread.props?.comments as Array<Record<string, any>>;
    expect(comments.every((comment) => comment.isEditable === false)).toBe(true);
  });

  it('wires comment submit, reply, edit and delete to the page handlers', async () => {
    const fns = renderPost(basePost, { currentUserId: 'u1' });
    const file = new File(['x'], 'a.txt');
    await thread.props?.onSubmitComment('<p>새 댓글</p>', [file]);
    expect(fns.onAddComment).toHaveBeenCalledWith('1002', null, '<p>새 댓글</p>', [file], [], false);
    await thread.props?.onSubmitReply('cm-2', '<p>답글</p>', [], 'cm-2');
    expect(fns.onAddComment).toHaveBeenCalledWith('1002', 'cm-2', '<p>답글</p>', [], [], false);
    await thread.props?.onEditComment('cm-2', '<p>수정</p>', [], [8], false);
    expect(fns.onEditComment).toHaveBeenCalledWith('1002', 'cm-2', '<p>수정</p>', [], [8], false);
    await thread.props?.onDeleteComment('cm-2');
    expect(fns.onDeleteComment).toHaveBeenCalledWith('1002', 'cm-2');
  });

  it('has no divider above the reaction row, and one full-bleed divider right below it', () => {
    renderPost(basePost);
    const card = screen.getByTestId('workspace-feed-card');
    const separators = within(card).getAllByRole('separator');
    expect(separators).toHaveLength(1);
    const reaction = within(card).getByTestId('feed-reaction-bar');
    expect(Boolean(reaction.compareDocumentPosition(separators[0]) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    // 좌우 끝까지 닿는지(카드 안쪽 여백만큼의 음수 여백)는 jsdom이 반응형 스타일을 계산하지 못해
    // 실제 브라우저 검증에서 구분선 폭과 카드 폭을 재서 확인한다.
    expect(separators[0].getAttribute('data-testid')).toBe('feed-engagement-divider');
  });

  it('removes the comment list top margin, border and big padding so only the full-bleed divider remains', () => {
    renderPost(basePost);
    expect(thread.props?.commentListSx).toEqual({ mt: 0, borderTop: 0, pt: 0 });
  });

  it('shows the comment count in the reaction bar', () => {
    renderPost(basePost);
    expect(screen.getByText('댓글 (2)')).toBeTruthy();
  });

});

describe('WorkspaceFeedPost mentions and link previews', () => {
  beforeEach(() => {
    thread.props = null;
  });

  it('enables mentions on the comment thread and forwards the mentioned users for comments and replies', async () => {
    const options = [{ userId: 8, name: '이서연', departmentName: '영업' }];
    const fns = renderPost(basePost, { mentionOptions: options });
    expect(thread.props?.enableMentions).toBe(true);
    expect(thread.props?.mentionOptions).toEqual(options);
    await thread.props?.onSubmitComment('<p>@이서연</p>', [], [8], false);
    expect(fns.onAddComment).toHaveBeenCalledWith('1002', null, '<p>@이서연</p>', [], [8], false);
    await thread.props?.onSubmitReply('cm-2', '<p>모두</p>', [], 'cm-2', [], true);
    expect(fns.onAddComment).toHaveBeenCalledWith('1002', 'cm-2', '<p>모두</p>', [], [], true);
  });

  it('shows document and notice link previews for the post body and inside comments', () => {
    renderPost({ ...basePost, body: '<p>https://erp.example/share/doc</p>' });
    expect(screen.getByTestId('link-previews-stub').textContent).toContain('https://erp.example/share/doc');
    expect(thread.props?.renderContentPreview('<p>x</p>')).toBeTruthy();
  });
});

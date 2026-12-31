import { AwayAndBack, goAway, goBack } from './helpers/awayAndBack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listBookmarks: vi.fn(),
  setReaction: vi.fn(),
  showSuccess: vi.fn(),
}));

vi.mock('../src/shared/services/reaction.service', async () => {
  const actual = await vi.importActual<typeof import('../src/shared/services/reaction.service')>(
    '../src/shared/services/reaction.service',
  );
  return { ...actual, listBookmarks: mocks.listBookmarks, setReaction: mocks.setReaction };
});
vi.mock('../src/shared/context/notification', () => ({
  useNotification: () => ({ showSuccess: mocks.showSuccess, showError: vi.fn() }),
}));

import { NotificationBookmarksPanel } from '../src/pages/groupware/notifications/NotificationBookmarksPanel';

function Where() {
  const location = useLocation();
  return <div data-testid="where">{location.pathname}|{JSON.stringify(location.state)}</div>;
}

const item = (reactionId: number, targetType: string, targetId: number, title: string | null) => ({
  reactionId, targetType, targetId, title, available: title !== null, createdAt: '2026-12-15T09:00:00',
});

const renderPanel = () => render(
  <MemoryRouter><NotificationBookmarksPanel /><Where /></MemoryRouter>,
);

describe('NotificationBookmarksPanel', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.listBookmarks.mockResolvedValue({
      items: [item(30, 'NOTICE', 3, '공지 제목'), item(20, 'DOCUMENT', 5, null), item(10, 'WORKSPACE_POST', 7, '협업 글')],
      hasNext: false,
      nextBeforeReactionId: null,
    });
  });

  it('lists my bookmarks and opens an available one at the share-link destination', async () => {
    renderPanel();
    fireEvent.click(await screen.findByText('공지 제목'));
    expect(screen.getByTestId('where')).toHaveTextContent('/groupware/community/notice');
    expect(screen.getByTestId('where')).toHaveTextContent('"paramName":"dashboardPostId"');
    expect(screen.getByTestId('where')).toHaveTextContent('"contentId":3');
  });

  it('shows a notice instead of the title for an unavailable document and does not navigate', async () => {
    renderPanel();
    fireEvent.click(await screen.findByText('접근할 수 없거나 삭제된 문서입니다.'));
    expect(screen.getByTestId('where')).toHaveTextContent('/|null');
  });

  it('removes a bookmark after the server confirms and tells the user', async () => {
    mocks.setReaction.mockResolvedValue({ likeCount: 0, liked: false, bookmarked: false });
    renderPanel();
    await screen.findByText('협업 글');

    fireEvent.click(screen.getByRole('button', { name: '북마크 해제: 협업 글' }));

    await waitFor(() => expect(screen.queryByText('협업 글')).not.toBeInTheDocument());
    expect(mocks.setReaction).toHaveBeenCalledWith('WORKSPACE_POST', 7, 'BOOKMARK', false);
    expect(mocks.showSuccess).toHaveBeenCalledWith('북마크를 해제했습니다.');
  });

  it('keeps the row and shows an error when releasing fails', async () => {
    mocks.setReaction.mockRejectedValue(new Error('boom'));
    renderPanel();
    await screen.findByText('협업 글');

    fireEvent.click(screen.getByRole('button', { name: '북마크 해제: 협업 글' }));

    expect(await screen.findByText('북마크를 해제하지 못했습니다. 다시 시도해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('협업 글')).toBeInTheDocument();
  });

  it('loads the next page with the cursor and appends it', async () => {
    mocks.listBookmarks
      .mockResolvedValueOnce({ items: [item(30, 'NOTICE', 3, '첫 쪽')], hasNext: true, nextBeforeReactionId: 30 })
      .mockResolvedValueOnce({ items: [item(20, 'NOTICE', 4, '둘째 쪽')], hasNext: false, nextBeforeReactionId: null });
    renderPanel();
    await screen.findByText('첫 쪽');

    fireEvent.click(screen.getByRole('button', { name: '더 보기' }));

    expect(await screen.findByText('둘째 쪽')).toBeInTheDocument();
    expect(mocks.listBookmarks).toHaveBeenLastCalledWith(30);
    expect(screen.getByText('첫 쪽')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument();
  });

  it('shows an empty state and a retryable error', async () => {
    mocks.listBookmarks.mockResolvedValueOnce({ items: [], hasNext: false, nextBeforeReactionId: null });
    const { unmount } = renderPanel();
    expect(await screen.findByText('북마크한 문서가 없습니다.')).toBeInTheDocument();
    unmount();

    mocks.listBookmarks.mockRejectedValueOnce(new Error('boom'));
    renderPanel();
    expect(await screen.findByText('북마크 목록을 불러오지 못했습니다.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('공지 제목')).toBeInTheDocument();
  });
});

describe('NotificationBookmarksPanel back navigation', () => {
  it('shows the loaded bookmarks again and reloads the same number of rows', async () => {
    mocks.listBookmarks.mockReset();
    mocks.listBookmarks.mockImplementation(async (before?: number) => (before
      ? { items: [item(20, 'NOTICE', 4, '둘째 쪽')], hasNext: false, nextBeforeReactionId: null }
      : { items: [item(30, 'NOTICE', 3, '첫 쪽')], hasNext: true, nextBeforeReactionId: 30 }));
    render(<AwayAndBack><NotificationBookmarksPanel /></AwayAndBack>);
    fireEvent.click(await screen.findByRole('button', { name: '더 보기' }));
    await screen.findByText('둘째 쪽');
    goAway();
    mocks.listBookmarks.mockClear();
    goBack();
    expect(screen.getByText('둘째 쪽')).toBeInTheDocument();
    await waitFor(() => expect(mocks.listBookmarks).toHaveBeenCalledTimes(2));
    expect(screen.getByText('첫 쪽')).toBeInTheDocument();
  });
});

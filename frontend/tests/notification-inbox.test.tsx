import { AwayAndBack, goAway, goBack } from './helpers/awayAndBack';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationPage } from '../src/shared/types/notification.types';

const mocks = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  archiveNotification: vi.fn(),
  archiveReadNotifications: vi.fn(),
}));

vi.mock('../src/shared/services/notificationService', () => mocks);
const bookmarkMocks = vi.hoisted(() => ({ listBookmarks: vi.fn() }));
const activityMocks = vi.hoisted(() => ({ listMyActivities: vi.fn() }));
vi.mock('../src/shared/services/myActivity.service', async () => ({
  ...(await vi.importActual<object>('../src/shared/services/myActivity.service')),
  listMyActivities: activityMocks.listMyActivities,
}));
vi.mock('../src/shared/services/reaction.service', async () => ({
  ...(await vi.importActual<object>('../src/shared/services/reaction.service')),
  listBookmarks: bookmarkMocks.listBookmarks,
}));

import { NotificationInboxPage } from '../src/pages/groupware/notifications/NotificationInboxPage';

describe('NotificationInboxPage', () => {
  beforeEach(() => {
    mocks.listNotifications.mockReset();
    mocks.markNotificationRead.mockReset();
    mocks.archiveNotification.mockReset();
    mocks.archiveReadNotifications.mockReset();
    mocks.listNotifications.mockResolvedValue({
      resultList: [
        {
          notificationId: 7,
          eventType: 'APPROVAL_COMMENT_MENTION',
          sourceType: 'APPROVAL_COMMENT',
          sourceId: 81,
          targetId: 29,
          title: '문서 댓글 멘션',
          summary: '확인해 주세요',
          createdAt: '2026-10-30T09:30:00',
          readAt: '2026-10-30T09:32:00',
        },
        {
          notificationId: 8,
          eventType: 'DIRECT_MESSAGE_RECEIVED',
          sourceType: 'DIRECT_MESSAGE',
          sourceId: 82,
          targetId: null,
          title: '새 쪽지 도착',
          summary: '일정을 확인해 주세요',
          createdAt: '2026-10-30T09:31:00',
          readAt: null,
        },
        {
          notificationId: 9,
          eventType: 'APPROVAL_WORKFLOW',
          sourceType: 'APPROVAL_STATUS_EVENT',
          sourceId: 91,
          targetId: 42,
          title: '결재 요청',
          summary: '기안 요청',
          createdAt: '2026-10-30T09:32:00',
          readAt: null,
        },
      ],
      hasNext: false,
      nextBeforeNotificationId: null,
    });
    mocks.archiveNotification.mockResolvedValue(undefined);
    mocks.archiveReadNotifications.mockResolvedValue({ archivedCount: 1 });
  });

  it('switches between the alert list and the bookmark tab without losing the alert list', async () => {
    bookmarkMocks.listBookmarks.mockResolvedValue({
      items: [{ reactionId: 1, targetType: 'NOTICE', targetId: 3, title: '북마크한 공지', available: true, createdAt: '2026-12-15T09:00:00' }],
      hasNext: false,
      nextBeforeReactionId: null,
    });
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    expect(await screen.findByText('문서 댓글 멘션')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '알림' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: '북마크' }));
    expect(await screen.findByText('북마크한 공지')).toBeInTheDocument();
    expect(screen.queryByText('문서 댓글 멘션')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '읽은 알림 정리' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '알림' }));
    expect(await screen.findByText('문서 댓글 멘션')).toBeInTheDocument();
    expect(mocks.listNotifications).toHaveBeenCalledTimes(1);
  });

  it('shows the my-activity tab between alerts and bookmarks and hides the alert toolbar there', async () => {
    activityMocks.listMyActivities.mockResolvedValue({
      items: [{ kind: 'COMMENT', sourceId: 1, actionCd: 'CREATE', moduleCd: 'GROUPWARE', docType: 'NOTICE', docTypeLabel: '공지사항', docId: 3, docNo: null, excerpt: '내 댓글', occurredAt: '2026-12-15T09:00:00', canOpen: true }],
      hasNext: false,
      nextBefore: null,
    });
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    await screen.findByText('문서 댓글 멘션');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['알림', '내 활동', '북마크']);

    fireEvent.click(screen.getByRole('tab', { name: '내 활동' }));
    expect(await screen.findByText('공지사항에 댓글을 작성했습니다.')).toBeInTheDocument();
    expect(screen.queryByText('문서 댓글 멘션')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '읽은 알림 정리' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '알림' }));
    expect(await screen.findByText('문서 댓글 멘션')).toBeInTheDocument();
    expect(mocks.listNotifications).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['DIRECT_MESSAGE_RECEIVED', 'DIRECT_MESSAGE', null, '/groupware/messages', '{"messageTarget":{"messageId":82}}'],
    ['APPROVAL_COMMENT_MENTION', 'APPROVAL_COMMENT', 29, '/groupware/doc/write', '{"shortLinkDetail":{"paramName":"approvalId","contentId":29}}'],
    ['APPROVAL_WORKFLOW', 'APPROVAL_STATUS_EVENT', 42, '/groupware/doc/write', '{"shortLinkDetail":{"paramName":"approvalId","contentId":42}}'],
    ['WORKSPACE_COMMENT_MENTION', 'WORKSPACE_COMMENT', 3, '/groupware/community/workspace', '{"workspaceTarget":{"roomId":"3","commentId":"82"}}'],
  ])('opens the authorized %s detail after a push click without an id in the address', async (eventType, sourceType, targetId, path, state) => {
    mocks.markNotificationRead.mockResolvedValue({
      notificationId: 14, eventType, sourceType, sourceId: 82, targetId,
    });
    function Destination() {
      const location = useLocation();
      return <div>destination:{location.pathname}{location.search}|{JSON.stringify(location.state)}</div>;
    }
    render(<MemoryRouter initialEntries={['/groupware/notifications?pushNotificationId=14']}>
      <NotificationInboxPage /><Destination />
    </MemoryRouter>);
    expect(await screen.findByText(`destination:${path}|${state}`)).toBeVisible();
    expect(mocks.markNotificationRead).toHaveBeenCalledWith(14);
  });

  it('shows a leading category icon with the original title and summary for each event type', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    const category = await screen.findByRole('img', { name: '문서 멘션' });
    const messageCategory = screen.getByRole('img', { name: '새 쪽지' });
    const approvalCategory = screen.getByRole('img', { name: '전자결재' });
    const title = screen.getByText('문서 댓글 멘션');
    expect(category.closest('[role="button"]')?.firstElementChild).toBe(category);
    expect(messageCategory.closest('[role="button"]')?.firstElementChild).toBe(messageCategory);
    expect(category).toBeVisible();
    expect(approvalCategory).toBeVisible();
    expect(category.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('문서 댓글 멘션')).toBeVisible();
    expect(screen.getByText('확인해 주세요')).toBeVisible();
    expect(screen.getByText('새 쪽지 도착')).toBeVisible();
    expect(screen.getByText('결재 요청')).toBeVisible();
    expect(screen.getByText('일정을 확인해 주세요')).toBeVisible();
  });

  it('inbox_showsSalesMentionLabel_andFilter', async () => {
    mocks.listNotifications.mockResolvedValue({
      resultList: [{
        notificationId: 31,
        eventType: 'SALES_COMMENT_MENTION',
        sourceType: 'SALES_COMMENT',
        sourceId: 77,
        targetId: 5,
        targetType: 'SALES_ORDER',
        title: '영업 문서 댓글에 언급되었습니다.',
        summary: '수주 확인 부탁드립니다',
        createdAt: '2026-12-02T09:30:00',
        readAt: null,
      }],
      hasNext: false,
      nextBeforeNotificationId: null,
    });
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('영업 문서 댓글에 언급되었습니다.')).toBeVisible();
    expect(screen.getByRole('img', { name: '영업 멘션' })).toBeVisible();

    const typeFilter = screen.getByRole('group', { name: '알림 구분' });
    fireEvent.click(within(typeFilter).getByRole('button', { name: '멘션' }));
    await waitFor(() => {
      expect(mocks.listNotifications).toHaveBeenLastCalledWith({
        limit: 20,
        beforeNotificationId: undefined,
        unreadOnly: false,
        eventType: 'MENTION',
      });
    });
  });

  it('offers one Works category and no retired work-table category', async () => {
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    const typeFilter = await screen.findByRole('group', { name: '알림 구분' });
    expect(within(typeFilter).getAllByRole('button').map((button) => button.textContent)).toEqual(
      ['전체 유형', '멘션', '공지사항', '전자결재', '일정 공유', 'Works', '할 일', '쪽지']);
    fireEvent.click(within(typeFilter).getByRole('button', { name: 'Works' }));
    await waitFor(() => expect(mocks.listNotifications)
      .toHaveBeenLastCalledWith(expect.objectContaining({ eventType: 'WORKSPACE_POST_CHANGED' })));
  });

  it('picks the category from a dropdown on a narrow screen and archives that category', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width'), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
      await screen.findByText('문서 댓글 멘션');
      expect(screen.queryByRole('group', { name: '알림 구분' })).not.toBeInTheDocument();
      fireEvent.mouseDown(screen.getByRole('combobox', { name: '알림 구분' }));
      fireEvent.click(await screen.findByRole('option', { name: 'Works' }));
      await waitFor(() => expect(mocks.listNotifications)
        .toHaveBeenLastCalledWith(expect.objectContaining({ eventType: 'WORKSPACE_POST_CHANGED' })));
      fireEvent.click(screen.getByRole('button', { name: '읽은 알림 정리' }));
      fireEvent.click(screen.getByRole('button', { name: '정리' }));
      await waitFor(() => expect(mocks.archiveReadNotifications)
        .toHaveBeenCalledWith('WORKSPACE_POST_CHANGED'));
    } finally {
      window.matchMedia = original;
    }
  });

  it('filters notifications by event type without changing the read filter', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    const typeFilter = await screen.findByRole('group', { name: '알림 구분' });
    fireEvent.click(within(typeFilter).getByRole('button', { name: '멘션' }));

    await waitFor(() => {
      expect(mocks.listNotifications).toHaveBeenLastCalledWith({
        limit: 20,
        beforeNotificationId: undefined,
        unreadOnly: false,
        eventType: 'MENTION',
      });
    });
  });

  it('filters approval workflow notifications as one inbox category', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    const typeFilter = await screen.findByRole('group', { name: '알림 구분' });
    fireEvent.click(within(typeFilter).getByRole('button', { name: '전자결재' }));

    await waitFor(() => {
      expect(mocks.listNotifications).toHaveBeenLastCalledWith({
        limit: 20,
        beforeNotificationId: undefined,
        unreadOnly: false,
        eventType: 'APPROVAL_WORKFLOW',
      });
    });
  });

  it('reconciles all loaded pages on realtime signals while preserving the type filter', async () => {
    const template = (await mocks.listNotifications()).resultList[0];
    const page = (start: number, count = 20) => ({
      resultList: Array.from({ length: count }, (_, index) => ({
        ...template, notificationId: start - index, title: `알림 ${start - index}`,
      })),
      hasNext: true, nextBeforeNotificationId: start - count + 1,
    });
    mocks.listNotifications.mockReset()
      .mockResolvedValueOnce(page(100, 1)).mockResolvedValueOnce(page(100))
      .mockResolvedValueOnce(page(80, 1)).mockResolvedValueOnce(page(101))
      .mockResolvedValueOnce(page(81, 1));
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    await screen.findByText('알림 100');
    fireEvent.click(screen.getByRole('button', { name: '멘션', exact: true }));
    await waitFor(() => expect(mocks.listNotifications).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: '더 보기' }));
    await screen.findByText('알림 80');
    fireEvent(window, new CustomEvent('s-erp:realtime', { detail: { areas: ['NOTIFICATION'] } }));
    await screen.findByText('알림 101');
    expect(screen.getByText('알림 81')).toBeVisible();
    expect(mocks.listNotifications).toHaveBeenLastCalledWith({
      limit: 20, beforeNotificationId: 82, unreadOnly: false, eventType: 'MENTION',
    });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  }, 15000);

  it('ignores a stale response after changing notification filters', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    await screen.findByText('문서 댓글 멘션');
    let resolveOlder!: (page: NotificationPage) => void;
    let resolveLatest!: (page: NotificationPage) => void;
    const olderResponse = new Promise<NotificationPage>((resolve) => {
      resolveOlder = resolve;
    });
    const latestResponse = new Promise<NotificationPage>((resolve) => {
      resolveLatest = resolve;
    });
    mocks.listNotifications
      .mockReset()
      .mockImplementationOnce(() => olderResponse)
      .mockImplementationOnce(() => latestResponse);

    const typeFilter = screen.getByRole('group', { name: '알림 구분' });
    fireEvent.click(within(typeFilter).getByRole('button', { name: '멘션' }));
    fireEvent.click(within(typeFilter).getByRole('button', { name: '쪽지' }));

    await act(async () => {
      resolveLatest({
        resultList: [{
          notificationId: 8,
          eventType: 'DIRECT_MESSAGE_RECEIVED',
          sourceType: 'DIRECT_MESSAGE',
          sourceId: 82,
          targetId: null,
          title: '새 쪽지 도착',
          summary: '일정을 확인해 주세요',
          createdAt: '2026-10-30T09:31:00',
          readAt: null,
        }],
        hasNext: false,
        nextBeforeNotificationId: null,
      });
      await latestResponse;
    });
    expect(screen.getByText('새 쪽지 도착')).toBeVisible();

    await act(async () => {
      resolveOlder({
        resultList: [{
          notificationId: 7,
          eventType: 'APPROVAL_COMMENT_MENTION',
          sourceType: 'APPROVAL_COMMENT',
          sourceId: 81,
          targetId: 29,
          title: '문서 댓글 멘션',
          summary: '확인해 주세요',
          createdAt: '2026-10-30T09:30:00',
          readAt: null,
        }],
        hasNext: true,
        nextBeforeNotificationId: 7,
      });
      await olderResponse;
    });
    expect(screen.queryByText('문서 댓글 멘션')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument();
  });

  it('hides an individual notification and archives read notifications after confirmation', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    await screen.findByText('문서 댓글 멘션');
    fireEvent.click(screen.getByRole('button', { name: '알림 숨기기: 문서 댓글 멘션' }));

    await waitFor(() => {
      expect(mocks.archiveNotification).toHaveBeenCalledWith(7);
    });
    expect(screen.queryByText('문서 댓글 멘션')).not.toBeInTheDocument();

    fireEvent.click(within(screen.getByRole('group', { name: '알림 구분' }))
      .getByRole('button', { name: '멘션' }));
    await waitFor(() => {
      expect(mocks.listNotifications).toHaveBeenLastCalledWith({
        limit: 20,
        beforeNotificationId: undefined,
        unreadOnly: false,
        eventType: 'MENTION',
      });
    });
    fireEvent.click(screen.getByRole('button', { name: '읽은 알림 정리' }));
    fireEvent.click(screen.getByRole('button', { name: '정리' }));

    await waitFor(() => {
      expect(mocks.archiveReadNotifications).toHaveBeenCalledWith('MENTION');
    });
  });

  it('disables bulk archive in the unread filter', async () => {
    render(
      <MemoryRouter>
        <NotificationInboxPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: '읽지 않음' }));

    await waitFor(() => {
      expect(mocks.listNotifications).toHaveBeenLastCalledWith({
        limit: 20,
        beforeNotificationId: undefined,
        unreadOnly: true,
        eventType: undefined,
      });
    });
    expect(screen.getByRole('button', { name: '읽은 알림 정리' })).toBeDisabled();
  });

  it('shows the page connection error when the first inbox load cannot reach the server', async () => {
    const { ApiNetworkError } = await import('../src/shared/services/apiErrors');
    mocks.listNotifications.mockRejectedValueOnce(new ApiNetworkError());
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
    expect(screen.queryByText('알림함을 불러오지 못했습니다.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '알림함 다시 불러오기' }));
    expect(await screen.findByText('문서 댓글 멘션')).toBeInTheDocument();
    expect(screen.queryByText('알림함을 불러오지 못했습니다.')).not.toBeInTheDocument();
  });

  it('shows a reload connection failure in the top message area after the inbox was loaded', async () => {
    const { ApiNetworkError } = await import('../src/shared/services/apiErrors');
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    await screen.findByText('문서 댓글 멘션');
    mocks.listNotifications.mockRejectedValueOnce(new ApiNetworkError());
    fireEvent.click(screen.getByRole('button', { name: '읽지 않음' }));
    expect(await screen.findByText('알림함을 불러오지 못했습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '알림함 다시 불러오기' })).not.toBeInTheDocument();
  });

  it('keeps the in-page retry alert for a non-network inbox load error', async () => {
    mocks.listNotifications.mockRejectedValueOnce(new Error('boom'));
    render(<MemoryRouter><NotificationInboxPage /></MemoryRouter>);
    expect(await screen.findByText('알림함을 불러오지 못했습니다.')).toBeInTheDocument();
    expect(screen.queryByText(/서버에 연결하지 못했습니다/)).not.toBeInTheDocument();
  });
});

describe('NotificationInboxPage back navigation', () => {
  const alert = (notificationId: number) => ({
    notificationId, eventType: 'APPROVAL_WORKFLOW', sourceType: 'APPROVAL_STATUS_EVENT', sourceId: notificationId,
    targetId: 1, title: `알림 ${notificationId}`, summary: '', createdAt: '2026-10-30T09:30:00',
    readAt: '2026-10-30T09:32:00',
  });

  beforeEach(() => {
    mocks.listNotifications.mockReset();
  });

  it('keeps the filter and the loaded rows, showing them before the refetch finishes', async () => {
    mocks.listNotifications.mockImplementation(async (query: { beforeNotificationId?: number }) => (
      query.beforeNotificationId
        ? { resultList: [alert(1)], hasNext: false, nextBeforeNotificationId: null }
        : { resultList: [alert(2)], hasNext: true, nextBeforeNotificationId: 2 }));
    render(<AwayAndBack><NotificationInboxPage /></AwayAndBack>);
    await screen.findByText('알림 2');
    fireEvent.click(screen.getByRole('button', { name: '읽지 않음' }));
    fireEvent.click(await screen.findByRole('button', { name: '더 보기' }));
    await screen.findByText('알림 1');
    goAway();

    mocks.listNotifications.mockReset();
    mocks.listNotifications.mockImplementation(() => new Promise(() => undefined));
    goBack();
    expect(screen.getByText('알림 1')).toBeInTheDocument();
    expect(screen.getByText('알림 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '읽지 않음' })).toHaveAttribute('aria-pressed', 'true');
    expect(mocks.listNotifications).toHaveBeenCalledWith(expect.objectContaining({ unreadOnly: true }));
  });

  it('keeps the selected tab and the activity filter', async () => {
    mocks.listNotifications.mockResolvedValue({ resultList: [], hasNext: false, nextBeforeNotificationId: null });
    activityMocks.listMyActivities.mockResolvedValue({ items: [], hasNext: false, nextBefore: null });
    render(<AwayAndBack><NotificationInboxPage /></AwayAndBack>);
    fireEvent.click(screen.getByRole('tab', { name: '내 활동' }));
    fireEvent.click(await screen.findByRole('button', { name: '댓글' }));
    fireEvent.change(screen.getByLabelText('시작일'), { target: { value: '2026-12-01' } });
    goAway();
    goBack();
    expect(screen.getByRole('tab', { name: '내 활동' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: '댓글' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('시작일')).toHaveValue('2026-12-01');
  });
});

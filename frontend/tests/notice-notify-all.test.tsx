import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NoticeComposerDialog } from '../src/pages/groupware/community/notice/components/NoticeComposerDialog';
import { useNoticeMutations } from '../src/pages/groupware/community/notice/hooks/useNoticeMutations';
import { apiGet } from '../src/shared/services/apiClient';
import { listNotifications } from '../src/shared/services/notificationService';
import type { NotificationItem } from '../src/shared/types/notification.types';
import { resolveNotificationPath, resolveNotificationTarget } from '../src/shared/utils/notificationPath';
import { createAppTheme } from '../src/theme/theme';

const serviceMocks = vi.hoisted(() => ({
  createNoticePost: vi.fn(),
  deleteNoticePost: vi.fn(),
  deleteNoticeAttachment: vi.fn(),
  deleteNoticeEmbeddedImage: vi.fn(),
  updateNoticePinned: vi.fn(),
  updateNoticePost: vi.fn(),
  uploadNoticeAttachment: vi.fn(),
  uploadNoticeEmbeddedImage: vi.fn(),
}));
vi.mock('../src/pages/groupware/community/notice/services/noticeBoardService', () => serviceMocks);
vi.mock('../src/shared/services/apiClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/services/apiClient')>()),
  apiGet: vi.fn(),
}));

const renderComposer = (onSubmit: (payload: unknown) => Promise<void>, pollOwnerId: number | null = null) =>
  render(
    <ThemeProvider theme={createAppTheme('light')}>
      <NoticeComposerDialog
        open
        isDark={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
        defaultTitle="점검 안내"
        noticeGubunOptions={[{ code: 'GENERAL', name: '일반' }]}
        defaultNoticeGubunCode="GENERAL"
        pollOwnerId={pollOwnerId}
      />
    </ThemeProvider>,
  );

const draft = {
  title: '점검 안내', noticeGubunCode: 'GENERAL', loginPopupYn: 'N' as const, popupEndDate: null,
  body: '<p>본문</p>', attachments: [], removedAttachmentIds: [], embeddedImages: [], temporaryImages: [],
  notifyAllYn: 'Y' as const,
};

const saveWith = async (editorDraft: { id?: number; title: string; body: string; attachments: [] }) => {
  const { result } = renderHook(() => useNoticeMutations({
    setNoticeItems: vi.fn(), setPinnedNoticeItems: vi.fn(), setServerItemRevision: vi.fn(),
    loadNoticePosts: vi.fn().mockResolvedValue(undefined), noticeGubunNamesRef: { current: new Map() },
    editorDraft, setEditorDraft: vi.fn(), closeComposer: vi.fn(), showError: vi.fn(), showSuccess: vi.fn(),
  }));
  await act(async () => { await result.current.handleSaveNotice(draft); });
};

describe('공지 전체 알림', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serviceMocks.createNoticePost.mockResolvedValue({ postId: 31 });
    serviceMocks.updateNoticePost.mockResolvedValue({ postId: 31 });
  });

  it.each([[false, 'N'], [true, 'Y']])('새 공지에서 체크=%s 이면 %s 로 저장한다', async (check, expected) => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderComposer(onSubmit);
    const box = screen.getByRole('checkbox', { name: '전체 알림 보내기' });
    expect(box).not.toBeChecked();
    if (check) fireEvent.click(box);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ notifyAllYn: expected })));
  });

  it('수정 창에는 체크박스가 없다', () => {
    renderComposer(vi.fn(), 12);
    expect(screen.queryByRole('checkbox', { name: '전체 알림 보내기' })).not.toBeInTheDocument();
  });

  it('등록 요청에만 값을 싣는다', async () => {
    await saveWith({ title: '', body: '', attachments: [] });
    expect(serviceMocks.createNoticePost).toHaveBeenCalledWith(expect.objectContaining({ notifyAllYn: 'Y' }));

    await saveWith({ id: 31, title: '', body: '', attachments: [] });
    expect(serviceMocks.updateNoticePost.mock.calls[0][1]).not.toHaveProperty('notifyAllYn');
  });

  it('공지 알림을 받아 해당 공지로 이동한다', async () => {
    const item: NotificationItem = {
      notificationId: 1, eventType: 'NOTICE_POSTED', sourceType: 'NOTICE', sourceId: 42, targetId: 42,
      title: '새 공지사항', summary: '점검 안내', createdAt: '2027-01-01T09:00:00', readAt: null,
    };
    vi.mocked(apiGet).mockResolvedValue({ resultList: [item], hasNext: false, nextBeforeNotificationId: null } as never);
    await expect(listNotifications()).resolves.toMatchObject({ resultList: [item] });
    expect(resolveNotificationPath(item)).toBe('/groupware/community/notice?dashboardPostId=42');
    expect(resolveNotificationTarget(item)).toEqual({
      pathname: '/groupware/community/notice',
      state: { shortLinkDetail: { contentType: 'NOTICE', contentId: 42, paramName: 'dashboardPostId' } },
    });
  });
});

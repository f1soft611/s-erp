import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const poll = vi.hoisted(() => ({ sync: vi.fn(), options: vi.fn() }));
vi.mock('../src/shared/components/poll', () => ({
  usePollDrafts: (options: unknown) => {
    poll.options(options);
    return { drafts: [], dirty: false, loading: false, loadError: '', sync: poll.sync };
  },
  PollToolbarButtons: () => <button type="button">투표 추가</button>,
  PollDraftList: () => null,
  formatPollSyncError: () => '글은 저장되었지만 투표·설문을 저장하지 못했습니다.',
}));

import { PostComposerDialog } from '../src/pages/groupware/community/workspace/components/PostComposerDialog';
import type { WorkspacePost, WorkspaceRoom } from '../src/pages/groupware/community/workspace/types/workspace.types';

const room = { id: '1', name: '개발팀', columns: [], fields: [] } as unknown as WorkspaceRoom;

const typeTitle = () => fireEvent.change(screen.getByRole('textbox', { name: '제목' }), { target: { value: '회식 날짜' } });

describe('Works 글의 투표·설문', () => {
  beforeEach(() => {
    poll.sync.mockReset().mockResolvedValue({ changed: true, polls: [] });
    poll.options.mockReset();
  });

  it('새 글은 저장한 글 번호로 투표를 저장한 뒤 닫는다', async () => {
    const onClose = vi.fn();
    render(<PostComposerDialog open room={room} onClose={onClose} onSubmit={vi.fn().mockResolvedValue('55')} />);

    expect(screen.getByRole('button', { name: '투표 추가' })).toBeInTheDocument();
    expect(poll.options).toHaveBeenLastCalledWith({ ownerType: 'WORKSPACE_POST', ownerId: null, enabled: true });
    typeTitle();
    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(poll.sync).toHaveBeenCalledWith(55);
  });

  it('투표 저장에 실패하면 창을 두고, 다시 저장할 때 같은 글을 고친다', async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValue('55');
    poll.sync.mockRejectedValueOnce(new Error('실패'));
    render(<PostComposerDialog open room={room} onClose={onClose} onSubmit={onSubmit} />);

    const file = new File(['a'], 'a.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('첨부 파일 선택'), { target: { files: [file] } });
    typeTitle();
    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    expect(await screen.findByText('글은 저장되었지만 투표·설문을 저장하지 못했습니다.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onSubmit.mock.calls[0][0].files).toEqual([file]);

    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSubmit.mock.calls[1][0]).toMatchObject({ savedPostId: '55', files: [] });
  });

  it('항목만 고치는 사람에게는 투표 도구가 없다', () => {
    const post = { id: '7', title: '글', body: '', attachments: [], values: {} } as unknown as WorkspacePost;
    render(<PostComposerDialog open fieldsOnly room={room} post={post} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(screen.queryByRole('button', { name: '투표 추가' })).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listMessageThreads: vi.fn(),
  getThreadMessages: vi.fn(),
  markThreadRead: vi.fn(),
  createThread: vi.fn(),
  replyToThread: vi.fn(),
  deleteThread: vi.fn(),
  resolveMessageThread: vi.fn(),
  sendAttachment: vi.fn(),
  getAttachmentBlob: vi.fn(),
  downloadAttachment: vi.fn(),
}));

vi.mock('../src/pages/groupware/messages/services/messageService', () => mocks);
vi.mock('../src/pages/co/workflow/form/services/draftFormManagement.service', () => ({
  fetchDraftFormUsers: vi.fn(),
}));

import { MessageInboxPage } from '../src/pages/groupware/messages/MessageInboxPage';
import { validateAttachment } from '../src/pages/groupware/messages/data/attachmentPolicy';

const base = {
  threadId: 31, senderUserId: 22, senderUserName: '홍길동', recipientUserId: 11,
  recipientUserName: '나', subject: null, createdAt: '2026-12-28T09:30:00', readAt: '2026-12-28T09:31:00',
};

function fileOf(name: string, size = 3) {
  const file = new File(['abc'], name);
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

async function openThread() {
  render(<MemoryRouter><MessageInboxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /홍길동/ }));
  return screen.findByRole('textbox', { name: /답장/ });
}

function pickFiles(files: File[]) {
  fireEvent.change(screen.getByTestId('message-file-input'), { target: { files } });
}

const dragData = (files: File[], types = ['Files']) => ({ dataTransfer: { files, types } });

describe('message attachments and emoji', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    mocks.listMessageThreads.mockResolvedValue({
      resultList: [{
        threadId: 31, subject: null, updatedAt: '2026-12-28T09:30:00', otherUserId: 22,
        otherUserName: '홍길동', latestContent: '안녕', latestMessageAt: '2026-12-28T09:30:00', unreadCount: 0,
      }],
      hasNext: false, nextBeforeUpdatedAt: null, nextBeforeThreadId: null,
    });
    mocks.getThreadMessages.mockResolvedValue({
      resultList: [{ ...base, messageId: 81, content: '안녕' }], messageDate: '2026-12-28', hasPrevious: false,
    });
    mocks.markThreadRead.mockResolvedValue(undefined);
    mocks.sendAttachment.mockResolvedValue({});
    mocks.getAttachmentBlob.mockResolvedValue(new Blob(['x']));
  });

  it('inserts an emoji at the cursor position', async () => {
    const input = await openThread() as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: '좋아요' } });
    input.setSelectionRange(2, 2);
    fireEvent.click(screen.getByRole('button', { name: '이모지' }));
    fireEvent.click(await screen.findByRole('button', { name: '👍' }));
    expect(input).toHaveValue('좋아👍요');
  });

  it('asks for confirmation before sending selected files', async () => {
    await openThread();
    pickFiles([fileOf('a.pdf'), fileOf('b.png')]);
    const dialog = await screen.findByRole('dialog', { name: '파일을 전송하시겠습니까?' });
    expect(within(dialog).getByText('a.pdf')).toBeVisible();
    expect(mocks.sendAttachment).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '확인' }));
    await waitFor(() => expect(mocks.sendAttachment).toHaveBeenCalledTimes(2));
    expect(mocks.sendAttachment.mock.calls.map(([threadId, file]) => [threadId, file.name]))
      .toEqual([[31, 'a.pdf'], [31, 'b.png']]);
  });

  it('sends nothing when the confirmation is cancelled', async () => {
    await openThread();
    pickFiles([fileOf('a.pdf')]);
    fireEvent.click(await screen.findByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.sendAttachment).not.toHaveBeenCalled();
  });

  it('confirms dropped files and ignores dragged text', async () => {
    await openThread();
    const zone = screen.getByTestId('message-drop-zone');
    fireEvent.dragEnter(zone, dragData([], ['text/plain']));
    expect(screen.queryByTestId('message-drop-overlay')).not.toBeInTheDocument();
    fireEvent.dragEnter(zone, dragData([]));
    expect(screen.getByTestId('message-drop-overlay')).toBeVisible();
    fireEvent.drop(zone, dragData([fileOf('drop.png')]));
    const dialog = await screen.findByRole('dialog', { name: '파일을 전송하시겠습니까?' });
    expect(within(dialog).getByText('drop.png')).toBeVisible();
    expect(screen.queryByTestId('message-drop-overlay')).not.toBeInTheDocument();
  });

  it('rejects oversized and executable files without sending anything', async () => {
    await openThread();
    pickFiles([fileOf('ok.pdf'), fileOf('big.zip', 10 * 1024 * 1024 + 1)]);
    expect(await screen.findByText(/big\.zip.*10MB/)).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(validateAttachment(fileOf('A.EXE'))).toMatch('실행 파일');
    expect(validateAttachment(fileOf('empty.txt', 0))).toMatch('빈 파일');
    expect(validateAttachment(fileOf('edge.zip', 10 * 1024 * 1024))).toBeNull();
  });

  it('stops at the failed file and keeps the draft', async () => {
    mocks.sendAttachment.mockRejectedValue(new Error('저장 실패'));
    const input = await openThread();
    fireEvent.change(input, { target: { value: '작성 중' } });
    pickFiles([fileOf('a.pdf'), fileOf('b.pdf')]);
    fireEvent.click(await screen.findByRole('button', { name: '확인' }));
    expect(await screen.findByText('a.pdf: 저장 실패')).toBeVisible();
    expect(mocks.sendAttachment).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('작성 중');
  });

  it('stays at the bottom when a late scroll event arrives after content has grown', async () => {
    await openThread();
    const chat = screen.getByTestId('message-chat-view');
    let height = 500;
    Object.defineProperty(chat, 'scrollHeight', { configurable: true, get: () => height });
    Object.defineProperty(chat, 'clientHeight', { configurable: true, value: 300 });
    chat.scrollTop = 200;
    fireEvent.scroll(chat);
    height = 700;
    fireEvent.scroll(chat);
    fireEvent.load(chat.firstElementChild!);
    expect(chat.scrollTop).toBe(700);
  });

  it('previews images and lists other files for download', async () => {
    mocks.getThreadMessages.mockResolvedValue({
      resultList: [
        { ...base, messageId: 90, content: 'photo.png',
          attachment: { fileId: 7, fileName: 'photo.png', fileSize: 2048, mimeType: 'image/png' } },
        { ...base, messageId: 91, content: '견적서.pdf',
          attachment: { fileId: 8, fileName: '견적서.pdf', fileSize: 3 * 1024 * 1024, mimeType: 'application/pdf' } },
      ],
      messageDate: '2026-12-28', hasPrevious: false,
    });
    await openThread();
    const image = await screen.findByRole('img', { name: 'photo.png' });
    expect(image).toHaveAttribute('src', 'blob:preview');
    expect(mocks.getAttachmentBlob).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('photo.png')).not.toBeInTheDocument();
    expect(screen.getByText('3.0MB')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '견적서.pdf 내려받기' }));
    expect(mocks.downloadAttachment).toHaveBeenCalledWith(8, '견적서.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'photo.png 크게 보기' }));
    expect(await screen.findByRole('dialog', { name: 'photo.png' })).toBeVisible();
  });
});

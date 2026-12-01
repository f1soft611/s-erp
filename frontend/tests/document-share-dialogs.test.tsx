import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationContext } from '../src/shared/context/notification';
import { buildShareMessage } from '../src/shared/components/document-share/shareMessage';
import { ApiResponseError } from '../src/shared/services/apiErrors';

const createShare = vi.fn();
const sendShareMail = vi.fn();
const cancelShare = vi.fn();
const listShares = vi.fn();

vi.mock('../src/shared/services/documentShareApi', () => ({
  createShare: (...args: unknown[]) => createShare(...args),
  sendShareMail: (...args: unknown[]) => sendShareMail(...args),
  cancelShare: (...args: unknown[]) => cancelShare(...args),
  listShares: (...args: unknown[]) => listShares(...args),
}));

import { DocumentShareMenuButton } from '../src/shared/components/document-share/DocumentShareMenuButton';

const showSuccess = vi.fn();
const writeText = vi.fn().mockResolvedValue(undefined);
const created = { shareId: 5, url: 'https://erp.example.com/share/tok123', code: 'ABCD2345', expiresAt: '2026-12-07T00:00:00' };
const CONFLICT = '이미 공유 중인 문서입니다. 기존 공유를 취소한 뒤 다시 공유하세요.';
const activeItem = {
  shareId: 4, docTitle: 't', status: 'ACTIVE', expiresAt: '2026-12-07T00:00:00', createdBy: 'u',
  createdAt: '2026-11-30T00:00:00', mine: true,
};

function renderButton() {
  const buildOptions = vi.fn(() => ({ rules: {} }));
  render(
    <NotificationContext.Provider value={{ showSuccess, showWarning: vi.fn(), showError: vi.fn() }}>
      <DocumentShareMenuButton
        docType="SALES_STATEMENT" docRefId={10} docTitle="거래명세서 TS-1"
        buildOptions={buildOptions}
        defaultRecipient={{ name: '세상종합상사', email: 'buyer@example.com' }}
      />
    </NotificationContext.Provider>,
  );
  return { buildOptions };
}

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: '공유' }));
const shareCardOf = (dialog: HTMLElement) => within(dialog).findByRole('group', { name: '공유 내용' });
const messageOf = () => buildShareMessage({ docTitle: '거래명세서 TS-1', ...created });

beforeEach(() => {
  createShare.mockReset().mockResolvedValue(created);
  sendShareMail.mockReset().mockResolvedValue({ mailId: 9, statusCd: 'SENT' });
  cancelShare.mockReset().mockResolvedValue(undefined);
  listShares.mockReset().mockResolvedValue([{ ...activeItem, shareId: 5 }]);
  showSuccess.mockReset();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  writeText.mockClear();
});

afterEach(() => vi.clearAllMocks());

describe('DocumentShareMenuButton', () => {
  it('offers mail and share choices in a menu', () => {
    renderButton();
    openMenu();
    expect(screen.getByRole('menuitem', { name: '메일로 보내기' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: '공유하기' })).toBeInTheDocument();
  });

  it('shows the customer name and mail address for confirmation and lets the user edit them', async () => {
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('거래처명')).toHaveValue('세상종합상사');
    const email = within(dialog).getByLabelText('메일 주소');
    expect(email).toHaveValue('buyer@example.com');
    fireEvent.change(email, { target: { value: 'other@example.com' } });
    expect(email).toHaveValue('other@example.com');
    expect(createShare).not.toHaveBeenCalled();
  });

  it('disables sending while the mail address is empty or malformed', async () => {
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    const email = within(dialog).getByLabelText('메일 주소');
    const send = within(dialog).getByRole('button', { name: '발송' });
    fireEvent.change(email, { target: { value: '' } });
    expect(send).toBeDisabled();
    fireEvent.change(email, { target: { value: 'not-an-email' } });
    expect(send).toBeDisabled();
    fireEvent.change(email, { target: { value: 'ok@example.com' } });
    expect(send).toBeEnabled();
  });

  it('asks the server to build the share from the document id and options, never from content', async () => {
    const { buildOptions } = renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('메일 주소'), { target: { value: 'other@example.com' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));

    await waitFor(() => expect(showSuccess).toHaveBeenCalledTimes(1));
    expect(buildOptions).toHaveBeenCalledTimes(1);
    expect(createShare).toHaveBeenCalledWith({ docType: 'SALES_STATEMENT', docRefId: 10, options: { rules: {} } });
    expect(sendShareMail).toHaveBeenCalledWith(5, {
      recipientName: '세상종합상사', recipientEmail: 'other@example.com', code: 'ABCD2345',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the dialog open and shows the failure reason inside it when mail delivery fails', async () => {
    sendShareMail.mockResolvedValue({ mailId: 9, statusCd: 'FAILED', failReason: '메일 발송에 실패했습니다(MailSendException)' });
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('메일 발송에 실패했습니다(MailSendException)');
    expect(showSuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('ignores a second click while the first send is still in flight', async () => {
    let resolveSend: (value: unknown) => void = () => undefined;
    sendShareMail.mockReturnValue(new Promise((resolve) => { resolveSend = resolve; }));
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    const send = within(dialog).getByRole('button', { name: '발송' });
    fireEvent.click(send);
    fireEvent.click(send);
    await waitFor(() => expect(sendShareMail).toHaveBeenCalledTimes(1));
    expect(createShare).toHaveBeenCalledTimes(1);
    await act(async () => { resolveSend({ mailId: 9, statusCd: 'SENT' }); });
  });

  it('shows the share as a card with the link and a large code, and copies everything with a single button', async () => {
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    const dialog = await screen.findByRole('dialog');
    const card = await shareCardOf(dialog);
    expect(within(card).getByText('거래명세서 TS-1')).toBeInTheDocument();
    expect(within(card).getByText(created.url)).toBeInTheDocument();
    expect(within(card).getByText('ABCD2345')).toBeInTheDocument();
    expect(card).toHaveTextContent('2026-12-07 00:00');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '링크 복사' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '코드 복사' })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '공유 내용 복사' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(messageOf()));
    expect(writeText).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('공유 내용을 복사했습니다.'));
  });

  it('lists the share history with status chips and compact dates', async () => {
    listShares.mockResolvedValue([
      { ...activeItem, shareId: 5 },
      { ...activeItem, shareId: 3, status: 'CANCELED', createdAt: '2026-11-29T08:30:00', expiresAt: '2026-12-06T08:30:00' },
      { ...activeItem, shareId: 2, status: 'EXPIRED', createdAt: '2026-11-20T10:00:00', expiresAt: '2026-11-27T10:00:00' },
    ]);
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    const dialog = await screen.findByRole('dialog');

    const history = await within(dialog).findByRole('list', { name: '공유 이력' });
    const rows = within(history).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('사용 중');
    expect(rows[0]).toHaveTextContent('2026-11-30 00:00 공유');
    expect(rows[0]).toHaveTextContent('2026-12-07 00:00 만료');
    expect(rows[1]).toHaveTextContent('취소됨');
    expect(rows[2]).toHaveTextContent('만료됨');
    expect(within(rows[0]).getByRole('button', { name: '공유 취소' })).toBeInTheDocument();
    expect(within(rows[1]).queryByRole('button', { name: '공유 취소' })).not.toBeInTheDocument();
  });

  it('reuses the same link and code when sharing after a mail was sent', async () => {
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    let dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    dialog = await screen.findByRole('dialog');
    const card = await shareCardOf(dialog);
    expect(within(card).getByText(created.url)).toBeInTheDocument();
    expect(within(card).getByText('ABCD2345')).toBeInTheDocument();
    expect(createShare).toHaveBeenCalledTimes(1);
  });

  it('cancels an active share after confirmation and toasts the result', async () => {
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('button', { name: '공유 취소' }));

    const confirmDialog = (await screen.findAllByRole('dialog')).pop() as HTMLElement;
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '확인' }));

    await waitFor(() => expect(cancelShare).toHaveBeenCalledWith(5));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledTimes(1));
  });

  it('shows a creation failure inside the share dialog instead of a toast', async () => {
    createShare.mockRejectedValue(new Error('공유 대상 문서를 찾을 수 없습니다.'));
    listShares.mockResolvedValue([]);
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('공유 대상 문서를 찾을 수 없습니다.');
    expect(showSuccess).not.toHaveBeenCalled();
  });
});

describe('mail dialog robustness', () => {
  it('cannot be closed while the mail is being sent, so a late failure is never lost', async () => {
    let resolveSend: (value: unknown) => void = () => undefined;
    sendShareMail.mockReturnValue(new Promise((resolve) => { resolveSend = resolve; }));
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    await waitFor(() => expect(sendShareMail).toHaveBeenCalledTimes(1));

    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    // 헤더의 X와 하단 닫기 어느 쪽으로도 닫히지 않는다.
    for (const button of within(dialog).getAllByRole('button', { name: '닫기' })) {
      fireEvent.click(button);
    }
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => { resolveSend({ mailId: 9, statusCd: 'SENT' }); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('creates a new share when the remembered one turned out to be canceled or expired (410)', async () => {
    sendShareMail.mockRejectedValueOnce(new ApiResponseError('공유가 취소·만료되었거나 더 이상 사용할 수 없습니다. 다시 공유해 주세요.', 410));
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('다시 공유해 주세요');
    expect(createShare).toHaveBeenCalledTimes(1);

    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledTimes(1));
    expect(createShare).toHaveBeenCalledTimes(2);
    expect(sendShareMail).toHaveBeenCalledTimes(2);
  });

  it('shows the duplicate-send message inside the dialog and keeps the share', async () => {
    sendShareMail.mockRejectedValueOnce(new ApiResponseError('같은 수신자에게 방금 메일을 보냈습니다. 잠시 후 다시 시도해 주세요.', 409));
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('잠시 후 다시 시도');

    fireEvent.click(within(dialog).getByRole('button', { name: '발송' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledTimes(1));
    expect(createShare).toHaveBeenCalledTimes(1);
  });
});

describe('one active share per document', () => {
  it('explains the conflict and lists the existing share with a cancel button instead of making a new link', async () => {
    createShare.mockRejectedValue(new ApiResponseError(CONFLICT, 409));
    listShares.mockResolvedValue([activeItem]);
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(CONFLICT);
    expect(await within(dialog).findByRole('button', { name: '공유 취소' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('group', { name: '공유 내용' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '새로 공유하기' })).toBeDisabled();
    expect(listShares).toHaveBeenCalledWith('SALES_STATEMENT', 10);
  });

  it('lets the user cancel the old share and then create a new one', async () => {
    createShare.mockRejectedValueOnce(new ApiResponseError(CONFLICT, 409));
    listShares.mockResolvedValueOnce([activeItem]).mockResolvedValue([{ ...activeItem, status: 'CANCELED' }]);
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('button', { name: '공유 취소' }));
    const confirmDialog = (await screen.findAllByRole('dialog')).pop() as HTMLElement;
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '확인' }));
    await waitFor(() => expect(cancelShare).toHaveBeenCalledWith(4));

    const again = await within(dialog).findByRole('button', { name: '새로 공유하기' });
    await waitFor(() => expect(again).toBeEnabled());
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(again);

    const card = await shareCardOf(dialog);
    expect(within(card).getByText(created.url)).toBeInTheDocument();
    expect(createShare).toHaveBeenCalledTimes(2);
  });

  it('moves from the mail dialog to the share management dialog when mailing hits the conflict', async () => {
    createShare.mockRejectedValue(new ApiResponseError(CONFLICT, 409));
    listShares.mockResolvedValue([activeItem]);
    renderButton();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const mailDialog = await screen.findByRole('dialog');
    fireEvent.click(within(mailDialog).getByRole('button', { name: '발송' }));

    await waitFor(() => expect(screen.getByRole('dialog', { name: '공유하기' })).toBeInTheDocument());
    const dialog = screen.getByRole('dialog', { name: '공유하기' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(CONFLICT);
    expect(sendShareMail).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: '메일로 보내기' })).not.toBeInTheDocument();
  });
});

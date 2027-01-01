import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PushEnablePrompt } from '../src/shared/components/PushEnablePrompt';
import * as push from '../src/shared/services/pushSubscriptionService';

vi.mock('../src/shared/services/pushSubscriptionService', () => ({
  getPushSubscriptionStatus: vi.fn(),
  enablePushOnCurrentDevice: vi.fn(),
}));
vi.mock('../src/shared/services/authService', () => ({
  getStoredAuth: () => ({ tenantCode: 'T1111111111', userId: 'kim' }),
}));

const status = vi.mocked(push.getPushSubscriptionStatus);
const enable = vi.mocked(push.enablePushOnCurrentDevice);
const MESSAGE = '이 기기에서 알림을 받으려면 웹 푸시를 켜 주세요.';

describe('PushEnablePrompt', () => {
  beforeEach(() => {
    window.localStorage.clear();
    status.mockReset().mockResolvedValue({ state: 'disabled', enabled: true });
    enable.mockReset().mockResolvedValue({ state: 'enabled', enabled: true });
    vi.stubGlobal('Notification', { permission: 'default' });
  });

  it('asks once and stays closed after dismissal', async () => {
    const first = render(<PushEnablePrompt />);
    expect(await screen.findByText(MESSAGE)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    first.unmount();

    render(<PushEnablePrompt />);
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    // 요청 한도(분당 10회)를 쓰지 않도록 다시 묻지 않는다.
    expect(status).toHaveBeenCalledTimes(1);
  });

  // 상단바 안에 그리면 상단바의 쌓임 순서에 갇혀 사이드바 밑에 깔린다.
  it('renders outside its parent so the sidebar cannot cover it', async () => {
    const { container } = render(<PushEnablePrompt />);
    const message = await screen.findByText(MESSAGE);
    expect(container).not.toContainElement(message);
    expect(document.body).toContainElement(message);
  });

  it('stops asking the server once push is already on', async () => {
    status.mockResolvedValue({ state: 'enabled', enabled: true });
    const first = render(<PushEnablePrompt />);
    await waitFor(() => expect(window.localStorage.getItem('s-erp:push-prompt:T1111111111:kim')).toBe('1'));
    first.unmount();

    render(<PushEnablePrompt />);
    expect(status).toHaveBeenCalledTimes(1);
  });

  it('turns push on from the prompt', async () => {
    render(<PushEnablePrompt />);
    fireEvent.click(await screen.findByRole('button', { name: '켜기' }));
    await waitFor(() => expect(enable).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument());
  });

  it('keeps the prompt with an error when turning on fails', async () => {
    enable.mockRejectedValue(new Error('x'));
    render(<PushEnablePrompt />);
    fireEvent.click(await screen.findByRole('button', { name: '켜기' }));
    expect(await screen.findByText('웹 푸시를 켜지 못했습니다. 내 정보에서 다시 시도해 주세요.')).toBeInTheDocument();
  });

  it.each([
    [{ state: 'enabled' as const, enabled: true }],
    [{ state: 'disabled' as const, enabled: false }],
    [{ state: 'denied' as const, enabled: true }],
    [{ state: 'unsupported' as const }],
  ])('stays silent for %o', async (value) => {
    status.mockResolvedValue(value);
    render(<PushEnablePrompt />);
    await waitFor(() => expect(status).toHaveBeenCalled());
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it('turns push back on silently for the user who logged out with it on', async () => {
    vi.stubGlobal('Notification', { permission: 'granted' });
    window.localStorage.setItem('s-erp:push-restore', 'T1111111111:kim');
    render(<PushEnablePrompt />);
    await waitFor(() => expect(enable).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(window.localStorage.getItem('s-erp:push-restore')).toBeNull());
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });
});

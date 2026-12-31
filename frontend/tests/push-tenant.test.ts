import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPushRestore,
  dropOtherOwnerPushSubscription,
  releasePushOnLogout,
  shouldRestorePush,
} from '../src/shared/services/pushTenant';

const unsubscribe = vi.fn().mockResolvedValue(true);
const session = { tenantCode: 'T1111111111', userId: 'kim' };

function installBrowser(subscribed = true) {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue({ pushManager: {
      getSubscription: vi.fn().mockResolvedValue(subscribed ? { unsubscribe } : null),
    } }) },
  });
}

function record(tenantCode: string, userId?: string) {
  window.localStorage.setItem('s-erp:push-tenant', tenantCode);
  if (userId) window.localStorage.setItem('s-erp:push-user', userId);
}

afterEach(() => {
  window.localStorage.clear();
  unsubscribe.mockClear();
});

describe('push subscription after logging in as another owner', () => {
  it('removes the subscription this browser made for a different tenant', async () => {
    installBrowser();
    record('T1111111111', 'kim');
    await dropOtherOwnerPushSubscription('T2222222222', 'kim');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('s-erp:push-tenant')).toBeNull();
  });

  it('removes the subscription of a different user of the same tenant', async () => {
    installBrowser();
    record('T1111111111', 'kim');
    await dropOtherOwnerPushSubscription('T1111111111', 'lee');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    // 밀려난 사용자가 돌아오면 다시 켠다.
    expect(shouldRestorePush('T1111111111', 'kim')).toBe(true);
  });

  it('keeps it for the same owner and when no owner was recorded', async () => {
    installBrowser();
    await dropOtherOwnerPushSubscription('T1111111111', 'kim');
    record('T1111111111');
    await dropOtherOwnerPushSubscription('T1111111111', 'lee');
    record('T1111111111', 'kim');
    await dropOtherOwnerPushSubscription('T1111111111', 'kim');
    expect(unsubscribe).not.toHaveBeenCalled();
  });
});

describe('push subscription on logout', () => {
  it('unsubscribes this device and remembers to restore it for the same user only', async () => {
    installBrowser();
    record('T1111111111', 'kim');
    await releasePushOnLogout(session);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(shouldRestorePush('T1111111111', 'kim')).toBe(true);
    expect(shouldRestorePush('T1111111111', 'lee')).toBe(false);
    clearPushRestore();
    expect(shouldRestorePush('T1111111111', 'kim')).toBe(false);
  });

  it('does not ask to restore when push was off', async () => {
    installBrowser(false);
    await releasePushOnLogout(session);
    expect(shouldRestorePush('T1111111111', 'kim')).toBe(false);
  });
});

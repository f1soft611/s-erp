import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropOtherTenantPushSubscription } from '../src/shared/services/pushTenant';

const unsubscribe = vi.fn().mockResolvedValue(true);

function installBrowser() {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue({ pushManager: { getSubscription: vi.fn().mockResolvedValue({ unsubscribe }) } }) },
  });
}

describe('push subscription after logging in to another tenant', () => {
  afterEach(() => {
    window.localStorage.clear();
    unsubscribe.mockClear();
  });

  it('removes the subscription this browser made for a different tenant', async () => {
    installBrowser();
    window.localStorage.setItem('s-erp:push-tenant', 'T1111111111');
    await dropOtherTenantPushSubscription('T2222222222');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('s-erp:push-tenant')).toBeNull();
  });

  it('keeps it for the same tenant and when no tenant was recorded', async () => {
    installBrowser();
    await dropOtherTenantPushSubscription('T2222222222');
    window.localStorage.setItem('s-erp:push-tenant', 'T2222222222');
    await dropOtherTenantPushSubscription('T2222222222');
    expect(unsubscribe).not.toHaveBeenCalled();
  });
});

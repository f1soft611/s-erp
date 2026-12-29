// 테넌트마다 DB가 달라, 이 브라우저의 웹 푸시 구독이 어느 테넌트의 것인지 기억한다.
const PUSH_TENANT_KEY = 's-erp:push-tenant';

export function rememberPushTenant(tenantCode: string | undefined): void {
  if (tenantCode) window.localStorage.setItem(PUSH_TENANT_KEY, tenantCode);
}

export function isOtherTenantSubscription(tenantCode: string | undefined): boolean {
  const registered = window.localStorage.getItem(PUSH_TENANT_KEY);
  return Boolean(registered && tenantCode && registered !== tenantCode);
}

/**
 * 다른 테넌트로 로그인하면 이전 구독을 브라우저에서 해제한다.
 * 이전 테넌트의 서버는 만료 응답을 받아 스스로 끈다. 실패해도 로그인은 막지 않는다.
 */
export async function dropOtherTenantPushSubscription(tenantCode: string): Promise<void> {
  if (!isOtherTenantSubscription(tenantCode) || !navigator.serviceWorker) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
    window.localStorage.removeItem(PUSH_TENANT_KEY);
  } catch {
    // 푸시를 다시 켤 때 새 구독으로 바뀐다.
  }
}

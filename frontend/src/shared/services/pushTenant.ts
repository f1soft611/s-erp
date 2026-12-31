// 테넌트마다 DB가 달라, 이 브라우저의 웹 푸시 구독이 누구(테넌트·사용자)의 것인지 기억한다.
const PUSH_TENANT_KEY = 's-erp:push-tenant';
const PUSH_USER_KEY = 's-erp:push-user';
/** 푸시를 켠 채 로그아웃했거나 다른 사용자에게 밀려난 사용자. 다시 들어오면 켠다. */
const PUSH_RESTORE_KEY = 's-erp:push-restore';

export function rememberPushOwner(tenantCode: string | undefined, userId: string | undefined): void {
  if (tenantCode) window.localStorage.setItem(PUSH_TENANT_KEY, tenantCode);
  if (userId) window.localStorage.setItem(PUSH_USER_KEY, userId);
}

export function isOtherOwnerSubscription(tenantCode: string | undefined, userId: string | undefined): boolean {
  const tenant = window.localStorage.getItem(PUSH_TENANT_KEY);
  const user = window.localStorage.getItem(PUSH_USER_KEY);
  return Boolean((tenant && tenantCode && tenant !== tenantCode) || (user && userId && user !== userId));
}

export function shouldRestorePush(tenantCode: string, userId: string): boolean {
  return window.localStorage.getItem(PUSH_RESTORE_KEY) === `${tenantCode}:${userId}`;
}

export function clearPushRestore(): void {
  window.localStorage.removeItem(PUSH_RESTORE_KEY);
}

/** 이 기기의 구독을 해제한다. 해제할 구독이 있었으면 true. */
async function unsubscribeThisDevice(): Promise<boolean> {
  if (!navigator.serviceWorker) return false;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return false;
  await subscription.unsubscribe();
  window.localStorage.removeItem(PUSH_TENANT_KEY);
  window.localStorage.removeItem(PUSH_USER_KEY);
  return true;
}

/**
 * 다른 테넌트나 다른 사용자로 로그인하면 이전 구독을 브라우저에서 해제한다.
 * 이전 서버는 만료 응답을 받아 스스로 끈다. 실패해도 로그인은 막지 않는다.
 */
export async function dropOtherOwnerPushSubscription(tenantCode: string, userId: string): Promise<void> {
  if (!isOtherOwnerSubscription(tenantCode, userId)) return;
  const previousTenant = window.localStorage.getItem(PUSH_TENANT_KEY);
  const previousUser = window.localStorage.getItem(PUSH_USER_KEY);
  try {
    if (await unsubscribeThisDevice() && previousTenant && previousUser) {
      window.localStorage.setItem(PUSH_RESTORE_KEY, `${previousTenant}:${previousUser}`);
    }
  } catch {
    // 푸시를 다시 켤 때 새 구독으로 바뀐다.
  }
}

/** 직접 로그아웃할 때 이 기기의 알림을 끈다. 세션 만료에는 쓰지 않는다. */
export async function releasePushOnLogout(session: { tenantCode: string; userId: string } | null): Promise<void> {
  if (!session) return;
  try {
    if (await unsubscribeThisDevice()) {
      window.localStorage.setItem(PUSH_RESTORE_KEY, `${session.tenantCode}:${session.userId}`);
    }
  } catch {
    console.warn('이 기기의 웹 푸시를 해제하지 못했습니다.');
  }
}

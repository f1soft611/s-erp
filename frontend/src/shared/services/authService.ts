import type { LoginFormValues } from '../../pages/auth/types/auth';
import { dropOtherOwnerPushSubscription } from './pushTenant';

export interface LoginRequest extends LoginFormValues {}

export interface AuthSession {
  popupSessionId?: string;
  tenantCode: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  /** 초기화·최초 발급 계정은 비밀번호를 바꿀 때까지 true. 이 동안은 비밀번호 변경 화면만 쓸 수 있다. */
  passwordChangeRequired?: boolean;
}

const AUTH_STORAGE_KEY = 's-erp-auth';
const AUTH_CHANGE_EVENT = 's-erp-auth-change';
const SESSION_NOTICE_KEY = 's-erp-session-notice';
const SESSION_NOTICE_SEVERITY_KEY = 's-erp-session-notice-severity';
export type SessionNoticeSeverity = 'error' | 'info';

export const resolveApiBaseUrl = (
  hostname: string = typeof window === 'undefined'
    ? 'localhost'
    : window.location.hostname,
  configuredBaseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL,
): string => {
  const normalized = configuredBaseUrl?.trim();
  if (normalized) {
    return normalized.replace(/\/$/, '');
  }

  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  ) {
    return 'http://localhost:8080';
  }

  return '';
};

const API_BASE_URL = resolveApiBaseUrl();
const ACCESS_TOKEN_VALIDITY_MS = 15 * 60 * 1000;
const ACCESS_TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
const SESSION_WARNING_MESSAGE =
  '로그인 세션이 1분 후에 만료됩니다. 중요한 작업은 저장해 주세요.';
const SESSION_EXPIRED_MESSAGE =
  '세션이 만료되어 다시 로그인해야 합니다. 잠시 후 다시 시도해 주세요.';

const syncBrowserLocation = (nextPath: string): void => {
  if (typeof window === 'undefined') {
    return;
  }

  const currentPath = window.location.pathname;
  if (currentPath !== nextPath) {
    window.history.pushState({}, '', nextPath);
  }

  window.dispatchEvent(new PopStateEvent('popstate'));
};

const notifyAuthChange = (): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
};

export const getStoredAuth = (): AuthSession | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const rawValue = window.localStorage.getItem(AUTH_STORAGE_KEY);

  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue) as AuthSession;
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
};

export const isTokenExpired = (auth: AuthSession | null): boolean => {
  if (!auth?.expiresAt) {
    return true;
  }

  const expiresAt = Date.parse(auth.expiresAt);
  return Number.isNaN(expiresAt) || Date.now() >= expiresAt;
};

export const getSessionRemainingMs = (auth: AuthSession | null): number => {
  if (!auth?.expiresAt) {
    return 0;
  }

  const expiresAt = Date.parse(auth.expiresAt);
  if (Number.isNaN(expiresAt)) {
    return 0;
  }

  return Math.max(0, expiresAt - Date.now());
};

export const getSessionRemainingLabel = (auth: AuthSession | null): string => {
  const remainingMs = getSessionRemainingMs(auth);
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
};

export const isAccessTokenExpiringSoon = (
  auth: AuthSession | null,
  bufferMs: number = ACCESS_TOKEN_REFRESH_BUFFER_MS,
): boolean => {
  if (!auth?.expiresAt) {
    return true;
  }

  const expiresAt = Date.parse(auth.expiresAt);
  if (Number.isNaN(expiresAt)) {
    return true;
  }

  return Date.now() + bufferMs >= expiresAt;
};

export const setSessionNotice = (
  message: string | null,
  severity: SessionNoticeSeverity = 'error',
): void => {
  if (typeof window === 'undefined') {
    return;
  }

  if (!message) {
    window.localStorage.removeItem(SESSION_NOTICE_KEY);
    window.localStorage.removeItem(SESSION_NOTICE_SEVERITY_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_NOTICE_KEY, message);
  window.localStorage.setItem(SESSION_NOTICE_SEVERITY_KEY, severity);
};

export const readSessionNoticeSeverity = (): SessionNoticeSeverity => {
  if (typeof window === 'undefined') {
    return 'error';
  }

  return window.localStorage.getItem(SESSION_NOTICE_SEVERITY_KEY) === 'info'
    ? 'info'
    : 'error';
};

export const readSessionNotice = (): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage.getItem(SESSION_NOTICE_KEY);
};

export const refreshAccessToken = async (): Promise<AuthSession | null> => {
  const auth = getStoredAuth();

  if (!auth?.refreshToken) {
    setSessionNotice(SESSION_EXPIRED_MESSAGE);
    logout();
    return null;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: auth.refreshToken }),
    });

    const body = (await response.json()) as {
      resultCode?: number | string;
      resultMessage?: string;
      jToken?: string;
      refreshToken?: string;
    };

    if (!response.ok || String(body.resultCode) !== '200' || !body.jToken) {
      const failureMessage = body.resultMessage || SESSION_EXPIRED_MESSAGE;
      setSessionNotice(failureMessage);
      logout();
      return null;
    }

    const nextSession: AuthSession = {
      ...auth,
      accessToken: body.jToken,
      refreshToken: body.refreshToken ?? auth.refreshToken,
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_VALIDITY_MS).toISOString(),
    };

    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    setSessionNotice(null);
    notifyAuthChange();
    return nextSession;
  } catch {
    setSessionNotice(SESSION_EXPIRED_MESSAGE);
    logout();
    return null;
  }
};

export { SESSION_WARNING_MESSAGE, SESSION_EXPIRED_MESSAGE };

export const isAuthenticated = (): boolean => {
  const auth = getStoredAuth();

  if (!auth) {
    return false;
  }

  if (isTokenExpired(auth)) {
    if (!auth.refreshToken) {
      setSessionNotice(SESSION_EXPIRED_MESSAGE);
      logout();
      return false;
    }

    return true;
  }

  return true;
};

const SERVER_UNAVAILABLE_MESSAGE =
  '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.';

interface LoginJwtResponse {
  resultCode: string;
  resultMessage: string;
  jToken?: string;
  refreshToken?: string;
  resultVO?: { passwordChangeRequired?: boolean } | null;
}

export const login = async (
  credentials: LoginRequest,
): Promise<{ message: string; session: AuthSession }> => {
  if (!credentials.tenantCode || !credentials.userId || !credentials.password) {
    throw new Error('필수 값이 누락되었습니다.');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login-jwt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantCode: credentials.tenantCode,
        id: credentials.userId,
        password: credentials.password,
      }),
    });
  } catch {
    throw new Error(SERVER_UNAVAILABLE_MESSAGE);
  }

  // 서버가 내려가 있으면 프록시/게이트웨이가 JSON이 아닌 HTML 오류 페이지를 돌려줄 수 있다.
  let body: LoginJwtResponse;
  try {
    body = (await response.json()) as LoginJwtResponse;
  } catch {
    throw new Error(SERVER_UNAVAILABLE_MESSAGE);
  }

  if (!response.ok || body.resultCode !== '200' || !body.jToken) {
    throw new Error(body.resultMessage || '로그인에 실패했습니다.');
  }

  const session: AuthSession = {
    popupSessionId: Array.from(
      crypto.getRandomValues(new Uint32Array(4)),
      (value) => value.toString(16).padStart(8, '0'),
    ).join(''),
    tenantCode: credentials.tenantCode,
    userId: credentials.userId,
    accessToken: body.jToken,
    refreshToken: body.refreshToken ?? '',
    expiresAt: new Date(Date.now() + ACCESS_TOKEN_VALIDITY_MS).toISOString(),
    passwordChangeRequired: body.resultVO?.passwordChangeRequired === true,
  };

  setSessionNotice(null);
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  notifyAuthChange();
  void dropOtherOwnerPushSubscription(session.tenantCode, session.userId);

  return {
    message: body.resultMessage || '로그인 성공',
    session,
  };
};

/** 현재 로그인한 계정이 비밀번호를 바꿔야 하는 상태인지. */
export const isPasswordChangeRequired = (): boolean =>
  getStoredAuth()?.passwordChangeRequired === true;

/** 서버가 비밀번호 변경 필요(PASSWORD_CHANGE_REQUIRED)로 거부했을 때 세션에 표시해 변경 화면으로 보낸다. */
export const markPasswordChangeRequired = (): void => {
  const auth = getStoredAuth();
  if (!auth || auth.passwordChangeRequired === true) {
    return;
  }

  window.localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({ ...auth, passwordChangeRequired: true }),
  );
  notifyAuthChange();
};

/** 로그아웃한다. notice를 주면 로그인 화면에 그 안내문을 보여 준다(없으면 안내문을 지운다). */
export const logout = (notice?: { message: string; severity?: SessionNoticeSeverity }): void => {
  try {
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith('s-erp-notice-popups:')) window.sessionStorage.removeItem(key);
    }
  } catch {
    console.warn('공지 팝업 진행 정보를 정리하지 못했습니다.');
  }
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  setSessionNotice(notice?.message ?? null, notice?.severity);
  syncBrowserLocation('/login');
  notifyAuthChange();
};

export const subscribeAuthChange = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  // 다른 창에서 로그아웃(인증 정보 삭제)하면 이 창도 같은 상태로 맞춘다. 토큰 갱신(값 변경)은 통지하지 않는다.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || (event.key === AUTH_STORAGE_KEY && event.newValue === null)) {
      listener();
    }
  };
  window.addEventListener(AUTH_CHANGE_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};

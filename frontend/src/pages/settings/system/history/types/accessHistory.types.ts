export type AccessEventCd = 'LOGIN_OK' | 'LOGIN_FAIL' | 'LOGOUT' | 'MENU_OPEN';

export type AccessFailReason = 'ACCOUNT_LOCKED' | 'INVALID_CREDENTIALS';

/** 접속 이력 한 건(사양서 §3.1). occurredAt은 ISO 문자열 또는 epoch 숫자로 올 수 있다. */
export type AccessLogRow = {
  accessLogId: number;
  tenantId: number;
  eventCd: AccessEventCd;
  loginCode: string | null;
  userNm: string | null;
  menuCode: string | null;
  menuNm: string | null;
  menuUrl: string | null;
  failReason: AccessFailReason | string | null;
  ip: string | null;
  userAgent: string | null;
  occurredAt: string | number | null;
};

export type AccessHistoryQuery = {
  from: string;
  to: string;
  eventCd?: AccessEventCd;
  keyword?: string;
  tenantId?: number;
  page: number;
  size: number;
};

export type AccessHistoryResult = { items: AccessLogRow[]; total: number };

export const ACCESS_EVENT_LABELS: Record<AccessEventCd, string> = {
  LOGIN_OK: '로그인 성공',
  LOGIN_FAIL: '로그인 실패',
  LOGOUT: '로그아웃',
  MENU_OPEN: '메뉴 진입',
};

export const ACCESS_FAIL_REASON_LABELS: Record<AccessFailReason, string> = {
  ACCOUNT_LOCKED: '잠긴 계정',
  INVALID_CREDENTIALS: '인증 실패',
};

export const ACCESS_HISTORY_PAGE_SIZE = 20;

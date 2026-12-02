export type MailHistoryRow = {
  mailId: number;
  mailTypeCd: string;
  recipientName: string | null;
  recipientEmail: string | null;
  subject: string | null;
  statusCd: string;
  failReason: string | null;
  sentAt: string | null;
  createdAt: string | null;
  receiptStatus: string | null;
};

export type MailHistoryQuery = {
  from?: string;
  to?: string;
  statusCd?: string;
  recipient?: string;
  mailTypeCd?: string;
  pageIndex?: number;
  pageUnit?: number;
  unpaged?: boolean;
};

export type MailHistoryResult = {
  items: MailHistoryRow[];
  total: number;
};

export const MAIL_HISTORY_PAGE_SIZE = 20;

/** 발송 상태·메일 종류 선택지는 공통코드(MAIL_STATUS, MAIL_TYPE)에서 읽는다. */
export const MAIL_HISTORY_RECEIPT_LABELS: Record<string, string> = {
  LINK_CONFIRMED: '링크 접속 확인',
  OPENED_ESTIMATED: '열람 추정',
  UNCONFIRMED: '미확인',
  FAILED: '발송 실패',
};

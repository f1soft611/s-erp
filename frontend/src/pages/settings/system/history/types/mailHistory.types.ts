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
  pageIndex: number;
  pageUnit: number;
};

export type MailHistoryResult = {
  items: MailHistoryRow[];
  total: number;
};

export const MAIL_HISTORY_PAGE_SIZE = 20;

export const MAIL_HISTORY_STATUS_OPTIONS = [
  { value: 'REQUESTED', label: '발송 요청' },
  { value: 'SENT', label: '발송 완료' },
  { value: 'FAILED', label: '발송 실패' },
] as const;

export const MAIL_HISTORY_TYPE_OPTIONS = [
  { value: 'DOCUMENT_SHARE', label: '문서 공유' },
] as const;

export const MAIL_HISTORY_STATUS_LABELS: Record<string, string> = {
  REQUESTED: '발송 요청',
  SENT: '발송 완료',
  FAILED: '발송 실패',
};

export const MAIL_HISTORY_RECEIPT_LABELS: Record<string, string> = {
  LINK_CONFIRMED: '링크 접속 확인',
  OPENED_ESTIMATED: '열람 추정',
  UNCONFIRMED: '미확인',
  FAILED: '발송 실패',
};

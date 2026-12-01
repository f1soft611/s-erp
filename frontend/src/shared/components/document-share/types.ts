import type { ComponentType } from 'react';

export type ShareStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELED';

/** 공유 내용은 보내지 않는다. 서버가 문서 번호로 권한을 확인하고 원본에서 스냅샷을 만든다. */
export interface CreateShareRequest {
  docType: string;
  docRefId: number;
  /** 표시 옵션(예: 소수점 규칙) */
  options?: unknown;
}

export interface CreatedShare {
  shareId: number;
  url: string;
  code: string;
  expiresAt: string | number;
}

export interface SendShareMailRequest {
  recipientName: string;
  recipientEmail: string;
  code: string;
}

export interface MailSendOutcome {
  mailId: number;
  statusCd: 'SENT' | 'FAILED';
  failReason?: string | null;
}

export interface ShareListItem {
  shareId: number;
  docTitle: string;
  status: ShareStatus;
  expiresAt: string;
  createdBy: string;
  createdAt: string;
  mine: boolean;
}

export interface SharedMeta {
  available: boolean;
  docType?: string | null;
  docTitle?: string | null;
  status?: 'EXPIRED' | 'CANCELED' | null;
}

/** 공개 열람 화면과 미리보기가 문서 종류별로 쓰는 출력 컴포넌트 등록 항목 */
export interface DocumentShareEntry<T = unknown> {
  label: string;
  Renderer: ComponentType<{ payload: T }>;
  /** 인쇄하는 동안 body에 붙일 클래스. 문서별 인쇄 CSS가 이 클래스로 출력물만 남긴다. */
  printBodyClass?: string;
}

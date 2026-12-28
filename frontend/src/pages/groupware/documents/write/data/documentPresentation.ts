import type {
  ApprovalDocumentStatus,
  ApprovalStatusColor,
  ApprovalStatus,
  DocumentApprovalRecord,
  DocumentApprovalScope,
  DocumentKind,
} from '../types/documentWrite.types';

export type { ApprovalStatusColor } from '../types/documentWrite.types';
export type DocumentKindColor = 'primary' | 'success' | 'warning' | 'secondary';

export type ApprovalStatusPresentation = {
  label: ApprovalStatus;
  color: ApprovalStatusColor;
  variant: 'filled' | 'outlined';
};

export type DocumentKindPresentation = {
  label: string;
  color: DocumentKindColor;
  variant: 'outlined';
};

const approvalStatusPresentation: Record<
  ApprovalDocumentStatus,
  ApprovalStatusPresentation
> = {
  DRAFT: { label: '임시저장', color: 'default', variant: 'filled' },
  PENDING: { label: '결재진행중', color: 'info', variant: 'filled' },
  IN_PROGRESS: { label: '결재진행중', color: 'info', variant: 'filled' },
  COMPLETED: { label: '승인', color: 'success', variant: 'filled' },
  REJECTED: { label: '반려', color: 'error', variant: 'filled' },
  REVISION_REQUESTED: { label: '보완요청', color: 'warning', variant: 'filled' },
};

const documentKindPresentation: Record<DocumentKind, DocumentKindPresentation> = {
  기안서: { label: '기안', color: 'primary', variant: 'outlined' },
  업무연락: { label: '업무', color: 'success', variant: 'outlined' },
  지출결의서: { label: '지출', color: 'warning', variant: 'outlined' },
  근태신청: { label: '근태', color: 'secondary', variant: 'outlined' },
};

const documentKindByType: Record<DocumentApprovalRecord['documentType'], DocumentKind> = {
  DRAFTING: '기안서',
  BUSINESS_CONTACT: '업무연락',
  EXPENSE_RESOLUTION: '지출결의서',
  ATTENDANCE_APPLICATION: '근태신청',
};

const documentApprovalScopeLabels: Record<DocumentApprovalScope, string> = {
  ALL: '전체',
  MY_PENDING: '내가 처리할 결재',
  MY_REFERENCE_PENDING: '참조 확인 대기',
  MY_FINAL_CONFIRMATION_PENDING: '내가 최종 확인할 문서',
  IN_PROGRESS: '결재 진행 중',
  DRAFT: '작성 중 문서',
  COMPLETED: '승인',
  REVISION_REQUESTED: '보완요청',
  REJECTED: '반려',
};

const documentApprovalScopes = [
  'ALL',
  'MY_PENDING',
  'MY_REFERENCE_PENDING',
  'MY_FINAL_CONFIRMATION_PENDING',
  'IN_PROGRESS',
  'DRAFT',
  'COMPLETED',
  'REVISION_REQUESTED',
  'REJECTED',
] as const satisfies readonly DocumentApprovalScope[];

export function parseDocumentApprovalScope(
  value: string | null,
): DocumentApprovalScope | null {
  return documentApprovalScopes.find((scope) => scope === value) ?? null;
}

function isDocumentType(
  value: DocumentKind | DocumentApprovalRecord['documentType'],
): value is DocumentApprovalRecord['documentType'] {
  return Object.prototype.hasOwnProperty.call(documentKindByType, value);
}

export function getApprovalStatusPresentation(
  status: ApprovalDocumentStatus,
  documentType?: DocumentApprovalRecord['documentType'],
): ApprovalStatusPresentation {
  if (status === 'COMPLETED' && documentType === 'BUSINESS_CONTACT') {
    return { label: '발송완료', color: 'info', variant: 'filled' };
  }
  return approvalStatusPresentation[status];
}

export function formatApprovalSystemEventContent(
  eventType: string,
  content: string,
): string {
  const prefix =
    eventType === 'REJECTED'
      ? '문서가 반려되었습니다.'
      : eventType === 'RETURNED'
        ? '문서 보완이 요청되었습니다.'
        : null;
  if (!prefix || !content.startsWith(`${prefix} 사유: `)) return content;
  return `${prefix}\n${content.slice(prefix.length + 1)}`;
}

export function getApprovalSystemEventPresentation(
  eventType: string,
): Omit<ApprovalStatusPresentation, 'label'> & { label: string } | undefined {
  switch (eventType) {
    case 'DRAFT_SAVED':
      return getApprovalStatusPresentation('DRAFT');
    case 'SUBMITTED':
      return { ...getApprovalStatusPresentation('PENDING'), label: '결재신청' };
    case 'RESUBMITTED':
      return { ...getApprovalStatusPresentation('PENDING'), label: '재상신' };
    case 'SUBMISSION_CANCELED':
      return { ...getApprovalStatusPresentation('REJECTED'), label: '결재신청 취소', variant: 'outlined' };
    case 'APPROVAL_CANCELED':
      return { ...getApprovalStatusPresentation('REJECTED'), label: '결재 승인 취소', variant: 'outlined' };
    case 'REJECTED':
      return getApprovalStatusPresentation('REJECTED');
    case 'APPROVED':
      return getApprovalStatusPresentation('COMPLETED');
    case 'COMPLETED':
      return { ...getApprovalStatusPresentation('COMPLETED'), label: '완료' };
    case 'REFERENCE_CONFIRMED':
      return { ...getApprovalStatusPresentation('COMPLETED'), label: '참조 확인' };
    case 'FINAL_CONFIRMATION_CONFIRMED':
      return { ...getApprovalStatusPresentation('COMPLETED'), label: '최종확인' };
    case 'REFERENCE_ADDED':
      return { label: '참조자 추가', color: 'info', variant: 'outlined' };
    case 'RETURNED':
      return getApprovalStatusPresentation('REVISION_REQUESTED');
    default:
      return undefined;
  }
}

export function getApprovalLineStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    WAITING: '대기',
    PENDING: '처리 중',
    APPROVED: '승인',
    REJECTED: '반려',
    RETURNED: '보완요청',
  };
  return labels[status] ?? status;
}

/** 결재선 원형 도장에 쓰는 문구. */
export function getApprovalLineSealLabel(status: string): string {
  if (status === 'RETURNED') return '보완\n요청';
  return status === 'PENDING' ? '진행' : getApprovalLineStatusLabel(status);
}

export type ApprovalLineStatusTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'error'
  | 'warning';

export const approvalLineStatusTones: Record<string, ApprovalLineStatusTone> = {
  WAITING: 'neutral',
  PENDING: 'primary',
  APPROVED: 'success',
  REJECTED: 'error',
  RETURNED: 'warning',
};

/** 결재자가 처리를 마친 상태. */
export const completedApprovalStatuses = new Set(['APPROVED', 'REJECTED', 'RETURNED']);

export function getDocumentKindFromType(
  documentType: DocumentApprovalRecord['documentType'],
): DocumentKind {
  return documentKindByType[documentType];
}

export function getDocumentApprovalScopeLabel(
  scope: DocumentApprovalScope,
): string {
  return documentApprovalScopeLabels[scope];
}

export function getDocumentKindPresentation(
  kind: DocumentKind | DocumentApprovalRecord['documentType'],
): DocumentKindPresentation {
  const documentKind = isDocumentType(kind) ? documentKindByType[kind] : kind;
  return documentKindPresentation[documentKind];
}

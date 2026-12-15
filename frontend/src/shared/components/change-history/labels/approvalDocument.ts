import { HIDDEN, type FieldEntry } from './fieldEntry';

/** APPROVAL_DOCUMENT(전자결재 문서) 항목명. 문서작성·문서현황 화면 용어와 같은 이름을 쓴다. 키는 JSON 경로. */
export const APPROVAL_DOCUMENT_LABELS: Record<string, FieldEntry> = {
  electronicApprovalId: HIDDEN('전자결재 ID'),
  documentNo: '문서번호',
  documentType: '문서종류',
  documentStatus: '문서상태',
  title: '제목',
  draftingWorkCategoryId: HIDDEN('기안업무분류 ID'),
  drafterId: HIDDEN('기안자 ID'),
  drafterName: '기안자',
  contentsText: '내용',
  submittedAt: '상신일시',
  'approvalLines[]': '결재선',
  'approvalLines[].electronicApprovalLineId': HIDDEN('결재선 ID'),
  'approvalLines[].stageOrder': '결재단계',
  'approvalLines[].participantOrder': HIDDEN('참여 순서'),
  'approvalLines[].participantType': '참여구분',
  'approvalLines[].participantUserId': HIDDEN('참여자 ID'),
  'approvalLines[].participantName': '결재자',
  'approvalLines[].participantDepartmentName': '부서',
  'approvalLines[].participantProfileImage': HIDDEN('프로필 이미지'),
  'approvalLines[].participantStampImage': HIDDEN('도장 이미지'),
  'approvalLines[].actionStatus': '결재상태',
  'approvalLines[].pendingAt': '결재대기일시',
  'approvalLines[].actionAt': '결재일시',
  'approvalLines[].actionComment': '결재의견',
};

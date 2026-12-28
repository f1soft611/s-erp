import { formatPrintDate, formatPrintDateTime } from '../../../../../shared/components/document-print/formatPrintDate';
import type { PrintDocument, PrintStampCell, PrintStampGroup } from '../../../../../shared/components/document-print/types';
import type { DocumentApprovalDetail, DocumentApprovalLine } from '../types/documentWrite.types';
import {
  approvalLineStatusTones,
  completedApprovalStatuses,
  getApprovalLineSealLabel,
  getApprovalLineStatusLabel,
  getApprovalStatusPresentation,
  getDocumentKindFromType,
} from './documentPresentation';

const PARTICIPANT_TYPE_LABELS: Record<DocumentApprovalLine['participantType'], string> = {
  APPROVAL: '결재',
  AGREEMENT: '합의',
  REFERENCE: '참조',
  FINAL_CONFIRMATION: '최종확인',
};

const byOrder = (a: DocumentApprovalLine, b: DocumentApprovalLine) =>
  a.stageOrder - b.stageOrder || a.participantOrder - b.participantOrder;

/** 결재선 화면과 같은 도장을 만든다. 도장 이미지는 처리한 결재자만 보여 준다. */
function stampCell(line: DocumentApprovalLine, head: string): PrintStampCell {
  const image = line.participantType === 'APPROVAL' && completedApprovalStatuses.has(line.actionStatus)
    ? line.participantStampImage : null;
  return {
    head,
    name: line.participantName,
    seal: {
      tone: approvalLineStatusTones[line.actionStatus] ?? 'neutral',
      label: getApprovalLineSealLabel(line.actionStatus),
      ...(image ? { image } : {}),
    },
    date: completedApprovalStatuses.has(line.actionStatus) ? formatPrintDate(line.actionAt) : '',
  };
}

/** 문서 상세를 출력 문서로 바꾼다. bodyHtml 은 상세 화면이 표시하는 본문 그대로다. */
export function buildDocumentApprovalPrint(detail: DocumentApprovalDetail, bodyHtml: string): PrintDocument {
  const lines = [...detail.approvalLines].sort(byOrder);
  const of = (type: DocumentApprovalLine['participantType']) => lines.filter((line) => line.participantType === type);

  // 상세 화면처럼 결재선에 있는 사람만 그린다(기안자는 1단계 결재자로 들어 있다). 업무연락은 결재선이 없다.
  const stampGroups: PrintStampGroup[] = detail.documentType === 'BUSINESS_CONTACT' ? []
    : ([['APPROVAL', '결재'], ['AGREEMENT', '합의']] as const)
      .map(([type, label]) => ({ label, cells: of(type).map((line) => stampCell(line, line.participantDepartmentName || label)) }))
      .filter((group) => group.cells.length > 0);

  const opinions = lines.filter((line) => line.actionComment?.trim());

  return {
    title: getDocumentKindFromType(detail.documentType),
    documentNo: detail.documentNo,
    subtitle: detail.title,
    stampGroups,
    fields: [
      { label: '제목', value: detail.title, wide: true },
      { label: '기안자', value: detail.drafterName },
      { label: '상신일', value: formatPrintDateTime(detail.submittedAt) || '-' },
      { label: '문서상태', value: getApprovalStatusPresentation(detail.documentStatus, detail.documentType).label },
      { label: '참조', value: of('REFERENCE').map((line) => line.participantName).join(', ') || '-' },
    ],
    tables: [],
    bodyHtml,
    attachments: detail.attachments.map((file) => file.fileName ?? `파일 ${file.fileId}`),
    appendixTables: opinions.length ? [{
      title: '결재 의견',
      columns: [
        { key: 'type', label: '구분', align: 'center' },
        { key: 'name', label: '이름', align: 'center' },
        { key: 'status', label: '처리', align: 'center' },
        { key: 'actionAt', label: '일시', align: 'center' },
        { key: 'comment', label: '의견' },
      ],
      rows: opinions.map((line) => ({
        type: PARTICIPANT_TYPE_LABELS[line.participantType],
        name: line.participantName,
        status: getApprovalLineStatusLabel(line.actionStatus),
        actionAt: formatPrintDateTime(line.actionAt),
        comment: line.actionComment ?? '',
      })),
    }] : [],
  };
}

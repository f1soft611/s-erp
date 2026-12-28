import { formatPrintDate, formatPrintDateTime } from '../../../../../shared/components/document-print/formatPrintDate';
import type { PrintDocument, PrintStampCell, PrintStampGroup } from '../../../../../shared/components/document-print/types';
import type { DocumentApprovalDetail, DocumentApprovalLine } from '../types/documentWrite.types';
import {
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

function stampCell(line: DocumentApprovalLine, head: string): PrintStampCell {
  const date = formatPrintDate(line.actionAt);
  if (line.actionStatus === 'APPROVED') {
    // 상세 화면과 같이 결재자만 도장을 보여 준다.
    const stampImage = line.participantType === 'APPROVAL' ? line.participantStampImage : null;
    return { head, name: line.participantName, ...(stampImage ? { stampImage } : {}), date };
  }
  if (line.actionStatus === 'REJECTED' || line.actionStatus === 'RETURNED') {
    return { head, name: line.participantName, statusText: getApprovalLineStatusLabel(line.actionStatus), date };
  }
  return { head, name: '', date: '' };
}

/** 문서 상세를 출력 문서로 바꾼다. bodyHtml 은 상세 화면이 표시하는 본문 그대로다. */
export function buildDocumentApprovalPrint(detail: DocumentApprovalDetail, bodyHtml: string): PrintDocument {
  const lines = [...detail.approvalLines].sort(byOrder);
  const of = (type: DocumentApprovalLine['participantType']) => lines.filter((line) => line.participantType === type);

  const stampGroups: PrintStampGroup[] = [{
    label: '결재',
    cells: [
      { head: '기안', name: detail.drafterName, date: formatPrintDate(detail.submittedAt) },
      ...of('APPROVAL').map((line) => stampCell(line, line.participantDepartmentName || '결재')),
    ],
  }];
  const agreements = of('AGREEMENT');
  if (agreements.length) {
    stampGroups.push({ label: '합의', cells: agreements.map((line) => stampCell(line, line.participantDepartmentName || '합의')) });
  }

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

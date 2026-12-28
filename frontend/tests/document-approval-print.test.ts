import { describe, expect, it } from 'vitest';
import { buildDocumentApprovalPrint } from '../src/pages/groupware/documents/write/data/documentApprovalPrint';
import type { DocumentApprovalDetail, DocumentApprovalLine } from '../src/pages/groupware/documents/write/types/documentWrite.types';

const line = (overrides: Partial<DocumentApprovalLine>): DocumentApprovalLine => ({
  electronicApprovalLineId: Math.random(), stageOrder: 1, participantOrder: 1, participantType: 'APPROVAL',
  participantUserId: 'u', participantName: '이름', actionStatus: 'APPROVED', actionAt: '2026-12-28 11:00:00',
  ...overrides,
});
const detail = (overrides: Partial<DocumentApprovalDetail> = {}): DocumentApprovalDetail => ({
  electronicApprovalId: 7, documentNo: 'DOC-7', eabusNo: '001', documentType: 'DRAFTING', documentStatus: 'IN_PROGRESS',
  title: '설비 구매', drafterName: '홍길동', submittedAt: '2026-12-28 10:00:00', viewCount: 0, isDrafter: true,
  draftingWorkCategoryId: null, contentsJson: '', contentsHtml: '<p>원본</p>', approvalLines: [], attachments: [],
  systemEvents: [], ...overrides,
});

describe('buildDocumentApprovalPrint', () => {
  it('문서 정보·참조·본문·첨부를 담는다', () => {
    const doc = buildDocumentApprovalPrint(detail({
      approvalLines: [
        line({ participantType: 'REFERENCE', participantName: '최총무' }),
        line({ participantType: 'REFERENCE', participantName: '정구매', participantOrder: 2 }),
      ],
      attachments: [{ fileId: 1, fileName: '견적.pdf' }, { fileId: 2 }],
    }), '<p>본문</p>');
    expect(doc).toMatchObject({ title: '기안서', documentNo: 'DOC-7', subtitle: '설비 구매', bodyHtml: '<p>본문</p>', tables: [], appendixTables: [] });
    expect(doc.fields).toEqual([
      { label: '제목', value: '설비 구매', wide: true },
      { label: '기안자', value: '홍길동' },
      { label: '상신일', value: '2026-12-28 10:00' },
      { label: '문서상태', value: '결재진행중' },
      { label: '참조', value: '최총무, 정구매' },
    ]);
    expect(doc.attachments).toEqual(['견적.pdf', '파일 2']);
  });

  it('업무연락 완료는 발송완료, 업무연락은 결재선을 그리지 않는다', () => {
    const sent = buildDocumentApprovalPrint(detail({ documentType: 'BUSINESS_CONTACT', documentStatus: 'COMPLETED' }), '');
    expect(sent.title).toBe('업무연락');
    expect(sent.fields[3].value).toBe('발송완료');
    const withLines = buildDocumentApprovalPrint(detail({ documentType: 'BUSINESS_CONTACT', approvalLines: [line({})] }), '');
    expect(withLines.stampGroups).toEqual([]);
    const draft = buildDocumentApprovalPrint(detail({ documentStatus: 'DRAFT', submittedAt: null }), '');
    expect(draft.fields[2].value).toBe('-');
    expect(draft.fields[4].value).toBe('-');
    expect(draft.stampGroups).toEqual([]);
  });

  it('기안자는 결재선의 1단계이므로 칸을 따로 더하지 않는다', () => {
    const doc = buildDocumentApprovalPrint(detail({ approvalLines: [
      line({ stageOrder: 1, participantName: '홍길동' }),
      line({ stageOrder: 2, participantName: '김팀장' }),
      line({ stageOrder: 3, participantName: '대표' }),
    ] }), '');
    expect(doc.stampGroups[0].cells.map((cell) => cell.name)).toEqual(['홍길동', '김팀장', '대표']);
  });

  it('결재·합의 칸을 상태에 따라 만든다', () => {
    const doc = buildDocumentApprovalPrint(detail({ approvalLines: [
      line({ stageOrder: 3, participantName: '대표', actionStatus: 'WAITING', actionAt: null }),
      line({ stageOrder: 1, participantName: '김팀장', participantDepartmentName: '영업부', participantStampImage: 'stamp' }),
      line({ stageOrder: 2, participantName: '이부장' }),
      line({ stageOrder: 4, participantName: '반려자', actionStatus: 'REJECTED', participantStampImage: 'data:image/png;base64,AA==' }),
      line({ stageOrder: 5, participantName: '보완자', actionStatus: 'RETURNED', participantStampImage: 'data:image/png;base64,AA==' }),
      line({ participantType: 'AGREEMENT', participantName: '박재무', participantStampImage: 'stamp2' }),
      line({ participantType: 'FINAL_CONFIRMATION', participantName: '최종' }),
    ] }), '');
    expect(doc.stampGroups[0]).toEqual({ label: '결재', cells: [
      { head: '영업부', name: '김팀장', seal: { tone: 'success', label: '승인', image: 'stamp' }, date: '12-28' },
      { head: '결재', name: '이부장', seal: { tone: 'success', label: '승인' }, date: '12-28' },
      { head: '결재', name: '대표', seal: { tone: 'neutral', label: '대기' }, date: '' },
      { head: '결재', name: '반려자', seal: { tone: 'error', label: '반려' }, date: '12-28' },
      { head: '결재', name: '보완자', seal: { tone: 'warning', label: '보완\n요청' }, date: '12-28' },
    ] });
    expect(doc.stampGroups[1]).toEqual({ label: '합의', cells: [{ head: '합의', name: '박재무', seal: { tone: 'success', label: '승인' }, date: '12-28' }] });
    expect(doc.stampGroups).toHaveLength(2);
  });

  it('의견이 있는 참여자만 결재 의견 표에 둔다', () => {
    const doc = buildDocumentApprovalPrint(detail({ approvalLines: [
      line({ participantName: '김팀장', actionComment: '확인' }),
      line({ participantType: 'FINAL_CONFIRMATION', participantName: '최종', actionComment: '완료' }),
      line({ participantName: '무의견', actionComment: '  ' }),
    ] }), '');
    const [table] = doc.appendixTables;
    expect(table.title).toBe('결재 의견');
    expect(table.columns.map((column) => column.label)).toEqual(['구분', '이름', '처리', '일시', '의견']);
    // 의견이 길어도 짧은 칸이 한 글자씩 쪼개지지 않아야 한다(가운데 칸은 줄바꿈하지 않는다).
    expect(table.columns.map((column) => column.align)).toEqual(['center', 'center', 'center', 'center', undefined]);
    expect(table.rows.map((row) => Object.values(row))).toEqual([
      ['결재', '김팀장', '승인', '2026-12-28 11:00', '확인'],
      ['최종확인', '최종', '승인', '2026-12-28 11:00', '완료'],
    ]);
  });
});

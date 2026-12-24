import { describe, expect, it } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { formatDiffValue } from '../src/shared/components/change-history/changeDiff';

describe('describeChangePath', () => {
  it('수주 헤더 필드는 수주등록·수주현황 화면의 컬럼명으로 바꾼다', () => {
    expect(describeChangePath('SALES_ORDER', 'orderNo')).toEqual({ label: '수주번호', hidden: false });
    expect(describeChangePath('SALES_ORDER', 'remark').label).toBe('비고');
    expect(describeChangePath('SALES_ORDER', 'deliveryPlace').label).toBe('납품장소');
    expect(describeChangePath('SALES_ORDER', 'customerName').label).toBe('거래처명');
    expect(describeChangePath('SALES_ORDER', 'totalAmt').label).toBe('총 합계');
  });

  it('납품처 삭제 이력은 납품처 컬럼명으로 표시하고 식별자를 숨긴다', () => {
    expect(describeChangePath('SALES_DESTINATION', 'destinationCode').label).toBe('납품처코드');
    expect(describeChangePath('SALES_DESTINATION', 'destinationName').label).toBe('납품처명');
    expect(describeChangePath('SALES_DESTINATION', 'salesDestinationId').hidden).toBe(true);
    expect(describeChangePath('SALES_DESTINATION', 'customerId').hidden).toBe(true);
  });

  it('상세 행 필드는 "품목 n행 · 컬럼명"으로 바꾼다', () => {
    expect(describeChangePath('SALES_ORDER', 'details[2].orderQty')).toEqual({ label: '품목 2행 · 주문수량', hidden: false });
    expect(describeChangePath('SALES_ORDER', 'details[1].materialName').label).toBe('품목 1행 · 품목명');
    expect(describeChangePath('SALES_ORDER', 'details[#3].unitPrice').label).toBe('품목 3번째 · 단가');
  });

  it('작업표준서 이력 항목은 한글 컬럼명으로 표시하고 식별자는 숨긴다', () => {
    expect(describeChangePath('WORK_STANDARD', 'header.workStandardNo').label).toBe('작업표준서 번호');
    expect(describeChangePath('WORK_STANDARD', 'header.managementNo').label).toBe('관리번호');
    expect(describeChangePath('WORK_STANDARD', 'header.changeReason').label).toBe('변경사유');
    expect(describeChangePath('WORK_STANDARD', 'formulaRows[#1].inputOrder').label).toBe('배합비 1번째 · 투입순서');
    expect(describeChangePath('WORK_STANDARD', 'processRows[#2].description').label).toBe('공정절차 2번째 · 작업설명');
    expect(describeChangePath('WORK_STANDARD', 'formulaRows[#1].formulaDetailId').hidden).toBe(true);
  });

  it('작업표준서 공정절차의 제거된 항목은 이력 라벨에서 빠지고 투입 배합비 ID는 숨긴다', () => {
    for (const field of ['itemName', 'box', 'qty', 'area', 'workMinutes', 'method', 'place', 'equipment', 'container']) {
      expect(describeChangePath('WORK_STANDARD', `processRows[#1].${field}`), field).toEqual({
        label: `공정절차 1번째 · ${field}`,
        hidden: false,
      });
    }
    expect(describeChangePath('WORK_STANDARD', 'processRows[#1].inputFormulaDetailIds').hidden).toBe(true);
    expect(describeChangePath('WORK_STANDARD', 'processRows[#1].inputFormulaDetailIds[#1]').hidden).toBe(true);
    expect(describeChangePath('WORK_STANDARD', 'groupSource.processRows[#1].inputFormulaDetailIds[#2]').hidden).toBe(true);
    expect(describeChangePath('WORK_STANDARD', 'processRows[#1].inputMaterials').label).toBe('공정절차 1번째 · 투입원료');
  });

  it('출하(납품) 이력의 상세·LOT·재고 처리 키는 한글 라벨로 풀리고 시스템 키는 숨긴다', () => {
    const label = (path: string) => describeChangePath('SALES_DELIVERY', path);
    expect(label('details[1].materialSpec').label).toBe('출하 품목 1행 · 규격');
    expect(label('details[1].unit').label).toBe('출하 품목 1행 · 단위');
    expect(label('details[1].detailStatus').label).toBe('출하 품목 1행 · 상태');
    expect(label('details[1].warehouseName').label).toBe('출하 품목 1행 · 출고창고');
    expect(label('details[1].stockStatus').label).toBe('출하 품목 1행 · 재고 처리 상태');
    expect(label('details[1].stockProcessedAt').label).toBe('출하 품목 1행 · 재고 처리일시');
    expect(label('details[1].stockProcessedBy').label).toBe('출하 품목 1행 · 재고 처리자');
    expect(label('details[1].lots[#1].lotNo').label).toBe('출하 품목 1행 · LOT 배정 1번째 · LOT번호');
    expect(label('details[1].lots[#1].deliveryQty').label).toBe('출하 품목 1행 · LOT 배정 1번째 · 배정수량');
    expect(label('writer').hidden).toBe(true);
    expect(label('details[1].lots[#1].lotSeq').hidden).toBe(true);
    const unresolved = ['writer', 'details[1].materialSpec', 'details[1].unit', 'details[1].detailStatus',
      'details[1].warehouseName', 'details[1].stockStatus', 'details[1].lots[#1].lotNo',
      'details[1].lots[#1].locationCode', 'details[1].lots[#1].expireDt']
      .filter((path) => label(path).label.endsWith(path.split('.').pop() as string));
    expect(unresolved).toEqual([]);
  });

  it('출하 재고 처리 상태 값(NA/APPLIED/PENDING)은 항목별 값 문구로 한글화한다', () => {
    const desc = describeChangePath('SALES_DELIVERY', 'details[1].stockStatus');
    expect(desc.label).toBe('출하 품목 1행 · 재고 처리 상태');
    expect(formatDiffValue('NA', desc.valueLabels)).toBe('해당 없음');
    expect(formatDiffValue('APPLIED', desc.valueLabels)).toBe('반영 완료');
    expect(formatDiffValue('PENDING', desc.valueLabels)).toBe('재고 미처리');
    expect(formatDiffValue('OTHER', desc.valueLabels)).toBe('OTHER');
    expect(describeChangePath('SALES_DELIVERY', 'details[1].warehouseName').valueLabels).toBeUndefined();
  });

  it('빈 배열·빈 객체는 (없음)으로 표시한다', () => {
    expect(formatDiffValue([])).toBe('(없음)');
    expect(formatDiffValue({})).toBe('(없음)');
    expect(formatDiffValue([1])).toBe('[1]');
  });

  it('이력 비교의 ISO 날짜시간은 초 단위 한국식 표시로 정규화한다', () => {
    expect(formatDiffValue('2026-12-03T16:52:24.353107')).toBe('2026-12-03 16:52:24');
    expect(formatDiffValue('2026-12-03')).toBe('2026-12-03');
  });

  it('ID·시스템 키는 숨김 처리한다', () => {
    for (const path of ['salesOrderId', 'tenantId', 'customerId', 'salesDestinationId', 'billingCustomerId',
      'details[1].salesOrderDetailId', 'details[1].materialId', 'details[1].lineNo']) {
      expect(describeChangePath('SALES_ORDER', path).hidden, path).toBe(true);
    }
  });

  it('등록되지 않은 키는 원래 키를 그대로 쓰고 숨기지 않는다', () => {
    expect(describeChangePath('SALES_ORDER', 'newField')).toEqual({ label: 'newField', hidden: false });
    expect(describeChangePath('SALES_ORDER', 'details[1].newField').label).toBe('품목 1행 · newField');
  });

  it('라벨이 없는 문서 종류이거나 종류를 모르면 경로를 그대로 쓴다', () => {
    expect(describeChangePath('UNKNOWN_DOC', 'details[1].qty')).toEqual({ label: 'details[1].qty', hidden: false });
    expect(describeChangePath(undefined, 'remark')).toEqual({ label: 'remark', hidden: false });
  });
});

describe('그룹웨어 문서 이력 항목명', () => {
  it('전자결재·공지사항·자료실·협업공간 글은 영어 키 대신 한글 항목명을 쓰고 식별자는 숨긴다', () => {
    expect(describeChangePath('APPROVAL_DOCUMENT', 'documentNo').label).toBe('문서번호');
    expect(describeChangePath('APPROVAL_DOCUMENT', 'approvalLines[#1].participantName').label).toBe('결재선 1번째 · 결재자');
    expect(describeChangePath('APPROVAL_DOCUMENT', 'electronicApprovalId').hidden).toBe(true);
    expect(describeChangePath('NOTICE', 'title').label).toBe('제목');
    expect(describeChangePath('NOTICE', 'isPinned').label).toBe('상단고정');
    expect(describeChangePath('NOTICE', 'attachments[#1].fileName').label).toBe('첨부파일 1번째 · 파일명');
    expect(describeChangePath('NOTICE', 'contentsHtml').hidden).toBe(true);
    expect(describeChangePath('BOARD_ARCHIVE', 'categoryCode').label).toBe('분류');
    expect(describeChangePath('WORKSPACE_POST', 'body').label).toBe('내용');
    expect(describeChangePath('WORKSPACE_POST', 'roomId').hidden).toBe(true);
    expect(describeChangePath('WORKSPACE_POST', 'columnName').label).toBe('상태');
  });
});

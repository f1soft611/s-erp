import { describe, expect, it } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';

describe('STOCK_OPENING 변경 이력 항목명', () => {
  it('헤더·상세 필드는 기초재고등록·현황 화면의 컬럼명으로 바꾼다', () => {
    expect(describeChangePath('STOCK_OPENING', 'openingNo')).toEqual({ label: '문서번호', hidden: false });
    expect(describeChangePath('STOCK_OPENING', 'openingDt').label).toBe('기준일');
    expect(describeChangePath('STOCK_OPENING', 'remark').label).toBe('비고');
    expect(describeChangePath('STOCK_OPENING', 'details[2].openingQty')).toEqual({ label: '품목 2행 · 수량', hidden: false });
    expect(describeChangePath('STOCK_OPENING', 'details[1].warehouseName').label).toBe('품목 1행 · 창고');
    expect(describeChangePath('STOCK_OPENING', 'details[1].locationName').label).toBe('품목 1행 · Location');
    expect(describeChangePath('STOCK_OPENING', 'details[1].manufactureDt').label).toBe('품목 1행 · 제조일');
    expect(describeChangePath('STOCK_OPENING', 'details[1].expireDt').label).toBe('품목 1행 · 소비기한');
    expect(describeChangePath('STOCK_OPENING', 'details[1].lotNo').label).toBe('품목 1행 · LOT번호');
  });

  it('ID·시스템 키는 숨긴다', () => {
    for (const path of ['stockOpeningId', 'tenantId', 'createdBy', 'updatedBy', 'details[1].stockOpeningDetailId',
      'details[1].stockOpeningId', 'details[1].lineNo', 'details[1].materialId', 'details[1].warehouseId',
      'details[1].locationCode', 'details[1].lotId', 'details[1].lotManagementAt']) {
      expect(describeChangePath('STOCK_OPENING', path).hidden, path).toBe(true);
    }
  });
});

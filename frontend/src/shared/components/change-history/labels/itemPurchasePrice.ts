import { HIDDEN, type FieldEntry } from './fieldEntry';

/** 매입단가·매출단가가 함께 쓰는 단가 컬럼명(단가등록 화면의 컬럼 이름과 같다). */
export const ITEM_PRICE_LABELS: Record<string, FieldEntry> = {
  priceId: HIDDEN('단가 ID'),
  tenantId: HIDDEN('테넌트'),
  materialId: HIDDEN('품목 ID'),
  materialCode: '품목코드',
  materialName: '품목명',
  customerId: HIDDEN('거래처 ID'),
  customerCode: '거래처코드',
  customerName: '거래처명',
  tradeType: '거래구분',
  unitPrice: '원화단가',
  taxType: '부가세구분',
  vatIncludedAt: '부가세포함',
  foreignUnitPrice: '외화단가',
  currency: '통화',
  orderType: HIDDEN('발주구분 코드'),
  orderTypeName: '발주구분',
  startDt: '적용 시작일',
  endDt: '적용 종료일',
  moq: '최소주문수량',
  useAt: '사용여부',
  createdBy: '등록자',
  createdAt: '등록일시',
  updatedBy: '수정자',
  updatedAt: '수정일시',
};

/** ITEM_PURCHASE_PRICE 컬럼명 */
export const ITEM_PURCHASE_PRICE_LABELS: Record<string, FieldEntry> = ITEM_PRICE_LABELS;

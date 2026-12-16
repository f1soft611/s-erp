import { HIDDEN, type FieldEntry } from './fieldEntry';

/** PRODUCTION_BATCH 컬럼명(생산지시등록·현황 화면의 컬럼명과 같은 이름). 키는 JSON 경로. */
export const PRODUCTION_BATCH_LABELS: Record<string, FieldEntry> = {
  productionBatchId: HIDDEN('배치 ID'),
  tenantId: HIDDEN('테넌트'),
  batchNo: '배합번호',
  productionDt: '배합일자',
  weighingDt: '계량일자',
  groupMaterialId: HIDDEN('품군 ID'),
  groupMaterialCode: '품목코드',
  groupMaterialName: '품군',
  batchSeq: '배치순번',
  batchQty: '배치수량',
  qtyBasis: HIDDEN('배합기준'),
  qtyUnit: '배치단위',
  unit: '단위',
  packageCount: '연결포장계획수',
  stockQty: '재고수량',
  deliveryDt: '납기일',
  remark: '비고',
  useAt: '사용여부(Y 정상, N 취소)',
  cancelAt: '취소',
  createdBy: HIDDEN('등록자 ID'),
  createdAt: '등록일시',
  updatedBy: HIDDEN('수정자 ID'),
  updatedAt: '수정일시',
};

import type { ChangeActionCd } from '../../../../../shared/types/changeHistory';

export {
  CHANGE_ACTION_LABELS,
  CHANGE_HISTORY_PAGE_SIZE,
  type ChangeActionCd,
  type ChangeHistoryResult,
  type ChangeHistoryRow,
} from '../../../../../shared/types/changeHistory';

export type ChangeHistoryQuery = {
  from: string;
  to: string;
  moduleCd?: string;
  docType?: string;
  actionCd?: ChangeActionCd;
  keyword?: string;
  page: number;
  size: number;
};

/** 서버 `ChangeDoc`에 등록된 문서 종류(검색 조건 선택지). 새 업무를 등록하면 여기에도 추가한다. */
export const CHANGE_DOC_OPTIONS: { value: string; moduleCd: string; label: string }[] = [
  { value: 'SALES_ORDER', moduleCd: 'SALES', label: '수주' },
  { value: 'PURCHASE_REQUEST', moduleCd: 'MATERIALS', label: '구매요청' },
  { value: 'PURCHASE_CONFIRM', moduleCd: 'MATERIALS', label: '구매요청확정' },
  { value: 'PURCHASE_ORDER', moduleCd: 'MATERIALS', label: '발주' },
  { value: 'PURCHASE_ARRIVAL', moduleCd: 'MATERIALS', label: '가입고' },
  { value: 'PURCHASE_RECEIPT', moduleCd: 'MATERIALS', label: '입고' },
  { value: 'PURCHASE_OUTBOUND_REQUEST', moduleCd: 'MATERIALS', label: '출고의뢰' },
  { value: 'PURCHASE_OUTBOUND', moduleCd: 'MATERIALS', label: '출고' },
  { value: 'QUALITY_INSPECTION', moduleCd: 'QUALITY', label: '수입검사' },
  { value: 'MATERIAL', moduleCd: 'COMMON', label: '품목' },
  { value: 'ITEM_PURCHASE_PRICE', moduleCd: 'COMMON', label: '매입단가' },
  { value: 'ITEM_SALES_PRICE', moduleCd: 'COMMON', label: '매출단가' },
  { value: 'EMPLOYEE', moduleCd: 'HR', label: '사원' },
  { value: 'CUSTOMER', moduleCd: 'COMMON', label: '거래처' },
  { value: 'WAREHOUSE', moduleCd: 'COMMON', label: '창고' },
  { value: 'DEPARTMENT', moduleCd: 'HR', label: '부서' },
];

export const CHANGE_MODULE_OPTIONS: { value: string; label: string }[] = [
  { value: 'SALES', label: '영업관리' },
  { value: 'MATERIALS', label: '구매자재' },
  { value: 'QUALITY', label: '품질관리' },
  { value: 'COMMON', label: '기준정보' },
  { value: 'HR', label: '인사관리' },
];

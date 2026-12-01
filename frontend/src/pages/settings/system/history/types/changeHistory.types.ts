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
];

export const CHANGE_MODULE_OPTIONS: { value: string; label: string }[] = [
  { value: 'SALES', label: '영업관리' },
];

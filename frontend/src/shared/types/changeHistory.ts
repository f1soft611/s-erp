export type ChangeActionCd = 'CREATE' | 'UPDATE' | 'DELETE';

/** 업무 변경 이력 한 건. 스냅샷은 서버가 JSON 객체로 내려준다(등록은 before, 삭제는 after가 null). */
export type ChangeHistoryRow = {
  changeHistoryId: number;
  moduleCd: string;
  docType: string;
  docTypeNm: string | null;
  docId: number;
  docNo: string | null;
  actionCd: ChangeActionCd | string;
  changedBy: string | null;
  changedByNm: string | null;
  changedByLoginId?: string | null;
  changedAt: string | number | null;
  beforeSnapshot: unknown;
  afterSnapshot: unknown;
};

export type ChangeHistoryResult = { items: ChangeHistoryRow[]; total: number };

export const CHANGE_ACTION_LABELS: Record<ChangeActionCd, string> = {
  CREATE: '등록',
  UPDATE: '변경',
  DELETE: '삭제',
};

/** 변경 이력 패널과 시스템 댓글 뱃지가 공유하는 동작별 색상. */
export const CHANGE_ACTION_COLORS: Record<ChangeActionCd, 'success' | 'warning' | 'error'> = {
  CREATE: 'success',
  UPDATE: 'warning',
  DELETE: 'error',
};

export const CHANGE_HISTORY_PAGE_SIZE = 20;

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

export const CHANGE_HISTORY_PAGE_SIZE = 20;

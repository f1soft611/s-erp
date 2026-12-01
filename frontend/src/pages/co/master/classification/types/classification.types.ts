export type ClassificationKind = 'item' | 'partner';

export interface Classification {
  id: number;
  name: string;
  level: number;
  parentId: number | null;
  sortSeq: number;
  useAt: 'Y' | 'N';
  /** 거래처 분류1의 시스템 코드(HQ·BRANCH·PURCHASE·SALES·BOTH). 시스템 분류는 이름 변경·미사용 전환이 막힌다. */
  systemCode?: string;
}

export interface ClassificationSavePayload {
  name: string;
  parentId?: number | null;
  sortSeq?: number;
  useAt?: 'Y' | 'N';
}

/** 좌측 공정 목록 행(조회 전용, 공정관리에서 등록·수정). */
export type DefectProcessRow = {
  processId: number;
  name: string;
  inactive: boolean;
  /** 이 공정에 연결된 불량항목 수. */
  linkedDefectItemCount: number;
};

/**
 * 우측 연결 그리드 행(공정에 연결된 불량항목).
 * `mapId`는 저장된 행은 숫자, 신규 추가(저장 전) 행은 `new-<uuid>` 문자열이다.
 */
export type ProcessDefectLinkRow = {
  mapId: number | string;
  defectItemId: number;
  name: string;
  unitCode: string;
  sortSeq: number;
};

/**
 * 불량항목 마스터 행(불량항목 관리 다이얼로그).
 * `id`는 저장된 행이면 `d:<defectItemId>`, 신규 행(저장 전)이면 `d:new-<uuid>`다.
 */
export type DefectItemRow = {
  id: string;
  defectItemId: number | null;
  name: string;
  unitCode: string;
  useAt: 'Y' | 'N';
  sortOrder: number;
  /** 연결된 공정 수. 1건 이상이면 삭제할 수 없다. */
  linkedProcessCount: number;
};

export type DefectItemChanges = {
  insertedRows: DefectItemRow[];
  updatedRows: DefectItemRow[];
  deletedRows: DefectItemRow[];
};

/** 공통코드 ITEM_UNIT 선택지(불량항목 단위 콤보). */
export type UnitOption = {
  itemCode: string;
  itemNm: string;
};

export type ProcessDefectLinkSavePayload = {
  addedDefectItemIds: number[];
  deletedMapIds: number[];
};

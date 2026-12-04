/** 좌측 작업장 목록 행(조회 전용, 공정관리에서 등록·수정). */
export type WorkplaceRow = {
  groupId: number;
  name: string;
  inactive: boolean;
  /** 이 작업장에 등록된 작업자 수. */
  workerCount: number;
};

/**
 * 우측 작업자 그리드 행.
 * `mapId`는 저장된 행은 숫자, 신규 추가(저장 전) 행은 `new-<uuid>` 문자열이다.
 */
export type WorkplaceWorkerRow = {
  mapId: number | string;
  userId: number;
  userNm: string;
  departmentNm: string;
  teamLeader: boolean;
  sortSeq: number;
};

export type WorkplaceWorkerAddPayload = { userId: number; teamLeader: boolean };
export type WorkplaceWorkerUpdatePayload = { mapId: number; teamLeader: boolean };

export type WorkplaceWorkerSavePayload = {
  added: WorkplaceWorkerAddPayload[];
  updated: WorkplaceWorkerUpdatePayload[];
  deletedMapIds: number[];
};

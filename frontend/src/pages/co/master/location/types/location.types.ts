export type LocationYn = 'Y' | 'N';

/**
 * Location 그리드 행(`GET /api/v1/co/master/locations`). 미지정 시스템 행은 `locationCode=''`, `systemAt='Y'`이며 목록 맨 위에 온다.
 * 저장하지 않은 신규 행은 `locationId`가 `new-location-…` 문자열이다.
 */
export type LocationRow = {
  locationId: number | string;
  warehouseId: number;
  locationCode: string;
  locationName: string;
  systemAt: LocationYn;
  useAt: LocationYn;
  sortOrder: number;
  remark: string;
  /** 지정 품목 수 */
  materialCount: number;
  /** 현재고 합계 */
  stockQty: number;
  updatedAt: string;
};

export type LocationFilters = {
  warehouseId: number;
  keyword?: string;
  useAt?: LocationYn;
};

/** 검색 영역의 창고 선택 항목(사용 중 창고). */
export type LocationWarehouseOption = {
  warehouseId: number;
  warehouseCode: string;
  warehouseName: string;
};

export type LocationCreateItem = {
  locationCode: string;
  locationName: string;
  useAt: LocationYn;
  sortOrder: number;
  remark: string;
};

export type LocationUpdateItem = LocationCreateItem & { locationId: number };

export type LocationSavePayload = {
  warehouseId: number;
  created: LocationCreateItem[];
  updated: LocationUpdateItem[];
  deleted: number[];
};

/** 일괄 저장 결과. `disabledCount`는 삭제 요청 중 사용 이력이 있어 미사용으로 바뀐 건수다. */
export type LocationSaveResult = {
  createdCount: number;
  updatedCount: number;
  deletedCount: number;
  disabledCount: number;
  items: LocationRow[];
};

/**
 * 품목 지정 그리드 행(`GET /api/v1/co/master/locations/{locationId}/materials`).
 * 저장하지 않은 신규 행은 `locationMaterialId`가 `new-location-material-…` 문자열이다.
 */
export type LocationMaterialRow = {
  locationMaterialId: number | string;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  defaultAt: LocationYn;
  /** 같은 창고의 다른 지정 위치 코드(쉼표 구분, 표시용) */
  otherLocations: string;
};

export type LocationMaterialSavePayload = {
  created: { materialId: number; defaultAt: LocationYn }[];
  updated: { locationMaterialId: number; defaultAt: LocationYn }[];
  deleted: number[];
};

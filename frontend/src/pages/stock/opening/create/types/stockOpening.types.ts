/** 기초재고 상세(응답). 발급된 LOT는 저장 후에만 있다. */
export type StockOpeningDetailItem = {
  stockOpeningDetailId: number;
  stockOpeningId?: number;
  lineNo: number;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  lotManagementAt?: string | null;
  warehouseId: number;
  warehouseName: string | null;
  locationCode: string | null;
  locationName: string | null;
  openingQty: number | string;
  manufactureDt: string | null;
  expireDt: string | null;
  lotId?: number | null;
  lotNo: string | null;
  remark: string | null;
};

/** 기초재고 문서(헤더+상세). useAt=N이면 취소된 문서다. */
export type StockOpeningItem = {
  stockOpeningId: number;
  openingNo: string;
  openingDt: string;
  useAt: 'Y' | 'N';
  remark: string | null;
  createdByName?: string | null;
  createdByProfileImage?: string | null;
  createdAt?: string | null;
  updatedByName?: string | null;
  updatedAt?: string | null;
  details?: StockOpeningDetailItem[];
};

export type StockOpeningDetailPayload = {
  stockOpeningDetailId: number | null;
  materialId: number;
  warehouseId: number;
  locationCode: string;
  openingQty: number;
  manufactureDt: string | null;
  remark: string | null;
};

export type StockOpeningPayload = {
  openingDt: string;
  remark: string | null;
  details: StockOpeningDetailPayload[];
};

/** 엑셀 업로드 서버 검증 요청 행(사양서 8.2). 수량·제조일은 문자열 그대로 보낸다. */
export type StockOpeningImportRequestRow = {
  sourceRowNumber: number;
  warehouseCode: string;
  locationCode: string;
  materialCode: string;
  openingQty: string;
  manufactureDt: string;
  remark: string;
};

/** 엑셀에서 읽은 행. errors는 로컬 검증 오류다. */
export type StockOpeningImportRow = StockOpeningImportRequestRow & { errors: string[] };

/** 서버 검증 응답 행. errors가 비어 있어야 그리드에 추가할 수 있다. */
export type StockOpeningImportValidationRow = {
  sourceRowNumber: number;
  materialId: number | null;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  unit: string;
  lotManagementAt: string;
  warehouseId: number | null;
  warehouseCode: string;
  warehouseName: string;
  locationCode: string;
  errors: string[];
};

export const stockOpeningImportHeaders = [
  '창고코드', 'Location코드', '품목코드', '수량', '제조일', '비고',
] as const;

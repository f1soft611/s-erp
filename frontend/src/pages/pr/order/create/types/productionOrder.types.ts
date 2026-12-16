export type ProductionSourceType = 'SALES_ORDER' | 'DIRECT';

/** 포장계획 조회 결과(완제품, EA 단위) */
export type ProductionPackageItem = {
  productionPackageId: number;
  packageNo: string;
  productionDt: string;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  plateQty: number | null;
  groupMaterialId: number | null;
  groupMaterialCode: string | null;
  groupMaterialName: string | null;
  sourceType: ProductionSourceType;
  salesOrderId: number | null;
  orderNo: string | null;
  salesOrderDetailId: number | null;
  customerId: number | null;
  customerName: string | null;
  qtyEa: number;
  deliveryDt: string | null;
  remark: string;
  useAt: 'Y' | 'N';
  /** Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개의 가벼운 취소 플래그) */
  cancelAt: 'Y' | 'N';
  /** Y면 외주발주(외주 위탁생산) 대상. 체크만 가능, 구매 발주 연동은 추후 기능 */
  outsourcedAt: 'Y' | 'N';
  equipmentId: number | null;
  equipmentCode: string | null;
  equipmentName: string | null;
  /** 수주구분(공통코드 SALES_ORDER_TYPE), 수주참조일 때만 값이 있음 */
  orderType: string | null;
  orderTypeName: string | null;
  workStandardId: number | null;
  workStandardNo: string | null;
  batchCount: number;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

/** 포장계획 신규 행 저장 요청(수주 참조/직접 선택 공통) */
export type ProductionPackageSaveRow = {
  sourceType: ProductionSourceType;
  materialId: number;
  salesOrderId: number | null;
  salesOrderDetailId: number | null;
  productionDt: string;
  qtyEa: number;
  deliveryDt: string | null;
  remark: string;
};

export type ProductionPackageApplyScope = 'PACKAGE_ONLY' | 'CASCADE';

export type ProductionPackageUpdatePayload = {
  qtyEa: number;
  deliveryDt: string | null;
  remark: string;
  cancelAt: 'Y' | 'N';
  outsourcedAt: 'Y' | 'N';
  /** 생산일자(포장일자)를 바꿀 때만 채운다. 바꾸지 않으면 생략. */
  productionDt?: string;
  /** 배치가 연결된 포장계획의 생산일자를 바꿀 때만 필요. */
  applyScope?: ProductionPackageApplyScope;
};

export type ProductionPackageCreateResult = {
  items: ProductionPackageItem[];
  overProducedLineNos: number[];
};

/** 수주 참조 후보(수주 상세 라인 단위) */
export type ProductionSalesOrderCandidate = {
  salesOrderId: number;
  orderNo: string;
  orderDt: string;
  salesOrderDetailId: number;
  customerId: number | null;
  customerName: string | null;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  groupMaterialId: number | null;
  groupMaterialName: string | null;
  orderQty: number;
  producedQty: number;
  remainQty: number;
  deliveryDt: string | null;
  orderType: string | null;
  orderTypeName: string | null;
};

/** 직접 선택(작업표준서 기준) 후보. 작업표준서 현황의 헤더 레코드를 그대로 쓴다. */
export type ProductionWorkStandardCandidate = {
  workStandardId: number;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  groupMaterialId: number | null;
  groupMaterialCode: string | null;
  groupMaterialName: string | null;
  itemKind: string;
};

/** 포장재 소요량(포장계획 기준) */
export type ProductionPackageMaterial = {
  productionPackageMaterialId: number;
  productionPackageId: number;
  packageNo: string;
  packageMaterialName: string;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  bomType: string;
  requiredQty: number;
  plannedQty: number;
  unit: string;
  remark: string;
};

/** 배합계획(배치) 조회 결과 */
export type ProductionBatchItem = {
  productionBatchId: number;
  batchNo: string;
  /** 배합일자 */
  productionDt: string;
  /** 계량일자. 배합일자보다 이전이거나 같다. */
  weighingDt: string;
  groupMaterialId: number;
  groupMaterialCode: string | null;
  groupMaterialName: string | null;
  batchSeq: number;
  /** 이 배치의 수량(기준에 따라 판수·개수·중량 중 하나) */
  batchQty: number;
  /** 배합기준: PLATE(판)·COUNT(개수)·WEIGHT(중량) */
  qtyBasis: 'PLATE' | 'COUNT' | 'WEIGHT';
  /** 표시용 단위 라벨(판 기준은 "판" 고정, 그 외는 품군의 unit) */
  qtyUnit: string | null;
  packageCount: number;
  unit: string | null;
  /** 재고수량. 아직 재고 모듈과 연결되지 않아 항상 비어 있음(후속 연동 예정) */
  stockQty: number | null;
  /** 연결된 포장계획 중 가장 이른 납기일 */
  deliveryDt: string | null;
  remark: string;
  useAt: 'Y' | 'N';
  /** Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개의 가벼운 취소 플래그) */
  cancelAt: 'Y' | 'N';
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export type ProductionBatchGenerateGroup = {
  groupMaterialId: number;
  packageIds: number[];
  batchCount: number;
};

export type ProductionBatchGeneratePayload = {
  groups: ProductionBatchGenerateGroup[];
};

export type ProductionBatchUpdatePayload = {
  batchQty: number;
  cancelAt: 'Y' | 'N';
  /** 배합일자를 바꿀 때만 채운다. 연결된 포장계획의 생산일자보다 늦게는 바꿀 수 없다. */
  productionDt?: string;
  /** 계량일자를 바꿀 때만 채운다. 배합일자보다 늦게는 바꿀 수 없다. */
  weighingDt?: string;
};

/** 소요량(BOM) 탭 병합 조회 결과(원자재+포장재). rowId는 서버 응답에 없어 화면에서 조합해 채운다. */
export type ProductionMaterialSummary = {
  rowId: string;
  category: string;
  sourceNo: string;
  sourceName: string;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  plannedQty: number;
  remark: string;
};

/** 체크된 포장계획만으로 배합계획·계량계획을 미리 계산하는 요청(저장 없음). */
export type ProductionBatchPreviewRequest = {
  rows: { materialId: number; qtyEa: number }[];
};

/** 품군별 예상 배합계획 묶음(미리보기, 저장 전). */
export type ProductionBatchPreviewGroup = {
  groupMaterialId: number;
  groupMaterialName: string | null;
  packageCount: number;
  totalQty: number | null;
  qtyBasis: 'PLATE' | 'COUNT' | 'WEIGHT' | null;
  qtyUnit: string | null;
  blocked: boolean;
  blockedReason: string | null;
};

export type ProductionBatchPreviewResult = {
  groups: ProductionBatchPreviewGroup[];
  materialSummary: Omit<ProductionMaterialSummary, 'rowId'>[];
};

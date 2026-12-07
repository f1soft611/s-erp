/** 출고 대상(잔량이 남은) 의뢰 품목 */
export type PurchaseOutboundCandidate = {
  purchaseOutboundRequestDetailId: number;
  requestNo: string;
  requestDt: string;
  requesterName: string | null;
  requestDeptName: string | null;
  lineNo: number;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  requestQty: number;
  outboundQty: number;
  remainQty: number;
  outRequestDt: string;
  warehouseId: number | null;
  warehouseName: string | null;
  useTypeName: string | null;
  requestRemark: string | null;
};

export type PurchaseOutboundDetailItem = {
  purchaseOutboundDetailId: number;
  lineNo: number;
  purchaseOutboundRequestDetailId: number;
  requestNo: string;
  requestLineNo: number;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  requestQty: number;
  otherOutboundQty: number;
  /** 이 행이 출고할 수 있는 최대 수량(의뢰수량 - 다른 출고 합계) */
  remainQty: number;
  outboundQty: number;
  outRequestDt: string;
  warehouseId: number | null;
  warehouseName: string | null;
  useTypeName: string | null;
  closeAt: string | null;
  remark: string | null;
  /** 재고 연결 이전 행은 null(미지정 Location은 빈 문자열) */
  locationCode?: string | null;
  lotId?: number | null;
  lotNo?: string | null;
};

export type PurchaseOutboundItem = {
  purchaseOutboundId: number;
  outboundNo: string;
  outboundDt: string;
  outbounderName: string | null;
  /** 'N'이면 취소된 출고 */
  useAt: string;
  remark: string | null;
  createdByName: string | null;
  createdAt: string | null;
  updatedByName: string | null;
  updatedAt: string | null;
  details: PurchaseOutboundDetailItem[];
};

export type PurchaseOutboundDetailPayload = {
  purchaseOutboundDetailId: number | null;
  purchaseOutboundRequestDetailId: number;
  outboundQty: number;
  warehouseId: number;
  /** WMS 꺼짐이면 서버가 무시하고, 재고 연결 이전 행을 그대로 둘 때는 null */
  locationCode: string | null;
  lotId: number | null;
  remark: string | null;
};

export type PurchaseOutboundPayload = {
  outboundDt: string;
  remark: string | null;
  details: PurchaseOutboundDetailPayload[];
};

export type PurchaseOutboundResponse = {
  item?: PurchaseOutboundItem | null;
};

/** 출고 LOT 선택 도움창 행(`GET /api/v1/materials/outbound-stock-lots`, FEFO 순) */
export type PurchaseOutboundStockLot = {
  lotId: number;
  lotNo: string;
  materialId: number;
  warehouseId: number;
  locationCode: string;
  stockQty: number;
  manufactureDt: string | null;
  expireDt: string | null;
  receiptDt: string | null;
};

export type PurchaseOutboundLotSuggestionRow = {
  lotId: number;
  lotNo: string;
  locationCode: string;
  outboundQty: number;
  stockQty: number;
  manufactureDt: string | null;
  expireDt: string | null;
};

/** FEFO 제안(`GET /api/v1/materials/outbound-lot-suggestions`). 재고가 모자라면 shortageQty가 0보다 크다. */
export type PurchaseOutboundLotSuggestion = {
  purchaseOutboundRequestDetailId: number;
  materialId: number;
  warehouseId: number;
  requestedQty: number;
  suggestedQty: number;
  shortageQty: number;
  rows: PurchaseOutboundLotSuggestionRow[];
};

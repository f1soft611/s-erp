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

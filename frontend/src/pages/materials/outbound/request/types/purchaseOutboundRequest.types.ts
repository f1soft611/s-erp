export type PurchaseOutboundRequestDetailItem = {
  purchaseOutboundRequestDetailId: number;
  lineNo: number;
  materialId: number;
  materialCode: string | null;
  materialName: string | null;
  materialSpec: string | null;
  unit: string | null;
  requestQty: number;
  outRequestDt: string;
  warehouseId: number | null;
  warehouseName: string | null;
  useType: string;
  useTypeName: string | null;
  requestRemark: string | null;
  closeAt: string | null;
  /** 정상 출고 합계. 0보다 크면 행을 수정·삭제할 수 없다. */
  outboundQty: number | null;
};

export type PurchaseOutboundRequestItem = {
  purchaseOutboundRequestId: number;
  requestNo: string;
  requestDt: string;
  requesterName: string | null;
  requestDeptName: string | null;
  remark: string | null;
  createdByName: string | null;
  createdByProfileImage?: string | null;
  createdAt: string | null;
  updatedByName: string | null;
  updatedAt: string | null;
  details: PurchaseOutboundRequestDetailItem[];
};

export type PurchaseOutboundRequestDetailPayload = {
  purchaseOutboundRequestDetailId: number | null;
  materialId: number;
  requestQty: number;
  outRequestDt: string;
  warehouseId: number | null;
  useType: string;
  requestRemark: string | null;
};

export type PurchaseOutboundRequestPayload = {
  requestDt: string;
  remark: string | null;
  details: PurchaseOutboundRequestDetailPayload[];
};

export type PurchaseOutboundRequestResponse = {
  item?: PurchaseOutboundRequestItem | null;
};

export type PurchaseOutboundSelectOption = {
  value: string;
  label: string;
};

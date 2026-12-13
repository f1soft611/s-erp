export type PackagingRow = {
  rowId: string;
  productCode: string;
  productName: string;
  spec: string;
  unit: string;
  customerName: string;
  groupCode: string;
  groupName: string;
  qty: number;
  plateQty: number;
  deliveryDt: string;
  remark: string;
};

export type ProcessPlanRow = {
  rowId: string;
  groupCode: string;
  groupName: string;
  productCount: number;
  totalQty: number;
  plateCount: number;
  remark: string;
};

export type BomCategory = '원자재' | '부자재' | '소모품';

export type BomRow = {
  rowId: string;
  category: BomCategory;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  requiredQty: number;
  remark: string;
};

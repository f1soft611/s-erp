import type { PurchaseOrderPrintData, PurchaseOrderPrintDetail } from '../types/purchaseOrderPrint.types';

export const PURCHASE_ORDER_SHARE_DOC_TYPE = 'PURCHASE_ORDER';

type Exact = string | number | null | undefined;

/** 서버가 만든 공유 스냅샷의 품목. 숫자는 정밀도를 잃지 않도록 문자열로 온다. */
export type PurchaseOrderShareDetail = {
  lineNo: number;
  materialCode?: string | null;
  materialName?: string | null;
  materialSpec?: string | null;
  unit?: string | null;
  orderQty: Exact;
  unitPrice?: Exact;
  deliveryDt?: string | null;
  supplyAmt: Exact;
  vatAmt: Exact;
};

/** 공개 화면이 받는 발주서 스냅샷. 받는 사람에게 필요한 출력 필드만 담긴다(구매처 이메일 등은 없음). */
export type PurchaseOrderShareItem = Pick<PurchaseOrderPrintData,
  'purchaseOrderId' | 'orderNo' | 'orderDt' | 'taxType' | 'vatIncludedAt' | 'remark'
  | 'companyName' | 'companyBusinessNo' | 'companyPresidentName' | 'companyPostCode' | 'companyAddress'
  | 'companyStampImage' | 'companyLogoImage' | 'vendorName' | 'vendorTelephoneNo' | 'vendorFacsimileNo'
  | 'vendorCharge' | 'ordererName' | 'ordererMobileNo'> & {
  supplyAmt: Exact;
  vatAmt: Exact;
  totalAmt: Exact;
  details: PurchaseOrderShareDetail[];
};

export type PurchaseOrderSharePayload = { item: PurchaseOrderShareItem };

const num = (value: Exact): number => (value === null || value === undefined || value === '' ? 0 : Number(value));
const nullableNum = (value: Exact): number | null => (value === null || value === undefined || value === '' ? null : Number(value));

/**
 * 공유 스냅샷을 발주서 출력 컴포넌트가 받는 형태로 바꾼다. 문자열 숫자를 숫자로 되돌리고,
 * 스냅샷에 담지 않은 필드(구매처 이메일·출력 여부 등)는 비워 둔다.
 */
export function toPurchaseOrderPrintData(payload: PurchaseOrderSharePayload): PurchaseOrderPrintData {
  const { item } = payload;
  return {
    purchaseOrderId: item.purchaseOrderId,
    orderNo: item.orderNo,
    orderDt: item.orderDt,
    currencyCode: '',
    taxType: item.taxType,
    vatIncludedAt: item.vatIncludedAt,
    supplyAmt: num(item.supplyAmt),
    vatAmt: num(item.vatAmt),
    totalAmt: num(item.totalAmt),
    remark: item.remark ?? null,
    printAt: 'N',
    companyName: item.companyName ?? null,
    companyBusinessNo: item.companyBusinessNo ?? null,
    companyPresidentName: item.companyPresidentName ?? null,
    companyPostCode: item.companyPostCode ?? null,
    companyAddress: item.companyAddress ?? null,
    companyTelephoneNo: null,
    companyFacsimileNo: null,
    companyStampImage: item.companyStampImage ?? null,
    companyLogoImage: item.companyLogoImage ?? null,
    vendorName: item.vendorName ?? null,
    vendorBusinessNo: null,
    vendorPresidentName: null,
    vendorPostCode: null,
    vendorAddress: null,
    vendorTelephoneNo: item.vendorTelephoneNo ?? null,
    vendorFacsimileNo: item.vendorFacsimileNo ?? null,
    vendorCharge: item.vendorCharge ?? null,
    vendorEmailAddress: null,
    ordererName: item.ordererName ?? null,
    ordererMobileNo: item.ordererMobileNo ?? null,
    details: (item.details ?? []).map((row): PurchaseOrderPrintDetail => ({
      lineNo: row.lineNo,
      materialCode: row.materialCode ?? null,
      materialName: row.materialName ?? null,
      materialSpec: row.materialSpec ?? null,
      unit: row.unit ?? null,
      orderQty: num(row.orderQty),
      unitPrice: nullableNum(row.unitPrice),
      deliveryDt: row.deliveryDt ?? null,
      supplyAmt: num(row.supplyAmt),
      vatAmt: num(row.vatAmt),
      totalAmt: num(row.supplyAmt) + num(row.vatAmt),
      remark: null,
    })),
  };
}

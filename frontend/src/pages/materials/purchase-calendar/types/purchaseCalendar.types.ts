import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';

export type ProgressStep = 'NONE' | 'PARTIAL' | 'DONE';
export type PurchaseCalendarView = 'calendar' | 'supplier-timeline' | 'item-timeline';

/** 서버가 판정한 일정 1건(발주상세). 프론트는 판정하지 않고 표시만 한다. */
export interface PurchaseCalendarEvent {
  purchaseOrderId: number;
  purchaseOrderDetailId: number;
  orderNo: string;
  orderDt: string;
  /** yyyy-MM-dd(납기일). Date로 변환하지 않고 문자열 그대로 쓴다. */
  eventDate: string;
  supplierId: number;
  supplierName: string;
  ordererName: string | null;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  orderQty: string | number;
  onhandQty: string | number;
  inspectAt: 'Y' | 'N';
  arrivedQty: string | number;
  inspectPassQty: string | number;
  inspectFailQty: string | number;
  receivedQty: string | number;
  receiptCount: number;
  closedCount: number;
  remainQty: string | number;
  arrivalStatus: ProgressStep;
  inspectionStatus: ProgressStep;
  receiptStatus: ProgressStep;
  closingStatus: ProgressStep;
  late: boolean;
  remark: string | null;
}

export interface PurchaseCalendarSummary {
  totalOrders: number;
  receivedCount: number;
  inspectWaitingCount: number;
  lateCount: number;
  closingWaitingCount: number;
}

export interface PurchaseCalendarFilters {
  startDate: string;
  endDate: string;
  keyword: string;
  supplierKeyword: string;
  itemKeyword: string;
  orderNo: string;
  progressFilter: '' | 'RECEIVED' | 'INSPECT_WAITING' | 'LATE' | 'CLOSING_PENDING';
}

export interface PurchaseCalendarResult {
  events: PurchaseCalendarEvent[];
  summary: PurchaseCalendarSummary;
}

/** 상세 패널 머리글에 표시하는 발주 헤더 작성자. */
export interface PurchaseCalendarAuthor {
  createdBy?: string | null;
  createdByName?: string | null;
  createdByProfileImage?: string | null;
  /** yyyy-MM-dd HH:mm */
  createdAt?: string | null;
}

export interface PurchaseCalendarLinkedArrival {
  purchaseArrivalId: number;
  purchaseArrivalDetailId: number;
  arrivalNo: string;
  arrivalDt: string;
  arrivalQty: string | number;
  inspectAt: 'Y' | 'N';
}

export interface PurchaseCalendarLinkedInspection {
  qualityInspectionId: number;
  qualityInspectionDetailId: number;
  inspectionNo: string;
  inspectionDt: string;
  passQty: string | number;
  failQty: string | number;
}

export interface PurchaseCalendarLinkedReceipt {
  purchaseReceiptId: number;
  purchaseReceiptDetailId: number;
  receiptNo: string;
  receiptDt: string;
  receiptQty: string | number;
  /** YYYY-MM, 미마감이면 null */
  closingMonth: string | null;
}

export interface PurchaseCalendarOrderLineDetail {
  event: PurchaseCalendarEvent;
  author?: PurchaseCalendarAuthor | null;
  linkedArrivals: PurchaseCalendarLinkedArrival[];
  linkedInspections: PurchaseCalendarLinkedInspection[];
  linkedReceipts: PurchaseCalendarLinkedReceipt[];
}

export interface PurchaseCalendarStockWarehouse { warehouseName: string; stockQty: string | number }
export interface PurchaseCalendarStockMovement { postingDt: string; qty: string | number; sourceNo: string | null }
export interface PurchaseCalendarIncomingOrder {
  orderNo: string;
  deliveryDt: string;
  orderQty: string | number;
  receivedQty: string | number;
  remainingQty: string | number;
}
export interface PurchaseCalendarItemStock {
  materialId: number;
  onhandQty: string | number;
  warehouses: PurchaseCalendarStockWarehouse[];
  recentReceipts: PurchaseCalendarStockMovement[];
  recentOutbound: PurchaseCalendarStockMovement[];
  incoming: PurchaseCalendarIncomingOrder[];
}

export type PurchaseCalendarPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

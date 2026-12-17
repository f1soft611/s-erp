import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';

export type SalesCalendarKind = 'PLAN' | 'ORDER_DUE';
export type ShipmentStatus = 'PLANNED' | 'PARTIAL' | 'DONE';
export type TriState = 'NONE' | 'PARTIAL' | 'ALL';
export type SalesCalendarView = 'calendar' | 'timeline' | 'items';

/** 서버가 판정한 일정 1건(출하계획 상세 또는 수주 품목 라인). 프론트는 판정하지 않고 표시만 한다. */
export interface SalesCalendarEvent {
  kind: SalesCalendarKind;
  eventId: number;
  /** yyyy-MM-dd. Date로 변환하지 않고 문자열 그대로 쓴다. */
  eventDate: string;
  planNo: string | null;
  orderNo: string;
  salesOrderId: number;
  salesOrderDetailId: number;
  customerId: number;
  customerName: string;
  /** 품목 ID와 현재고 합계(재고 없으면 0). 품목별 타임라인·상세 재고 조회에 쓴다. */
  materialId: number | null;
  onhandQty: string | number;
  materialCode: string;
  materialName: string;
  unit: string | null;
  qty: string | number;
  shippedQty: string | number;
  remainingQty: string | number;
  shipmentStatus: ShipmentStatus;
  late: boolean;
  /** 이 일정이 속한 수주 라인의 납기가 지났는데 출하가 덜 끝났는지(계획 칩에도 실어 보낸다). */
  orderLate: boolean;
  statementStatus: TriState | null;
  closingStatus: TriState | null;
  hasPlan: boolean;
  deliveryCount: number;
  statementedCount: number;
  closedCount: number;
  remark: string | null;
}

export interface SalesCalendarSummary {
  totalPlans: number;
  scheduledPlans: number;
  completedPlans: number;
  latePlans: number;
  lateOrderLines: number;
}

export interface SalesCalendarFilters {
  startDate: string;
  endDate: string;
  includePlan: boolean;
  includeOrderDue: boolean;
  keyword: string;
  customerKeyword: string;
  itemKeyword: string;
  orderNo: string;
  shipmentStatus: '' | ShipmentStatus | 'LATE';
  statementStatus: '' | TriState;
  closingStatus: '' | TriState;
}

export interface SalesCalendarLinkedDelivery {
  salesDeliveryDetailId: number;
  deliveryNo: string;
  deliveryDt: string;
  deliveryQty: string | number;
  statementNo: string | null;
  closed: boolean;
}

export interface SalesCalendarPlanDetail {
  event: SalesCalendarEvent;
  deliveries: SalesCalendarLinkedDelivery[];
}

export interface SalesCalendarOrderLineDetail {
  event: SalesCalendarEvent;
  plans: SalesCalendarEvent[];
}

export interface SalesCalendarStockWarehouse { warehouseName: string; stockQty: string | number }
export interface SalesCalendarStockMovement { postingDt: string; qty: string | number; sourceNo: string | null }
export interface SalesCalendarIncomingOrder {
  orderNo: string;
  deliveryDt: string;
  orderQty: string | number;
  receivedQty: string | number;
  remainingQty: string | number;
}
export interface SalesCalendarItemStock {
  materialId: number;
  onhandQty: string | number;
  warehouses: SalesCalendarStockWarehouse[];
  recentReceipts: SalesCalendarStockMovement[];
  recentDeliveries: SalesCalendarStockMovement[];
  incoming: SalesCalendarIncomingOrder[];
}

export interface SalesCalendarResult {
  events: SalesCalendarEvent[];
  summary: SalesCalendarSummary;
}

export type SalesCalendarPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

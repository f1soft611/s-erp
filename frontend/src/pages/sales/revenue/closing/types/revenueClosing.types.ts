export type RevenueClosingStatus = 'CLOSED' | 'OPEN';

export type RevenueClosingDetailRow = {
  rowId: number;
  salesDeliveryId: number;
  deliveryNo: string;
  deliveryDt: string;
  salesOrderId?: number | null;
  orderNo: string;
  customerId: number;
  customerCode: string;
  customerName: string;
  materialCode: string;
  materialName: string;
  closingStatus: RevenueClosingStatus;
  /** 출하완료 / 명세서발행 / 매출마감 (공통코드 SALES_LINE_STATUS 값) */
  detailStatus: string;
  quantity: number | string;
  salesAmount: number | string;
  vatAmount: number | string;
  totalAmount: number | string;
  /** 출하 품목이 재고 미처리(PENDING)인지. 구버전 응답은 없다. */
  stockPending?: boolean;
};

export type RevenueClosingCustomerSummaryRow = {
  customerId: number;
  customerCode: string;
  customerName: string;
  totalCount: number;
  closedCount: number;
  openCount: number;
};

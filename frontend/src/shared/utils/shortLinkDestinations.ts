import type { ShortLinkContentType } from '../services/shortLink.service';

/** 공유 링크 종류별 이동 경로와 대상 ID 파라미터. 서버 `CommonShortLinkServiceImpl`의 destination 규칙과 같다. */
export const SHORT_LINK_DESTINATIONS: Record<ShortLinkContentType, { path: string; param: string }> = {
  DOCUMENT: { path: '/groupware/doc/write', param: 'documentId' },
  NOTICE: { path: '/groupware/community/notice', param: 'dashboardPostId' },
  SALES_QUOTATION: { path: '/sales/quotation/quotation-status', param: 'quotationId' },
  SALES_ORDER: { path: '/sales/order/status', param: 'salesOrderId' },
  SALES_DELIVERY_PLAN: { path: '/sales/delivery-plan/delivery-plan-status', param: 'deliveryPlanId' },
  SALES_DELIVERY: { path: '/sales/delivery/delivery-status', param: 'deliveryId' },
  SALES_STATEMENT: { path: '/sales/delivery/statement-status', param: 'statementId' },
  PURCHASE_REQUEST: { path: '/materials/request/request-status', param: 'purchaseRequestId' },
  PURCHASE_ORDER: { path: '/materials/order/order-status', param: 'purchaseOrderId' },
  PURCHASE_ARRIVAL: { path: '/materials/arrival/arrival-status', param: 'purchaseArrivalId' },
  PURCHASE_RECEIPT: { path: '/materials/receipt/receipt-status', param: 'purchaseReceiptId' },
  PURCHASE_OUTBOUND_REQUEST: { path: '/materials/outbound/outbound-request-status', param: 'purchaseOutboundRequestId' },
  QUALITY_INSPECTION: { path: '/quality/inspect/inspect-status', param: 'qualityInspectionId' },
  WORK_STANDARD: { path: '/co/work-standard/work-standard-status', param: 'workStandardId' },
  STOCK_OPENING: { path: '/stock/opening-status', param: 'openingId' },
  PRODUCTION_PACKAGE: { path: '/pr/order/status', param: 'productionPackageId' },
  PRODUCTION_BATCH: { path: '/pr/order/status', param: 'productionBatchId' },
  WORKSPACE_POST: { path: '/groupware/community/workspace', param: 'workspacePostId' },
};

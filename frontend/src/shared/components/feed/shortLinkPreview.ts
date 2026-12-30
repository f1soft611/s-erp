import { getShortLinkScope } from '../../services/documentShareApi';
import { ApiResponseError } from '../../services/apiClient';
import { resolveShortLink, type ShortLinkContentType } from '../../services/shortLink.service';

export type ShortLinkPreview = {
  label: string;
  title: string;
  subtitle: string;
  description: string;
};

const LABELS: Record<ShortLinkContentType, string> = {
  DOCUMENT: '결재 문서',
  NOTICE: '공지사항',
  SALES_QUOTATION: '견적 문서',
  SALES_ORDER: '수주 문서',
  SALES_DELIVERY_PLAN: '출하계획 문서',
  SALES_DELIVERY: '출하 문서',
  SALES_STATEMENT: '거래명세서 문서',
  PURCHASE_REQUEST: '구매요청 문서',
  PURCHASE_ORDER: '발주 문서',
  PURCHASE_ARRIVAL: '가입고 문서',
  PURCHASE_RECEIPT: '입고 문서',
  PURCHASE_OUTBOUND_REQUEST: '출고의뢰 문서',
  QUALITY_INSPECTION: '수입검사 문서',
  WORK_STANDARD: '작업표준서 문서',
  STOCK_OPENING: '기초재고 문서',
  PRODUCTION_PACKAGE: '포장계획 문서',
  PRODUCTION_BATCH: '배합계획 문서',
  WORKSPACE_POST: 'Works 글',
};

export async function loadShortLinkPreview(code: string): Promise<ShortLinkPreview> {
  let details: Awaited<ReturnType<typeof resolveShortLink>>;
  try {
    details = await resolveShortLink(code);
  } catch (error) {
    if (!(error instanceof ApiResponseError) || ![401, 404].includes(error.status)) throw error;
    const { scope } = await getShortLinkScope(code);
    if (scope === 'EXTERNAL') {
      return { label: '외부 공유 문서', title: '공유 문서 열기', subtitle: '', description: '' };
    }
    throw error;
  }
  const { contentType, contentId, preview } = details;
  const label = LABELS[contentType];
  if (!label || !Number.isSafeInteger(contentId) || contentId <= 0) throw new Error('공유 링크가 올바르지 않습니다.');

  if (contentType === 'DOCUMENT') {
    const { listDocumentApprovals } = await import('../../../pages/groupware/documents/write/services/documentApproval.service');
    const record = (await listDocumentApprovals('ALL', undefined, contentId))
      .find((item) => item.electronicApprovalId === contentId);
    if (!record) throw new Error('문서를 찾을 수 없습니다.');
    return { label, title: record.title, subtitle: record.drafterName ?? '', description: record.summary ?? '' };
  }
  if (contentType === 'NOTICE') {
    if (!preview || preview.postId !== contentId) throw new Error('공지를 찾을 수 없습니다.');
    const { resolveNoticeLinkPreview } = await import('../../../pages/groupware/community/notice/services/noticeLinkPreview.service');
    const notice = await resolveNoticeLinkPreview(preview);
    return { label, title: notice.title, subtitle: notice.subtitle, description: notice.description };
  }
  if (contentType === 'WORKSPACE_POST') {
    if (!preview || preview.postId !== contentId) throw new Error('글을 찾을 수 없습니다.');
    const writer = preview.writerName ?? '';
    const subtitle = preview.docNo ? `문서번호: ${preview.docNo}${writer ? ` · ${writer}` : ''}` : writer;
    return { label, title: preview.title ?? '', subtitle, description: preview.bodyText ?? '' };
  }
  if (contentType === 'SALES_QUOTATION') {
    const { getQuotation } = await import('../../../pages/sales/quotation/create/services/quotation.service');
    const item = await getQuotation(contentId);
    return { label, title: item.quotationNo, subtitle: item.customerName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'SALES_ORDER') {
    const { getSalesOrder } = await import('../../../pages/sales/order/create/services/salesOrder.service');
    const item = await getSalesOrder(contentId);
    return { label, title: item.orderNo, subtitle: item.customerName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'SALES_DELIVERY_PLAN') {
    const { getDeliveryPlan } = await import('../../../pages/sales/shipment/deliveryplan/services/salesDeliveryPlan.service');
    const item = await getDeliveryPlan(contentId);
    return { label, title: item.planNo, subtitle: item.createdByName ?? '', description: '' };
  }
  if (contentType === 'SALES_DELIVERY') {
    const { getDelivery } = await import('../../../pages/sales/shipment/delivery/create/services/salesDelivery.service');
    const item = await getDelivery(contentId);
    return { label, title: item.deliveryNo, subtitle: item.customerName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'SALES_STATEMENT') {
    const { getStatement } = await import('../../../pages/sales/shipment/statement/services/salesStatement.service');
    const item = await getStatement(contentId);
    return { label, title: item.statementNo, subtitle: item.customerName ?? '', description: '' };
  }
  if (contentType === 'PURCHASE_REQUEST') {
    const { getPurchaseRequest } = await import('../../../pages/materials/request/create/services/purchaseRequest.service');
    const item = await getPurchaseRequest(contentId);
    return { label, title: item.requestNo, subtitle: item.requesterName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'PURCHASE_ORDER') {
    const { getPurchaseOrder } = await import('../../../pages/materials/order/create/services/purchaseOrder.service');
    const item = await getPurchaseOrder(contentId);
    return { label, title: item.orderNo, subtitle: item.supplierName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'PURCHASE_ARRIVAL') {
    const { getPurchaseArrival } = await import('../../../pages/materials/arrival/create/services/purchaseArrival.service');
    const item = await getPurchaseArrival(contentId);
    return { label, title: item.arrivalNo, subtitle: item.supplierName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'PURCHASE_RECEIPT') {
    const { getPurchaseReceipt } = await import('../../../pages/materials/receipt/create/services/purchaseReceipt.service');
    const item = await getPurchaseReceipt(contentId);
    return { label, title: item.receiptNo, subtitle: item.supplierName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'PURCHASE_OUTBOUND_REQUEST') {
    const { getPurchaseOutboundRequest } = await import('../../../pages/materials/outbound/request/services/purchaseOutboundRequest.service');
    const item = await getPurchaseOutboundRequest(contentId);
    return { label, title: item.requestNo, subtitle: item.requesterName ?? '', description: item.remark ?? '' };
  }
  if (contentType === 'STOCK_OPENING') {
    const { getStockOpening } = await import('../../../pages/stock/opening/create/services/stockOpening.service');
    const item = await getStockOpening(contentId);
    return { label, title: item.openingNo, subtitle: item.createdByName ?? '', description: item.remark ?? '' };
  }
  const { getQualityInspection } = await import('../../../pages/quality/inspect/create/services/qualityInspection.service');
  const item = await getQualityInspection(contentId);
  return { label, title: item.inspectionNo, subtitle: item.inspectorName ?? '', description: item.remark ?? '' };
}

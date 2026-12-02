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
  const { getStatement } = await import('../../../pages/sales/shipment/statement/services/salesStatement.service');
  const item = await getStatement(contentId);
  return { label, title: item.statementNo, subtitle: item.customerName ?? '', description: '' };
}

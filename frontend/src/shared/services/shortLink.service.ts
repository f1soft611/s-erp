import { apiGet, apiPost } from './apiClient';

export type ShortLinkContentType =
  | 'DOCUMENT' | 'NOTICE' | 'SALES_QUOTATION' | 'SALES_ORDER'
  | 'SALES_DELIVERY_PLAN' | 'SALES_DELIVERY' | 'SALES_STATEMENT'
  | 'PURCHASE_REQUEST' | 'PURCHASE_ORDER' | 'PURCHASE_ARRIVAL'
  | 'PURCHASE_RECEIPT' | 'PURCHASE_OUTBOUND_REQUEST' | 'QUALITY_INSPECTION' | 'WORK_STANDARD'
  | 'STOCK_OPENING' | 'PRODUCTION_PACKAGE' | 'PRODUCTION_BATCH' | 'WORKSPACE_POST';

export type ShortLinkDetails = {
  contentType: ShortLinkContentType;
  contentId: number;
  destination: string;
  preview?: {
    postId: number;
    title?: string | null;
    writerName?: string | null;
    noticeGubunCode?: string | null;
    contentsText?: string | null;
    contentsHtml?: string | null;
    contents?: string | null;
    /** 협업공간 글 미리보기 */
    roomId?: number;
    docNo?: string | null;
    bodyText?: string | null;
  };
};

export async function createShortLink(contentType: ShortLinkContentType, contentId: number): Promise<string> {
  if (!Number.isSafeInteger(contentId) || contentId <= 0) throw new Error('문서 번호가 올바르지 않습니다.');
  const response = await apiPost<{ item: { code: string } }>('/api/v1/common/short-links', { contentType, contentId });
  if (!/^(?:[1-9]\d{0,9}~)?[A-Za-z0-9_-]{21}[AQgw]$/.test(response.item?.code ?? '')) {
    throw new Error('공유 링크를 확인할 수 없습니다.');
  }
  return `${window.location.origin}/s/${response.item.code}`;
}

export async function resolveShortLink(code: string): Promise<ShortLinkDetails> {
  const response = await apiGet<{ item: ShortLinkDetails }>(`/api/v1/common/short-links/${encodeURIComponent(code)}`);
  return response.item;
}

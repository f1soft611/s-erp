import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadShortLinkPreview } from '../src/shared/components/feed/shortLinkPreview';
import { getShortLinkScope } from '../src/shared/services/documentShareApi';
import { resolveShortLink } from '../src/shared/services/shortLink.service';
import { ApiResponseError } from '../src/shared/services/apiErrors';
import { fetchNoticePostDetail } from '../src/pages/groupware/community/notice/services/noticeBoardService';

vi.mock('../src/shared/services/documentShareApi', () => ({ getShortLinkScope: vi.fn() }));
vi.mock('../src/shared/services/shortLink.service', () => ({ resolveShortLink: vi.fn() }));
vi.mock('../src/pages/groupware/community/notice/services/noticeBoardService', () => ({
  fetchNoticePostDetail: vi.fn(),
  getSharedNoticePreview: vi.fn(),
}));
vi.mock('../src/pages/co/master/common-code/services/commonCodeManagement.service', () => ({
  fetchCommonCodeGroups: vi.fn().mockResolvedValue([]),
  fetchCommonCodeItems: vi.fn().mockResolvedValue([]),
}));
vi.mock('../src/pages/groupware/documents/write/services/documentApproval.service', () => ({
  listDocumentApprovals: vi.fn().mockResolvedValue([{ electronicApprovalId: 42, title: '결재 제목', drafterName: '작성자', summary: '요약' }]),
}));
vi.mock('../src/pages/sales/quotation/create/services/quotation.service', () => ({
  getQuotation: vi.fn().mockResolvedValue({ quotationNo: 'QT-42', customerName: '거래처', remark: '' }),
}));
vi.mock('../src/pages/sales/order/create/services/salesOrder.service', () => ({
  getSalesOrder: vi.fn().mockResolvedValue({ orderNo: 'SO-42', customerName: '거래처', remark: '' }),
}));
vi.mock('../src/pages/sales/shipment/deliveryplan/services/salesDeliveryPlan.service', () => ({
  getDeliveryPlan: vi.fn().mockResolvedValue({ planNo: 'DP-42', createdByName: '작성자' }),
}));
vi.mock('../src/pages/sales/shipment/delivery/create/services/salesDelivery.service', () => ({
  getDelivery: vi.fn().mockResolvedValue({ deliveryNo: 'DL-42', customerName: '거래처', remark: '' }),
}));
vi.mock('../src/pages/sales/shipment/statement/services/salesStatement.service', () => ({
  getStatement: vi.fn().mockResolvedValue({ statementNo: 'ST-42', customerName: '거래처' }),
}));
vi.mock('../src/pages/materials/request/create/services/purchaseRequest.service', () => ({
  getPurchaseRequest: vi.fn().mockResolvedValue({ requestNo: 'PR-42', requesterName: '요청자', remark: '' }),
}));
vi.mock('../src/pages/materials/order/create/services/purchaseOrder.service', () => ({
  getPurchaseOrder: vi.fn().mockResolvedValue({ orderNo: 'PO-42', supplierName: '구매처', remark: '' }),
}));
vi.mock('../src/pages/materials/arrival/create/services/purchaseArrival.service', () => ({
  getPurchaseArrival: vi.fn().mockResolvedValue({ arrivalNo: 'MP-42', supplierName: '구매처', remark: '' }),
}));
vi.mock('../src/pages/materials/receipt/create/services/purchaseReceipt.service', () => ({
  getPurchaseReceipt: vi.fn().mockResolvedValue({ receiptNo: 'MI-42', supplierName: '구매처', remark: '' }),
}));
vi.mock('../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service', () => ({
  getPurchaseOutboundRequest: vi.fn().mockResolvedValue({ requestNo: 'MR-42', requesterName: '요청자', remark: '' }),
}));
vi.mock('../src/pages/quality/inspect/create/services/qualityInspection.service', () => ({
  getQualityInspection: vi.fn().mockResolvedValue({ inspectionNo: 'QI-42', inspectorName: '검사자', remark: '' }),
}));

describe('short-link preview data', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getShortLinkScope).mockReset();
    vi.mocked(resolveShortLink).mockReset();
  });

  it.each([401, 404])('does not request document data for an external link after %s', async (status) => {
    vi.mocked(resolveShortLink).mockRejectedValue(new ApiResponseError('unavailable', status));
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: 'EXTERNAL' });
    expect(await loadShortLinkPreview('code')).toMatchObject({ label: '외부 공유 문서', title: '공유 문서 열기' });
    expect(resolveShortLink).toHaveBeenCalledTimes(1);
  });

  it('uses the authorized notice preview without recording a notice view', async () => {
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: 'INTERNAL' });
    vi.mocked(resolveShortLink).mockResolvedValue({
      contentType: 'NOTICE', contentId: 42, destination: '/groupware/community/notice?dashboardPostId=42',
      preview: { postId: 42, title: '공지 제목', writerName: '작성자', contentsText: '공지 내용' },
    });
    expect(await loadShortLinkPreview('code')).toMatchObject({ title: '공지 제목', description: '공지 내용' });
    expect(fetchNoticePostDetail).not.toHaveBeenCalled();
  });

  it.each([
    ['WS-20261214-0001', '문서번호: WS-20261214-0001 · 박지훈'],
    [null, '박지훈'],
  ])('uses the authorized workspace post preview with document number %s', async (docNo, subtitle) => {
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: 'INTERNAL' });
    vi.mocked(resolveShortLink).mockResolvedValue({
      contentType: 'WORKSPACE_POST', contentId: 9, destination: '/groupware/community/workspace?workspacePostId=9',
      preview: { postId: 9, roomId: 3, title: '계약서 검토', docNo, writerName: '박지훈', bodyText: '2차 초안입니다.' },
    });
    expect(await loadShortLinkPreview('code')).toEqual({
      label: 'Works 글', title: '계약서 검토', subtitle, description: '2차 초안입니다.',
    });
  });

  it.each([
    ['DOCUMENT', '결재 제목', '결재 문서'],
    ['SALES_QUOTATION', 'QT-42', '견적 문서'],
    ['SALES_ORDER', 'SO-42', '수주 문서'],
    ['SALES_DELIVERY_PLAN', 'DP-42', '출하계획 문서'],
    ['SALES_DELIVERY', 'DL-42', '출하 문서'],
    ['SALES_STATEMENT', 'ST-42', '거래명세서 문서'],
    ['PURCHASE_REQUEST', 'PR-42', '구매요청 문서'],
    ['PURCHASE_ORDER', 'PO-42', '발주 문서'],
    ['PURCHASE_ARRIVAL', 'MP-42', '가입고 문서'],
    ['PURCHASE_RECEIPT', 'MI-42', '입고 문서'],
    ['PURCHASE_OUTBOUND_REQUEST', 'MR-42', '출고의뢰 문서'],
    ['QUALITY_INSPECTION', 'QI-42', '수입검사 문서'],
  ] as const)('loads actual %s metadata after authorized resolution', async (contentType, title, label) => {
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: 'INTERNAL' });
    vi.mocked(resolveShortLink).mockResolvedValue({ contentType, contentId: 42, destination: '/test' });
    expect(await loadShortLinkPreview('code')).toMatchObject({ title, label });
  });

  it('loads repeated internal previews even when the public classifier is rate-limited', async () => {
    vi.mocked(getShortLinkScope).mockRejectedValue(new ApiResponseError('rate limited', 429));
    vi.mocked(resolveShortLink).mockResolvedValue({ contentType: 'SALES_ORDER', contentId: 42, destination: '/test' });
    for (let index = 0; index < 40; index++) {
      expect((await loadShortLinkPreview('code')).title).toBe('SO-42');
    }
    expect(getShortLinkScope).not.toHaveBeenCalled();
    expect(resolveShortLink).toHaveBeenCalledTimes(40);
  });

  it.each([401, 404])('preserves a %s internal error unless classification finds an external link', async (status) => {
    const error = new ApiResponseError('unavailable', status);
    vi.mocked(resolveShortLink).mockRejectedValue(error);
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: 'INTERNAL' });
    await expect(loadShortLinkPreview('code')).rejects.toBe(error);
  });

  it('keeps missing links unavailable after classification', async () => {
    const error = new ApiResponseError('unavailable', 404);
    vi.mocked(resolveShortLink).mockRejectedValue(error);
    vi.mocked(getShortLinkScope).mockResolvedValue({ scope: null });
    await expect(loadShortLinkPreview('code')).rejects.toBe(error);
  });

  it('does not mask an internal server failure by classifying it as external', async () => {
    const error = new ApiResponseError('server', 500);
    vi.mocked(resolveShortLink).mockRejectedValue(error);
    await expect(loadShortLinkPreview('code')).rejects.toBe(error);
    expect(getShortLinkScope).not.toHaveBeenCalled();
  });

  it('propagates temporary public classifier failures for external fallback', async () => {
    vi.mocked(resolveShortLink).mockRejectedValue(new ApiResponseError('unavailable', 404));
    const error = new ApiResponseError('rate limited', 429);
    vi.mocked(getShortLinkScope).mockRejectedValue(error);
    await expect(loadShortLinkPreview('code')).rejects.toBe(error);
  });
});

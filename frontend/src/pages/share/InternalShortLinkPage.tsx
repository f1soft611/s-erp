import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShareLinkLoading } from '../../shared/components/ShareLinkLoading';
import { CenteredErrorState } from '../../shared/components/CenteredErrorState';
import { apiGet } from '../../shared/services/apiClient';
import type { ShortLinkDetails, ShortLinkContentType } from '../../shared/services/shortLink.service';
import { clearShortLinkReturnAfterPasswordChange } from '../../shared/utils/shortLinkPath';

const DESTINATIONS: Record<ShortLinkContentType, string> = {
  DOCUMENT: '/groupware/doc/write?documentId=',
  NOTICE: '/groupware/community/notice?dashboardPostId=',
  SALES_QUOTATION: '/sales/quotation/quotation-status?quotationId=',
  SALES_ORDER: '/sales/order/status?salesOrderId=',
  SALES_DELIVERY_PLAN: '/sales/delivery-plan/delivery-plan-status?deliveryPlanId=',
  SALES_DELIVERY: '/sales/delivery/delivery-status?deliveryId=',
  SALES_STATEMENT: '/sales/delivery/statement-status?statementId=',
  PURCHASE_REQUEST: '/materials/request/request-status?purchaseRequestId=',
  PURCHASE_ORDER: '/materials/order/order-status?purchaseOrderId=',
  PURCHASE_ARRIVAL: '/materials/arrival/arrival-status?purchaseArrivalId=',
  PURCHASE_RECEIPT: '/materials/receipt/receipt-status?purchaseReceiptId=',
  PURCHASE_OUTBOUND_REQUEST: '/materials/outbound/outbound-request-status?purchaseOutboundRequestId=',
  QUALITY_INSPECTION: '/quality/inspect/inspect-status?qualityInspectionId=',
  WORK_STANDARD: '/co/work-standard/work-standard-status?workStandardId=',
  STOCK_OPENING: '/stock/opening-status?openingId=',
  PRODUCTION_PACKAGE: '/pr/order/status?productionPackageId=',
  PRODUCTION_BATCH: '/pr/order/status?productionBatchId=',
};

export default function InternalShortLinkPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    clearShortLinkReturnAfterPasswordChange();
    setError(false);
    apiGet<{ item: ShortLinkDetails }>(`/api/v1/common/short-links/${encodeURIComponent(token)}`)
      .then(({ item }) => {
        const prefix = item && DESTINATIONS[item.contentType];
        if (active && prefix && Number.isSafeInteger(item.contentId) && item.contentId > 0
          && item.destination === `${prefix}${item.contentId}`) {
          const [pathname, query] = item.destination.split('?');
          const paramName = new URLSearchParams(query).keys().next().value;
          navigate(pathname, { replace: true, state: {
            shortLinkDetail: { contentType: item.contentType, contentId: item.contentId, paramName },
            ...(item.contentType === 'STOCK_OPENING' ? { openingId: item.contentId } : {}),
          } });
        } else if (active) {
          setError(true);
        }
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [navigate, token]);

  return error ? <CenteredErrorState message="접근할 수 없거나 삭제된 문서입니다." /> : <ShareLinkLoading />;
}

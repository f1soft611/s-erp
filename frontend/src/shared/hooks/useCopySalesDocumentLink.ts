import { useCallback } from 'react';
import type { SalesLinkKind } from '../components/feed/contentShareLinks';
import { useNotification } from '../context/notification';
import { createShortLink, type ShortLinkContentType } from '../services/shortLink.service';

const SALES_CONTENT_TYPES: Record<SalesLinkKind, ShortLinkContentType> = {
  'sales-quotation': 'SALES_QUOTATION',
  'sales-order': 'SALES_ORDER',
  'sales-delivery-plan': 'SALES_DELIVERY_PLAN',
  'sales-delivery': 'SALES_DELIVERY',
  'sales-statement': 'SALES_STATEMENT',
};

/** 영업 문서 링크를 클립보드에 복사하고 결과를 공통 토스트로 알린다. */
export function useCopySalesDocumentLink() {
  const { showSuccess, showError } = useNotification();
  return useCallback(async (kind: SalesLinkKind, id: number) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('클립보드를 사용할 수 없습니다.');
      const link = await createShortLink(SALES_CONTENT_TYPES[kind], id);
      await navigator.clipboard.writeText(link);
      showSuccess('문서 링크가 복사되었습니다.');
    } catch {
      showError('문서 링크를 복사하지 못했습니다. 공유 설정 또는 클립보드 권한을 확인해 주세요.');
    }
  }, [showSuccess, showError]);
}

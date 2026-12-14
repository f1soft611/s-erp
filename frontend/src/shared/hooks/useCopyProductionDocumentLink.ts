import { useCallback } from 'react';
import { useNotification } from '../context/notification';
import { createShortLink, type ShortLinkContentType } from '../services/shortLink.service';

export type ProductionLinkKind = 'production-package' | 'production-batch';

const PRODUCTION_CONTENT_TYPES: Record<ProductionLinkKind, ShortLinkContentType> = {
  'production-package': 'PRODUCTION_PACKAGE',
  'production-batch': 'PRODUCTION_BATCH',
};

/** 생산지시 문서 링크를 클립보드에 복사하고 결과를 공통 토스트로 알린다. */
export function useCopyProductionDocumentLink() {
  const { showSuccess, showError } = useNotification();
  return useCallback(async (kind: ProductionLinkKind, id: number) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('클립보드를 사용할 수 없습니다.');
      const link = await createShortLink(PRODUCTION_CONTENT_TYPES[kind], id);
      await navigator.clipboard.writeText(link);
      showSuccess('문서 링크가 복사되었습니다.');
    } catch {
      showError('문서 링크를 복사하지 못했습니다. 공유 설정 또는 클립보드 권한을 확인해 주세요.');
    }
  }, [showSuccess, showError]);
}

import { useCallback } from 'react';
import { useNotification } from '../context/notification';
import { createShortLink } from '../services/shortLink.service';

/** 기초재고 문서 링크를 클립보드에 복사하고 공통 알림으로 결과를 표시한다. */
export function useCopyStockOpeningDocumentLink() {
  const { showSuccess, showError } = useNotification();
  return useCallback(async (id: number) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('클립보드를 사용할 수 없습니다.');
      const link = await createShortLink('STOCK_OPENING', id);
      await navigator.clipboard.writeText(link);
      showSuccess('문서 링크가 복사되었습니다.');
    } catch {
      showError('문서 링크를 복사하지 못했습니다. 공유 설정 또는 클립보드 권한을 확인해 주세요.');
    }
  }, [showError, showSuccess]);
}

import type { SearchItem } from '../types/unifiedSearch.types';
import { SHORT_LINK_DESTINATIONS } from './shortLinkDestinations';

export type SearchDestination = { path: string; state?: unknown };

/** 공유 링크 종류가 아닌 문서. 상세를 여는 방식은 공유 링크와 같다. */
const SEARCH_ONLY_DESTINATIONS: Record<string, { path: string; param: string }> = {
  PURCHASE_CONFIRM: { path: '/materials/request/request-confirm', param: 'purchaseConfirmId' },
  BOARD_ARCHIVE: { path: '/groupware/community/archive', param: 'archivePostId' },
};

/** 검색 항목을 눌렀을 때 상세까지 열리는 이동 경로와 라우터 state. */
export function searchDestination({ path, target }: Pick<SearchItem, 'path' | 'target'>): SearchDestination {
  if (!target) return { path };
  const { docType, id, parentId, openDate } = target;
  if (docType === 'WORKSPACE_ROOM') {
    return { path: '/groupware/community/workspace', state: { workspaceTarget: { roomId: String(id) } } };
  }
  if (docType === 'PURCHASE_OUTBOUND') {
    // 출고 상세는 출고의뢰현황에서 의뢰를 연 뒤 연다.
    const outbound = '/materials/outbound/outbound-request-status';
    return parentId ? { path: outbound, state: { requestId: parentId, outboundId: id } } : { path: outbound };
  }
  if (docType === 'PRODUCTION_PACKAGE' || docType === 'PRODUCTION_BATCH') {
    const kind = docType === 'PRODUCTION_PACKAGE' ? 'package' : 'batch';
    return openDate
      ? { path: '/pr/order/status', state: { productionTarget: { kind, id, productionDt: openDate } } }
      : { path: '/pr/order/status' };
  }
  const destination = SEARCH_ONLY_DESTINATIONS[docType]
    ?? SHORT_LINK_DESTINATIONS[docType as keyof typeof SHORT_LINK_DESTINATIONS];
  if (!destination) return { path };
  return {
    path: destination.path,
    state: { shortLinkDetail: { contentType: docType, paramName: destination.param, contentId: id } },
  };
}

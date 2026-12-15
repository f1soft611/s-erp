import { apiGet } from './apiClient';
import type { ShortLinkContentType } from './shortLink.service';
import { SHORT_LINK_DESTINATIONS } from '../utils/shortLinkDestinations';

export type MyActivityKind = 'CHANGE' | 'COMMENT' | 'APPROVAL' | 'REACTION';

export type MyActivityItem = {
  kind: MyActivityKind;
  sourceId: number;
  actionCd: string;
  moduleCd: string;
  docType: string;
  docTypeLabel: string;
  docId: number | null;
  docNo: string | null;
  excerpt: string | null;
  occurredAt: string;
  canOpen: boolean;
};

export type MyActivityFilters = {
  kind?: MyActivityKind;
  moduleCd?: string;
  from?: string;
  to?: string;
};

export type MyActivityPage = {
  items: MyActivityItem[];
  hasNext: boolean;
  nextBefore: string | null;
};

const KINDS: MyActivityKind[] = ['CHANGE', 'COMMENT', 'APPROVAL', 'REACTION'];

function isItem(value: unknown): value is MyActivityItem {
  const item = value as Partial<MyActivityItem> | null;
  return !!item && typeof item === 'object'
    && KINDS.includes(item.kind as MyActivityKind)
    && Number.isSafeInteger(item.sourceId)
    && typeof item.actionCd === 'string' && typeof item.docType === 'string'
    && typeof item.occurredAt === 'string' && typeof item.canOpen === 'boolean';
}

/** 내 활동을 최신순으로 한 쪽 조회한다. `before`는 이전 응답의 `nextBefore`. */
export async function listMyActivities(filters: MyActivityFilters, before?: string | null): Promise<MyActivityPage> {
  const query = new URLSearchParams({ limit: '20' });
  (['kind', 'moduleCd', 'from', 'to'] as const).forEach((key) => {
    if (filters[key]) query.set(key, filters[key] as string);
  });
  if (before) query.set('before', before);
  const response = await apiGet<{ resultList?: unknown[]; hasNext?: boolean; nextBefore?: string | null }>(
    `/api/v1/groupware/my-activities?${query.toString()}`,
  );
  if (!Array.isArray(response.resultList) || !response.resultList.every(isItem)
    || typeof response.hasNext !== 'boolean' || (response.hasNext && !response.nextBefore)) {
    throw new Error('내 활동 응답을 확인할 수 없습니다.');
  }
  return {
    items: response.resultList,
    hasNext: response.hasNext,
    nextBefore: response.hasNext ? (response.nextBefore as string) : null,
  };
}

/** ChangeDoc 이름 → 공유 링크 종류. 이동 경로가 없는 종류(마스터 등)는 없다. */
const OPENABLE_TYPES: Record<string, ShortLinkContentType> = {
  APPROVAL_DOCUMENT: 'DOCUMENT',
  NOTICE: 'NOTICE',
  WORKSPACE_POST: 'WORKSPACE_POST',
  SALES_QUOTATION: 'SALES_QUOTATION',
  SALES_ORDER: 'SALES_ORDER',
  SALES_DELIVERY_PLAN: 'SALES_DELIVERY_PLAN',
  SALES_DELIVERY: 'SALES_DELIVERY',
  SALES_STATEMENT: 'SALES_STATEMENT',
  PURCHASE_REQUEST: 'PURCHASE_REQUEST',
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  PURCHASE_ARRIVAL: 'PURCHASE_ARRIVAL',
  PURCHASE_RECEIPT: 'PURCHASE_RECEIPT',
  PURCHASE_OUTBOUND_REQUEST: 'PURCHASE_OUTBOUND_REQUEST',
  QUALITY_INSPECTION: 'QUALITY_INSPECTION',
  WORK_STANDARD: 'WORK_STANDARD',
  STOCK_OPENING: 'STOCK_OPENING',
};

/** 공유 링크가 문서를 열 때와 같은 목적지. 서버가 허용하지 않았거나 경로가 없으면 null. */
export function resolveActivityTarget(item: MyActivityItem) {
  const contentType = OPENABLE_TYPES[item.docType];
  if (!item.canOpen || !contentType || !item.docId) return null;
  const { path: pathname, param: paramName } = SHORT_LINK_DESTINATIONS[contentType];
  return { pathname, state: { shortLinkDetail: { contentType, contentId: item.docId, paramName } } };
}

const APPROVAL_VERBS: Record<string, string> = {
  APPROVED: '승인', REJECTED: '반려', RETURNED: '회수', CONFIRMED: '확인',
};
const CHANGE_VERBS: Record<string, string> = { CREATE: '등록', UPDATE: '수정', DELETE: '삭제' };

/** 활동 한 줄 설명. */
export function describeActivity(item: MyActivityItem): string {
  const label = item.docTypeLabel || item.docType;
  if (item.kind === 'COMMENT') return `${label}에 댓글을 작성했습니다.`;
  if (item.kind === 'REACTION') {
    return item.actionCd === 'LIKE' ? `${label}에 좋아요를 눌렀습니다.` : `${label}을(를) 북마크했습니다.`;
  }
  const verb = (item.kind === 'APPROVAL' ? APPROVAL_VERBS : CHANGE_VERBS)[item.actionCd] ?? '처리';
  return `${label}을(를) ${verb}했습니다.`;
}

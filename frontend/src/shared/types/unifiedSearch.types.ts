export type SearchCategory = 'MENU' | 'DOCUMENT' | 'NOTICE' | 'FILE';
export type SearchType = 'ALL' | SearchCategory;

/** 상세를 여는 데 필요한 값. parentId는 출고의 출고의뢰 ID, openDate는 생산 문서의 생산일. */
export type SearchTarget = {
  docType: string;
  id: number;
  parentId?: number | null;
  openDate?: string | null;
};

export type SearchItem = {
  id: number;
  type: SearchCategory;
  title: string;
  description: string;
  path: string;
  docTypeLabel?: string;
  target?: SearchTarget | null;
};

export type RelatedItem = { item: SearchItem; depth: number };

export type RelatedDocuments = {
  upstream: RelatedItem[];
  downstream: RelatedItem[];
  truncated: boolean;
};

export type SearchGroup = {
  type: SearchCategory;
  items: SearchItem[];
  totalCount: number;
  offset: number;
  limit: number;
};

export type SearchResponse = {
  groups: SearchGroup[];
};

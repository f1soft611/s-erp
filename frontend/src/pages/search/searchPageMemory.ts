import { entryMemory } from '../../shared/hooks/useEntryState';
import type { RelatedDocuments, SearchResponse } from '../../shared/types/unifiedSearch.types';

/** 검색 화면을 떠날 때의 모습. 같은 방문 기록으로 돌아오면(뒤로·앞으로 가기) 그대로 되살린다. */
export type SearchSnapshot = {
  summary?: { keyword: string; data: SearchResponse };
  detail?: { keyword: string; data: SearchResponse };
  /** 펼쳐 둔 연관 문서(결과 항목 키 → 조회 결과). */
  related: Map<string, RelatedDocuments>;
  scrollTop: number;
};

export function searchSnapshot(entryKey: string): SearchSnapshot {
  const memory = entryMemory(entryKey);
  let snapshot = memory.get('search') as SearchSnapshot | undefined;
  if (!snapshot) {
    snapshot = { related: new Map(), scrollTop: 0 };
    memory.set('search', snapshot);
  }
  return snapshot;
}

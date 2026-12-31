import { apiGet } from './apiClient';
import type { RelatedDocuments, SearchResponse, SearchType } from '../types/unifiedSearch.types';

export async function searchUnified(
  keyword: string,
  type: SearchType,
  offset: number,
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    keyword,
    type,
    offset: String(offset),
    limit: type === 'ALL' ? '5' : '10',
  });
  const result = await apiGet<{ item: SearchResponse }>(`/api/v1/search?${params}`);
  return result.item;
}

export async function fetchRelatedDocuments(docType: string, id: number): Promise<RelatedDocuments> {
  const params = new URLSearchParams({ docType, id: String(id) });
  const result = await apiGet<{ item: RelatedDocuments }>(`/api/v1/search/related?${params}`);
  return result.item;
}

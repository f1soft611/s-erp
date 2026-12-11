import { apiGetWithExactDecimals } from '../../services/apiClient';
import type {
  StockLotOption,
  StockLotSearch,
  StockSuggestion,
  StockSuggestionSearch,
} from './stockPick.types';

const STOCK_LOT_PATH = '/api/v1/stock/lots';
const LOT_SUGGESTION_PATH = '/api/v1/stock/lot-suggestions';
// 수량은 JSON 숫자로 내려오므로 부동소수로 바뀌지 않게 문자열 그대로 읽는다.
const LOT_DECIMAL_FIELDS = ['availableQty'] as const;
const SUGGESTION_DECIMAL_FIELDS = ['qty', 'shortageQty'] as const;

type Source = StockLotSearch['excludeSource'];

function appendExcludeSource(query: URLSearchParams, source: Source) {
  if (!source) return;
  query.set('excludeSourceType', source.sourceType);
  query.set('excludeSourceId', String(source.sourceId));
}

/** 품목·창고에 출고할 수 있는 재고 LOT 목록(FEFO 순). 오류는 서버 메시지 그대로 던진다. */
export async function fetchStockLots(search: StockLotSearch, signal?: AbortSignal): Promise<StockLotOption[]> {
  const query = new URLSearchParams();
  query.set('materialId', String(search.materialId));
  query.set('warehouseId', String(search.warehouseId));
  if (search.locationCode !== undefined) query.set('locationCode', search.locationCode);
  appendExcludeSource(query, search.excludeSource);
  const result = await apiGetWithExactDecimals<{ resultList?: StockLotOption[] }>(
    `${STOCK_LOT_PATH}?${query}`,
    LOT_DECIMAL_FIELDS,
    signal,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

/** 필요 수량을 FEFO로 채운 LOT 배정 제안. 부족분은 shortageQty. */
export async function fetchStockSuggestion(
  search: StockSuggestionSearch,
  signal?: AbortSignal,
): Promise<StockSuggestion> {
  const query = new URLSearchParams();
  query.set('materialId', String(search.materialId));
  query.set('warehouseId', String(search.warehouseId));
  query.set('qty', search.qty);
  appendExcludeSource(query, search.excludeSource);
  if (search.qtyScale !== undefined) query.set('qtyScale', String(search.qtyScale));
  const result = await apiGetWithExactDecimals<{ item?: StockSuggestion | null }>(
    `${LOT_SUGGESTION_PATH}?${query}`,
    SUGGESTION_DECIMAL_FIELDS,
    signal,
  );
  if (!result.item) throw new Error('LOT 배정 제안 응답에 제안 정보가 없습니다.');
  return {
    allocations: Array.isArray(result.item.allocations) ? result.item.allocations : [],
    shortageQty: result.item.shortageQty ?? '0',
  };
}

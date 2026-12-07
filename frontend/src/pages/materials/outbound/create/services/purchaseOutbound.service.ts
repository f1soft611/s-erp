import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import { UNASSIGNED_LOCATION_NAME } from '../../../../../shared/components/location-picker';
import { isUntouchedLegacyRow, type PurchaseOutboundRow } from '../data/purchaseOutboundColumns';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundDetailItem,
  PurchaseOutboundItem,
  PurchaseOutboundLotSuggestion,
  PurchaseOutboundPayload,
  PurchaseOutboundResponse,
  PurchaseOutboundStockLot,
} from '../types/purchaseOutbound.types';

// 창고 옵션은 구매요청 확정 화면의 조회 함수를 그대로 쓴다.
export { fetchWarehouseOptions } from '../../../request/confirm/services/purchaseRequestConfirm.service';

const OUTBOUND_PATH = '/api/v1/materials/outbounds';
const CANDIDATE_PATH = '/api/v1/materials/outbound-candidates';
const STOCK_LOT_PATH = '/api/v1/materials/outbound-stock-lots';
const LOT_SUGGESTION_PATH = '/api/v1/materials/outbound-lot-suggestions';

export type OutboundCandidateSearch = { fromDt: string; toDt: string; keyword: string };

/** 출고 대상 의뢰 품목(잔량이 남고 마감되지 않은 정상 의뢰의 행) */
export async function searchOutboundCandidates(search: OutboundCandidateSearch): Promise<PurchaseOutboundCandidate[]> {
  const query = new URLSearchParams();
  if (search.fromDt) query.set('fromDt', search.fromDt);
  if (search.toDt) query.set('toDt', search.toDt);
  if (search.keyword.trim()) query.set('keyword', search.keyword.trim());
  const suffix = query.toString() ? `?${query}` : '';
  const result = await apiGet<{ resultList?: PurchaseOutboundCandidate[] }>(`${CANDIDATE_PATH}${suffix}`);
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export type OutboundStockLotSearch = {
  materialId: number;
  warehouseId: number;
  /** 비우면 모든 Location의 LOT를 조회한다. */
  locationCode?: string;
  /** 수정 중인 출고. 이 출고의 기존 수량을 현재고에 되돌려 계산한다. */
  excludeOutboundId?: number | null;
};

/** 출고할 수 있는 재고 LOT 행(FEFO 순). */
export async function fetchOutboundStockLots(
  search: OutboundStockLotSearch,
  signal?: AbortSignal,
): Promise<PurchaseOutboundStockLot[]> {
  const query = new URLSearchParams();
  query.set('materialId', String(search.materialId));
  query.set('warehouseId', String(search.warehouseId));
  if (search.locationCode) query.set('locationCode', search.locationCode);
  if (search.excludeOutboundId != null) query.set('excludeOutboundId', String(search.excludeOutboundId));
  const result = await apiGet<{ resultList?: PurchaseOutboundStockLot[] }>(`${STOCK_LOT_PATH}?${query}`, signal);
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export type OutboundLotSuggestionSearch = {
  requestDetailId: number;
  warehouseId: number;
  /** 비우면 의뢰 잔량 전체. */
  qty?: number | null;
  excludeOutboundId?: number | null;
};

/** 필요 수량을 FEFO로 채운 LOT 분할 제안. 재고가 모자라면 shortageQty에 부족분이 온다. */
export async function fetchOutboundLotSuggestion(search: OutboundLotSuggestionSearch): Promise<PurchaseOutboundLotSuggestion> {
  const query = new URLSearchParams();
  query.set('requestDetailId', String(search.requestDetailId));
  query.set('warehouseId', String(search.warehouseId));
  if (search.qty != null) query.set('qty', String(search.qty));
  if (search.excludeOutboundId != null) query.set('excludeOutboundId', String(search.excludeOutboundId));
  const result = await apiGet<{ item?: PurchaseOutboundLotSuggestion | null }>(`${LOT_SUGGESTION_PATH}?${query}`);
  if (!result.item) throw new Error('LOT 제안 응답에 제안 정보가 없습니다.');
  return { ...result.item, rows: Array.isArray(result.item.rows) ? result.item.rows : [] };
}

function requireOutbound(result: PurchaseOutboundResponse, label: string): PurchaseOutboundItem {
  if (!result.item) throw new Error(`자재출고 ${label} 응답에 출고 정보가 없습니다.`);
  return result.item;
}

export async function createPurchaseOutbound(payload: PurchaseOutboundPayload): Promise<PurchaseOutboundItem> {
  return requireOutbound(await apiPost<PurchaseOutboundResponse>(OUTBOUND_PATH, payload), '등록');
}

export async function getPurchaseOutbound(purchaseOutboundId: number): Promise<PurchaseOutboundItem> {
  return requireOutbound(await apiGet<PurchaseOutboundResponse>(`${OUTBOUND_PATH}/${purchaseOutboundId}`), '조회');
}

export async function updatePurchaseOutbound(
  purchaseOutboundId: number,
  payload: PurchaseOutboundPayload,
): Promise<PurchaseOutboundItem> {
  return requireOutbound(
    await apiPut<PurchaseOutboundResponse>(`${OUTBOUND_PATH}/${purchaseOutboundId}`, payload),
    '수정',
  );
}

export async function cancelPurchaseOutbound(purchaseOutboundId: number): Promise<void> {
  await apiDelete<unknown>(`${OUTBOUND_PATH}/${purchaseOutboundId}`);
}

/** 새로 담는 의뢰 품목 행. 출고수량 기본값은 잔량, 창고 기본값은 의뢰 창고이다. */
export function candidateToRow(candidate: PurchaseOutboundCandidate): PurchaseOutboundRow {
  return {
    rowId: `purchase-outbound-request-detail-${candidate.purchaseOutboundRequestDetailId}`,
    purchaseOutboundDetailId: null,
    purchaseOutboundRequestDetailId: candidate.purchaseOutboundRequestDetailId,
    requestNo: candidate.requestNo,
    requestLineNo: candidate.lineNo,
    materialId: candidate.materialId,
    materialCode: candidate.materialCode ?? '',
    materialName: candidate.materialName ?? '',
    materialSpec: candidate.materialSpec ?? '',
    unit: candidate.unit ?? '',
    requestQty: Number(candidate.requestQty),
    otherOutboundQty: Number(candidate.outboundQty),
    remainQty: Number(candidate.remainQty),
    outboundQty: Number(candidate.remainQty),
    outRequestDt: candidate.outRequestDt,
    warehouseId: candidate.warehouseId == null ? '' : String(candidate.warehouseId),
    useTypeName: candidate.useTypeName ?? '',
    closeAt: 'N',
    remark: '',
    locationCode: '',
    locationName: UNASSIGNED_LOCATION_NAME,
    lotId: null,
    lotNo: '',
    stockQty: null,
    manualLot: false,
    splitIndex: 0,
    legacy: null,
  };
}

let splitRowSequence = 0;

/**
 * FEFO 제안으로 한 의뢰 품목의 행들을 만든다. `base`는 의뢰 정보를 가진 첫 행이고, LOT마다 행을 나눈다(같은 의뢰 상세).
 * 제안 행이 없으면(재고 없음) LOT가 빈 행 하나를 `requestedQty`로 돌려준다.
 * `detailIds`는 수정 중인 출고에서 이 품목의 기존 상세 ID로, 순서대로 재사용한다.
 */
export function suggestionToRows(
  base: PurchaseOutboundRow,
  suggestion: PurchaseOutboundLotSuggestion,
  requestedQty: number,
  detailIds: Array<number | null> = [],
): PurchaseOutboundRow[] {
  if (suggestion.rows.length === 0) {
    return [{
      ...base, outboundQty: requestedQty, purchaseOutboundDetailId: detailIds[0] ?? null, splitIndex: 0,
      lotId: null, lotNo: '', stockQty: null, manualLot: false, legacy: null,
      locationCode: '', locationName: UNASSIGNED_LOCATION_NAME,
    }];
  }
  return suggestion.rows.map((lot, index) => ({
    ...base,
    rowId: `purchase-outbound-request-detail-${base.purchaseOutboundRequestDetailId}-${++splitRowSequence}`,
    purchaseOutboundDetailId: detailIds[index] ?? null,
    outboundQty: Number(lot.outboundQty),
    locationCode: lot.locationCode ?? '',
    locationName: lot.locationCode ? '' : UNASSIGNED_LOCATION_NAME,
    lotId: lot.lotId,
    lotNo: lot.lotNo,
    stockQty: Number(lot.stockQty),
    manualLot: false,
    splitIndex: index,
    legacy: null,
  }));
}

export function detailToRow(detail: PurchaseOutboundDetailItem): PurchaseOutboundRow {
  return {
    rowId: `purchase-outbound-line-${detail.purchaseOutboundDetailId}`,
    purchaseOutboundDetailId: detail.purchaseOutboundDetailId,
    purchaseOutboundRequestDetailId: detail.purchaseOutboundRequestDetailId,
    requestNo: detail.requestNo,
    requestLineNo: detail.requestLineNo,
    materialId: detail.materialId,
    materialCode: detail.materialCode ?? '',
    materialName: detail.materialName ?? '',
    materialSpec: detail.materialSpec ?? '',
    unit: detail.unit ?? '',
    requestQty: Number(detail.requestQty),
    otherOutboundQty: Number(detail.otherOutboundQty),
    remainQty: Number(detail.remainQty),
    outboundQty: Number(detail.outboundQty),
    outRequestDt: detail.outRequestDt,
    warehouseId: detail.warehouseId == null ? '' : String(detail.warehouseId),
    useTypeName: detail.useTypeName ?? '',
    closeAt: detail.closeAt ?? 'N',
    remark: detail.remark ?? '',
    locationCode: detail.locationCode ?? '',
    locationName: detail.locationCode ? '' : UNASSIGNED_LOCATION_NAME,
    lotId: detail.lotId ?? null,
    lotNo: detail.lotNo ?? '',
    stockQty: null,
    // 저장된 LOT는 사용자가 확정한 값으로 보고 자동 재제안이 덮어쓰지 않는다.
    manualLot: detail.lotId != null,
    splitIndex: 0,
    legacy: detail.lotId == null
      ? { outboundQty: Number(detail.outboundQty), warehouseId: detail.warehouseId == null ? '' : String(detail.warehouseId) }
      : null,
  };
}

/** 저장된 출고의 상세를 의뢰 품목별로 모아, 같은 의뢰 상세의 둘째 행부터 분할 행(splitIndex)으로 표시한다. */
export function detailsToRows(details: PurchaseOutboundDetailItem[]): PurchaseOutboundRow[] {
  const seen = new Map<number, number>();
  return details.map((detail) => {
    const index = seen.get(detail.purchaseOutboundRequestDetailId) ?? 0;
    seen.set(detail.purchaseOutboundRequestDetailId, index + 1);
    return { ...detailToRow(detail), splitIndex: index };
  });
}

/**
 * 저장된 출고 행(LOT 있음)의 재고수량을 채운다. 이 출고의 기존 수량을 되돌린 현재고(수정 시 선택 가능 수량)이다.
 * (품목, 창고)당 한 번만 조회하고, 목록에 없으면 0이다. 재고 연결 이전 행(lotId 없음)은 그대로 둔다.
 * 보조 정보이므로 조회가 실패하면 해당 행의 값을 비워 둔 채 돌려준다(취소 신호는 호출자에게 전달한다).
 */
export async function withStoredStockQty(
  rows: PurchaseOutboundRow[],
  excludeOutboundId: number,
  signal?: AbortSignal,
): Promise<PurchaseOutboundRow[]> {
  const groups = new Map<string, { materialId: number; warehouseId: number }>();
  for (const row of rows) {
    if (row.lotId === null || !row.warehouseId) continue;
    groups.set(`${row.materialId}|${row.warehouseId}`, { materialId: row.materialId, warehouseId: Number(row.warehouseId) });
  }
  if (groups.size === 0) return rows;
  const lots = new Map<string, PurchaseOutboundStockLot[] | null>();
  await Promise.all(Array.from(groups.entries()).map(async ([key, group]) => {
    try {
      lots.set(key, await fetchOutboundStockLots({ ...group, excludeOutboundId }, signal));
    } catch {
      lots.set(key, null);
    }
  }));
  return rows.map((row) => {
    if (row.lotId === null) return row;
    const found = lots.get(`${row.materialId}|${row.warehouseId}`);
    if (!found) return row;
    const lot = found.find((item) => item.lotId === row.lotId && (item.locationCode ?? '') === row.locationCode);
    return { ...row, stockQty: lot ? Number(lot.stockQty) : 0 };
  });
}

export function validateOutboundInput(input: { outboundDt: string }, rows: PurchaseOutboundRow[]): string[] {
  const messages: string[] = [];
  const add = (message: string) => {
    if (!messages.includes(message)) messages.push(message);
  };
  if (!input.outboundDt) add('출고일을 입력해 주세요.');
  if (rows.length === 0) add('출고할 의뢰 품목을 불러와 주세요.');
  const groupTotals = new Map<number, number>();
  const groupSizes = new Map<number, number>();
  for (const row of rows) {
    const qty = Number(row.outboundQty);
    groupSizes.set(row.purchaseOutboundRequestDetailId, (groupSizes.get(row.purchaseOutboundRequestDetailId) ?? 0) + 1);
    groupTotals.set(row.purchaseOutboundRequestDetailId, (groupTotals.get(row.purchaseOutboundRequestDetailId) ?? 0) + (qty > 0 ? qty : 0));
  }
  const keys = new Set<string>();
  for (const row of rows) {
    const qty = Number(row.outboundQty);
    if (row.lotId === null && !isUntouchedLegacyRow(row)) add('LOT번호를 선택해 주세요.');
    if (row.lotId !== null) {
      const key = `${row.purchaseOutboundRequestDetailId}|${row.warehouseId}|${row.locationCode}|${row.lotId}`;
      if (keys.has(key)) add('같은 의뢰 품목·창고·Location·LOT의 행이 중복되었습니다.');
      keys.add(key);
    }
    if (!(qty > 0)) add('출고수량은 0보다 커야 합니다.');
    else if (qty > Number(row.remainQty)) add('출고수량은 잔량을 넘을 수 없습니다.');
    if (!row.warehouseId) add('출고창고를 선택해 주세요.');
    if (input.outboundDt && row.outRequestDt && input.outboundDt < row.outRequestDt) {
      add('출고일은 불출요청일보다 이를 수 없습니다.');
    }
    if (row.remark.trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
    // 한 행만 있으면 위의 행별 잔량 검사와 같으므로 분할 행일 때만 합계 메시지를 더한다.
    if ((groupSizes.get(row.purchaseOutboundRequestDetailId) ?? 0) > 1
      && (groupTotals.get(row.purchaseOutboundRequestDetailId) ?? 0) > Number(row.remainQty)) {
      add('의뢰 품목별 출고수량 합계는 잔량을 넘을 수 없습니다.');
    }
  }
  return messages;
}

export function buildOutboundPayload(
  input: { outboundDt: string; remark: string },
  rows: PurchaseOutboundRow[],
): PurchaseOutboundPayload {
  return {
    outboundDt: input.outboundDt,
    remark: input.remark.trim() || null,
    details: rows.map((row) => ({
      purchaseOutboundDetailId: row.purchaseOutboundDetailId,
      purchaseOutboundRequestDetailId: row.purchaseOutboundRequestDetailId,
      outboundQty: Number(row.outboundQty),
      warehouseId: Number(row.warehouseId),
      // 재고 연결 이전 행을 그대로 둘 때는 LOT·Location을 보내지 않는다(서버가 기존 값을 유지).
      locationCode: row.lotId === null ? null : row.locationCode,
      lotId: row.lotId,
      remark: row.remark.trim() || null,
    })),
  };
}

import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import type { PurchaseOutboundRow } from '../data/purchaseOutboundColumns';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundDetailItem,
  PurchaseOutboundItem,
  PurchaseOutboundPayload,
  PurchaseOutboundResponse,
} from '../types/purchaseOutbound.types';

// 창고 옵션은 구매요청 확정 화면의 조회 함수를 그대로 쓴다.
export { fetchWarehouseOptions } from '../../../request/confirm/services/purchaseRequestConfirm.service';

const OUTBOUND_PATH = '/api/v1/materials/outbounds';
const CANDIDATE_PATH = '/api/v1/materials/outbound-candidates';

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
  };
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
  };
}

export function validateOutboundInput(input: { outboundDt: string }, rows: PurchaseOutboundRow[]): string[] {
  const messages: string[] = [];
  const add = (message: string) => {
    if (!messages.includes(message)) messages.push(message);
  };
  if (!input.outboundDt) add('출고일을 입력해 주세요.');
  if (rows.length === 0) add('출고할 의뢰 품목을 불러와 주세요.');
  for (const row of rows) {
    const qty = Number(row.outboundQty);
    if (!(qty > 0)) add('출고수량은 0보다 커야 합니다.');
    else if (qty > Number(row.remainQty)) add('출고수량은 잔량을 넘을 수 없습니다.');
    if (!row.warehouseId) add('출고창고를 선택해 주세요.');
    if (input.outboundDt && row.outRequestDt && input.outboundDt < row.outRequestDt) {
      add('출고일은 불출요청일보다 이를 수 없습니다.');
    }
    if (row.remark.trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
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
      remark: row.remark.trim() || null,
    })),
  };
}

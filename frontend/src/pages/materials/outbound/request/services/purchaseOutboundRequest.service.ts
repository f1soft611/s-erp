import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
} from '../../../../../shared/services/apiClient';
import type { PurchaseOutboundRequestDetailRow } from '../data/purchaseOutboundRequestDetail';
import type {
  PurchaseOutboundRequestItem,
  PurchaseOutboundRequestPayload,
  PurchaseOutboundRequestResponse,
} from '../types/purchaseOutboundRequest.types';

// 품목 선택 도움창의 허용 계정(구매자재 계정), 사용용도, 창고 옵션은 구매요청·확정 화면의 조회 함수를 그대로 쓴다.
export {
  fetchPurchaseUseTypeOptions,
  PURCHASABLE_MATERIAL_TYPE_CODES,
} from '../../../request/create/services/purchaseRequest.service';
export { fetchWarehouseOptions } from '../../../request/confirm/services/purchaseRequestConfirm.service';

const OUTBOUND_REQUEST_PATH = '/api/v1/materials/outbound-requests';
const MAX_NUMERIC_15_2 = 9_999_999_999_999.99;

export type PurchaseOutboundRequestInput = {
  requestDt: string;
  remark?: string;
  details: PurchaseOutboundRequestDetailRow[];
};

export function validatePurchaseOutboundRequestInput(
  input: Pick<PurchaseOutboundRequestInput, 'requestDt' | 'details'>,
): { messages: string[] } {
  const messages: string[] = [];
  const add = (message: string) => {
    if (!messages.includes(message)) messages.push(message);
  };
  if (!input.requestDt.trim()) add('의뢰일을 입력해 주세요.');
  if (input.details.length === 0) add('품목 상세를 1건 이상 입력해 주세요.');
  for (const row of input.details) {
    if (row.materialId == null || !Number.isSafeInteger(row.materialId) || row.materialId < 1) {
      add('품목을 선택해 주세요.');
    }
    const qty = Number(row.requestQty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > MAX_NUMERIC_15_2) {
      add('요청수량은 0보다 커야 합니다.');
    }
    if (!row.outRequestDt) add('불출요청일을 입력해 주세요.');
    if (!row.useType) add('사용용도를 선택해 주세요.');
    if ((row.requestRemark ?? '').trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
  }
  return { messages };
}

export function buildPurchaseOutboundRequestPayload(
  input: PurchaseOutboundRequestInput,
): PurchaseOutboundRequestPayload {
  return {
    requestDt: input.requestDt,
    remark: toNullableText(input.remark),
    details: input.details.map((row) => {
      if (row.materialId == null) {
        throw new Error('모든 상세 행의 품목을 선택해 주세요.');
      }
      return {
        purchaseOutboundRequestDetailId: row.purchaseOutboundRequestDetailId,
        materialId: row.materialId,
        requestQty: Number(row.requestQty),
        outRequestDt: row.outRequestDt,
        warehouseId: row.warehouseId ? Number(row.warehouseId) : null,
        useType: row.useType,
        requestRemark: toNullableText(row.requestRemark),
      };
    }),
  };
}

function requireItem(response: PurchaseOutboundRequestResponse, action: string): PurchaseOutboundRequestItem {
  if (response.item == null) {
    throw new Error(`자재출고의뢰 ${action} 응답에 의뢰 정보가 없습니다.`);
  }
  return response.item;
}

export async function createPurchaseOutboundRequest(
  payload: PurchaseOutboundRequestPayload,
): Promise<PurchaseOutboundRequestItem> {
  return requireItem(await apiPost<PurchaseOutboundRequestResponse>(OUTBOUND_REQUEST_PATH, payload), '저장');
}

export async function getPurchaseOutboundRequest(
  purchaseOutboundRequestId: number,
): Promise<PurchaseOutboundRequestItem> {
  return requireItem(
    await apiGet<PurchaseOutboundRequestResponse>(`${OUTBOUND_REQUEST_PATH}/${purchaseOutboundRequestId}`),
    '조회',
  );
}

export async function updatePurchaseOutboundRequest(
  purchaseOutboundRequestId: number,
  payload: PurchaseOutboundRequestPayload,
): Promise<PurchaseOutboundRequestItem> {
  return requireItem(
    await apiPut<PurchaseOutboundRequestResponse>(`${OUTBOUND_REQUEST_PATH}/${purchaseOutboundRequestId}`, payload),
    '수정',
  );
}

export async function deletePurchaseOutboundRequest(purchaseOutboundRequestId: number): Promise<void> {
  await apiDelete<unknown>(`${OUTBOUND_REQUEST_PATH}/${purchaseOutboundRequestId}`);
}

export function toPurchaseOutboundRequestRows(item: PurchaseOutboundRequestItem): PurchaseOutboundRequestDetailRow[] {
  return item.details.map((detail) => ({
    rowId: `purchase-outbound-request-line-${detail.purchaseOutboundRequestDetailId}`,
    purchaseOutboundRequestDetailId: detail.purchaseOutboundRequestDetailId,
    materialId: detail.materialId,
    materialCode: detail.materialCode ?? '',
    materialName: detail.materialName ?? '',
    materialSpec: detail.materialSpec ?? '',
    unit: detail.unit ?? '',
    requestQty: Number(detail.requestQty),
    outRequestDt: detail.outRequestDt ?? '',
    warehouseId: detail.warehouseId == null ? '' : String(detail.warehouseId),
    useType: detail.useType ?? '',
    requestRemark: detail.requestRemark ?? '',
    outboundQty: Number(detail.outboundQty ?? 0),
    closeAt: detail.closeAt ?? 'N',
  }));
}

function toNullableText(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? '';
  return normalized || null;
}

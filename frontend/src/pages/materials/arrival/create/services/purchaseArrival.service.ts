import { apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import { calculateOrderAmounts, isTaxable, type PurchaseAmountRules } from '../../../order/create/data/purchaseOrderAmounts';
import { DEFAULT_CURRENCY } from '../../../order/create/services/purchaseOrder.service';
import type { PurchaseOrderTaxType } from '../../../order/create/types/purchaseOrder.types';
import type { PurchaseArrivalRow } from '../data/purchaseArrivalColumns';
import {
  UNASSIGNED_LOCATION_NAME,
  findDefaultLocation,
  type LocationDefault,
} from '../../../../../shared/components/location-picker';
import type {
  PurchaseArrivalCandidate,
  PurchaseArrivalDetailItem,
  PurchaseArrivalItem,
  PurchaseArrivalPayload,
} from '../types/purchaseArrival.types';

const ARRIVAL_PATH = '/api/v1/materials/purchase-arrivals';

export type ArrivalCandidateSearch = { fromDt: string; toDt: string; keyword: string };

/** 가입고 대상 발주 품목 행(잔량이 남고 입고대기 마감이 아닌 행) */
export async function searchArrivalCandidates(search: ArrivalCandidateSearch): Promise<PurchaseArrivalCandidate[]> {
  const query = new URLSearchParams();
  if (search.fromDt) query.set('fromDt', search.fromDt);
  if (search.toDt) query.set('toDt', search.toDt);
  if (search.keyword.trim()) query.set('keyword', search.keyword.trim());
  const suffix = query.toString() ? `?${query}` : '';
  const result = await apiGet<{ resultList?: PurchaseArrivalCandidate[] }>(`${ARRIVAL_PATH}/candidates${suffix}`);
  return Array.isArray(result.resultList) ? result.resultList : [];
}

function requireArrival(result: { item?: PurchaseArrivalItem | null }, label: string): PurchaseArrivalItem {
  if (!result.item) throw new Error(`가입고 ${label} 응답에 가입고 정보가 없습니다.`);
  return result.item;
}

export async function createPurchaseArrival(payload: PurchaseArrivalPayload): Promise<PurchaseArrivalItem> {
  return requireArrival(await apiPost<{ item?: PurchaseArrivalItem | null }>(ARRIVAL_PATH, payload), '등록');
}

export async function getPurchaseArrival(purchaseArrivalId: number): Promise<PurchaseArrivalItem> {
  return requireArrival(
    await apiGet<{ item?: PurchaseArrivalItem | null }>(`${ARRIVAL_PATH}/${purchaseArrivalId}`),
    '조회',
  );
}

export async function updatePurchaseArrival(
  purchaseArrivalId: number,
  payload: PurchaseArrivalPayload,
): Promise<PurchaseArrivalItem> {
  return requireArrival(
    await apiPut<{ item?: PurchaseArrivalItem | null }>(`${ARRIVAL_PATH}/${purchaseArrivalId}`, payload),
    '수정',
  );
}

export async function cancelPurchaseArrival(purchaseArrivalId: number): Promise<PurchaseArrivalItem> {
  return requireArrival(
    await apiPost<{ item?: PurchaseArrivalItem | null }>(`${ARRIVAL_PATH}/${purchaseArrivalId}/cancel`, {}),
    '취소',
  );
}

/**
 * 발주 불러오기 행 → 그리드 행. 수량은 발주 잔량, 단가·창고는 발주값을 기본값으로 쓴다.
 * Location은 (행 창고, 품목)의 기본 위치로 채우고 없으면 미지정이다(`locationDefaults`, 사양서 20261204_014).
 */
export function candidateToRow(
  candidate: PurchaseArrivalCandidate,
  taxType: PurchaseOrderTaxType,
  vatIncluded: boolean,
  amountRules?: PurchaseAmountRules,
  locationDefaults: LocationDefault[] = [],
): PurchaseArrivalRow {
  const warehouseId = candidate.warehouseId == null ? '' : String(candidate.warehouseId);
  const unitPrice = candidate.unitPrice == null ? null : Number(candidate.unitPrice);
  const remainQty = Number(candidate.remainQty);
  return {
    rowId: `order-${candidate.purchaseOrderDetailId}`,
    purchaseArrivalDetailId: null,
    purchaseOrderDetailId: candidate.purchaseOrderDetailId,
    orderNo: candidate.orderNo,
    materialId: candidate.materialId,
    materialCode: candidate.materialCode ?? '',
    materialName: candidate.materialName ?? '',
    materialSpec: candidate.materialSpec ?? '',
    unit: candidate.unit ?? '',
    orderQty: Number(candidate.orderQty),
    remainQty,
    arrivalQty: remainQty,
    unitPrice,
    warehouseId,
    ...findDefaultLocation(locationDefaults, warehouseId, candidate.materialId),
    manufactureDt: '',
    expireDt: '',
    lotNo: '',
    inspectAt: candidate.inspectAt === 'Y',
    receiptNo: '',
    inspectionNo: '',
    ...calculateOrderAmounts(remainQty, unitPrice, taxType, vatIncluded, null, amountRules),
    remark: '',
  };
}

/** 저장된 가입고 행 → 그리드 행. 수량 상한은 서버가 계산한 잔량(이 행 제외)이다. */
export function detailToRow(detail: PurchaseArrivalDetailItem): PurchaseArrivalRow {
  return {
    rowId: `arrival-${detail.purchaseArrivalDetailId}`,
    purchaseArrivalDetailId: detail.purchaseArrivalDetailId,
    purchaseOrderDetailId: detail.purchaseOrderDetailId,
    orderNo: detail.orderNo ?? '',
    materialId: detail.materialId,
    materialCode: detail.materialCode ?? '',
    materialName: detail.materialName ?? '',
    materialSpec: detail.materialSpec ?? '',
    unit: detail.unit ?? '',
    orderQty: detail.orderQty == null ? null : Number(detail.orderQty),
    remainQty: Number(detail.remainQty ?? detail.orderQty ?? 0),
    arrivalQty: Number(detail.arrivalQty),
    unitPrice: Number(detail.unitPrice),
    warehouseId: String(detail.warehouseId),
    locationCode: (detail.locationCode ?? '').trim(),
    locationName: (detail.locationCode ?? '').trim() ? (detail.locationName ?? '') : UNASSIGNED_LOCATION_NAME,
    manufactureDt: detail.manufactureDt ?? '',
    expireDt: detail.expireDt ?? '',
    lotNo: detail.lotNo ?? '',
    inspectAt: detail.inspectAt === 'Y',
    receiptNo: detail.receiptNo ?? '',
    inspectionNo: detail.inspectionNo ?? '',
    inspectionId: detail.inspectionId ?? null,
    supplyAmt: Number(detail.supplyAmt),
    vatAmt: Number(detail.vatAmt),
    totalAmt: Number(detail.totalAmt),
    remark: detail.remark ?? '',
  };
}

/** 같은 통화 발주 행인지 확인한다. 통화가 섞이면 가입고를 하나로 만들 수 없다. */
export function distinctCandidateCurrencies(candidates: PurchaseArrivalCandidate[]): string[] {
  return [...new Set(candidates.map((candidate) => candidate.currencyCode || DEFAULT_CURRENCY))].sort();
}

/** 가입고수량이 발주 잔량을 넘는 행 수. 오류가 아니라 저장 전 확인창 대상이다. */
export function countRowsOverRemaining(rows: PurchaseArrivalRow[]): number {
  return rows.filter((row) => Number(row.arrivalQty) > row.remainQty).length;
}

export function validateArrivalInput(
  input: { arrivalDt: string; supplierId: number | null; taxType: string },
  rows: PurchaseArrivalRow[],
): string[] {
  const messages: string[] = [];
  const add = (message: string) => {
    if (!messages.includes(message)) messages.push(message);
  };
  if (!input.arrivalDt) add('가입고일을 입력해 주세요.');
  if (!input.supplierId) add('구매처를 확인해 주세요.');
  if (!input.taxType) add('부가세구분을 선택해 주세요.');
  if (rows.length === 0) add('가입고할 발주 품목을 불러와 주세요.');
  for (const row of rows) {
    if (!(Number(row.arrivalQty) > 0)) add('가입고수량은 0보다 커야 합니다.');
    if (row.unitPrice === null || row.unitPrice === undefined || String(row.unitPrice) === '') {
      add('가입고단가를 입력해 주세요.');
    } else if (Number(row.unitPrice) < 0) {
      add('가입고단가는 0 이상이어야 합니다.');
    }
    if (!row.warehouseId) add('입고창고를 선택해 주세요.');
    if (row.manufactureDt && row.expireDt && row.expireDt < row.manufactureDt) add('소비기한은 제조일 이후여야 합니다.');
    if (row.remark.trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
  }
  return messages;
}

/**
 * 저장 요청을 만든다. `wmsEnabled`가 false(WMS 미사용으로 확인됨)이면 Location은 항상 빈 문자열(미지정)로 보낸다.
 * 사용 여부를 아직 모르면(undefined) 행 값을 그대로 보낸다. 서버도 WMS 미사용이면 값을 무시하고 빈 문자열로 저장한다.
 */
export function buildArrivalPayload(
  input: {
    arrivalDt: string;
    supplierId: number;
    taxType: PurchaseOrderTaxType;
    vatIncluded: boolean;
    remark: string;
    wmsEnabled?: boolean;
  },
  rows: PurchaseArrivalRow[],
): PurchaseArrivalPayload {
  return {
    arrivalDt: input.arrivalDt,
    supplierId: input.supplierId,
    taxType: input.taxType,
    vatIncludedAt: isTaxable(input.taxType) && input.vatIncluded ? 'Y' : 'N',
    remark: input.remark.trim() ? input.remark.trim() : null,
    details: rows.map((row) => ({
      purchaseArrivalDetailId: row.purchaseArrivalDetailId,
      purchaseOrderDetailId: row.purchaseOrderDetailId,
      arrivalQty: Number(row.arrivalQty),
      unitPrice: Number(row.unitPrice),
      warehouseId: Number(row.warehouseId),
      locationCode: input.wmsEnabled === false ? '' : (row.locationCode ?? '').trim(),
      vatAmt: row.vatAmt,
      manufactureDt: row.manufactureDt ? row.manufactureDt : null,
      expireDt: row.expireDt ? row.expireDt : null,
      remark: row.remark.trim() ? row.remark.trim() : null,
    })),
  };
}

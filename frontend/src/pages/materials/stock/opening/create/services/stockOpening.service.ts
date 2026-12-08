import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../../shared/services/apiClient';
import { UNASSIGNED_LOCATION_NAME } from '../../../../../../shared/components/location-picker';
import { createStockOpeningRow, type StockOpeningRow } from '../data/stockOpeningColumns';
import type {
  StockOpeningDetailItem,
  StockOpeningImportRequestRow,
  StockOpeningImportValidationRow,
  StockOpeningItem,
  StockOpeningPayload,
} from '../types/stockOpening.types';

// 창고 옵션은 구매요청 확정 화면의 조회 함수를 그대로 쓴다(입고·출고 등록과 같음).
export { fetchWarehouseOptions } from '../../../../request/confirm/services/purchaseRequestConfirm.service';

const OPENING_PATH = '/api/v1/materials/stock-openings';
export const STOCK_OPENING_MAX_ROWS = 1000;
export const STOCK_OPENING_DUPLICATE_NOTICE = '이미 입력한 기초재고는 기초재고현황에서 확인하세요.';

type ItemResponse = { item?: StockOpeningItem | null };

function requireOpening(result: ItemResponse, label: string): StockOpeningItem {
  if (!result.item) throw new Error(`기초재고 ${label} 응답에 기초재고 정보가 없습니다.`);
  return result.item;
}

export async function createStockOpening(payload: StockOpeningPayload): Promise<StockOpeningItem> {
  return requireOpening(await apiPost<ItemResponse>(OPENING_PATH, payload), '등록');
}

export async function getStockOpening(stockOpeningId: number): Promise<StockOpeningItem> {
  return requireOpening(await apiGet<ItemResponse>(`${OPENING_PATH}/${stockOpeningId}`), '조회');
}

export async function updateStockOpening(stockOpeningId: number, payload: StockOpeningPayload): Promise<StockOpeningItem> {
  return requireOpening(await apiPut<ItemResponse>(`${OPENING_PATH}/${stockOpeningId}`, payload), '수정');
}

export async function cancelStockOpening(stockOpeningId: number): Promise<void> {
  await apiDelete<unknown>(`${OPENING_PATH}/${stockOpeningId}`);
}

/** 엑셀 행을 서버 규칙으로 검증한다(저장하지 않는다). 요청은 행 배열이고 응답은 같은 순서의 `resultList`다. */
export async function validateStockOpeningImport(
  rows: StockOpeningImportRequestRow[],
): Promise<StockOpeningImportValidationRow[]> {
  if (rows.length === 0 || rows.length > STOCK_OPENING_MAX_ROWS) {
    throw new Error('엑셀 검증 행은 1~1,000개여야 합니다.');
  }
  const result = await apiPost<{ resultList?: unknown }>(`${OPENING_PATH}/validate-import`, rows);
  if (!Array.isArray(result.resultList) || result.resultList.length !== rows.length) {
    throw new Error('엑셀 기초재고 검증 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map((source: Record<string, unknown>, index) => normalizeImportValidationRow(source, rows[index].sourceRowNumber));
}

function text(value: unknown): string {
  return value == null ? '' : String(value);
}

function positiveIdOrNull(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function normalizeImportValidationRow(
  source: Record<string, unknown>,
  fallbackRowNumber: number,
): StockOpeningImportValidationRow {
  return {
    sourceRowNumber: Number(source.sourceRowNumber ?? fallbackRowNumber),
    materialId: positiveIdOrNull(source.materialId),
    materialCode: text(source.materialCode),
    materialName: text(source.materialName),
    materialSpec: text(source.materialSpec),
    unit: text(source.unit),
    lotManagementAt: text(source.lotManagementAt),
    warehouseId: positiveIdOrNull(source.warehouseId),
    warehouseCode: text(source.warehouseCode),
    warehouseName: text(source.warehouseName),
    locationCode: text(source.locationCode).trim(),
    errors: Array.isArray(source.errors) ? source.errors.map((error) => text(error)) : [],
  };
}

/** 저장된 기초재고 행 → 그리드 행. */
export function detailToRow(detail: StockOpeningDetailItem): StockOpeningRow {
  const locationCode = (detail.locationCode ?? '').trim();
  return {
    rowId: `stock-opening-${detail.stockOpeningDetailId}`,
    stockOpeningDetailId: detail.stockOpeningDetailId,
    materialId: detail.materialId,
    materialCode: detail.materialCode ?? '',
    materialName: detail.materialName ?? '',
    materialSpec: detail.materialSpec ?? '',
    unit: detail.unit ?? '',
    warehouseId: String(detail.warehouseId),
    locationCode,
    locationName: locationCode ? (detail.locationName ?? '') : UNASSIGNED_LOCATION_NAME,
    openingQty: Number(detail.openingQty),
    manufactureDt: detail.manufactureDt ?? '',
    expireDt: detail.expireDt ?? '',
    lotNo: detail.lotNo ?? '',
    remark: detail.remark ?? '',
  };
}

/** 서버 검증을 통과한 엑셀 행 → 그리드 행(신규). Location은 검증 응답의 정책 적용 값을 쓴다. */
export function importRowToRow(
  source: StockOpeningImportRequestRow,
  verified: StockOpeningImportValidationRow,
  locationName = '',
): StockOpeningRow {
  const locationCode = verified.locationCode.trim();
  return {
    ...createStockOpeningRow(),
    materialId: verified.materialId,
    materialCode: verified.materialCode,
    materialName: verified.materialName,
    materialSpec: verified.materialSpec,
    unit: verified.unit,
    warehouseId: verified.warehouseId == null ? '' : String(verified.warehouseId),
    locationCode,
    locationName: locationCode ? locationName : UNASSIGNED_LOCATION_NAME,
    openingQty: Number(source.openingQty),
    manufactureDt: source.manufactureDt.trim(),
    remark: source.remark.trim(),
  };
}

/** 같은 문서 안의 중복 판정 키(창고·Location·품목·제조일, 사양서 6.1-8). */
export function openingRowKey(row: Pick<StockOpeningRow, 'warehouseId' | 'locationCode' | 'materialId' | 'manufactureDt'>): string {
  return [row.warehouseId, (row.locationCode ?? '').trim(), row.materialId ?? '', row.manufactureDt ?? ''].join('|');
}

/**
 * 저장 전 입력 검증(사양서 6.1). `today`는 서버 기준일이며, 알 수 없으면 빈 문자열(서버가 최종 판정한다).
 * `isNew`가 false(수정)이면 모든 행을 뺄 수 없다.
 */
export function validateOpeningInput(
  input: { openingDt: string; remark: string; today?: string },
  rows: StockOpeningRow[],
  isNew = true,
): string[] {
  const messages: string[] = [];
  const add = (message: string) => {
    if (!messages.includes(message)) messages.push(message);
  };
  if (!input.openingDt) add('기준일을 입력해 주세요.');
  else if (input.today && input.openingDt > input.today) add('기준일은 오늘 이후로 입력할 수 없습니다.');
  if (input.remark.trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
  if (rows.length === 0) add(isNew ? '기초재고 행을 1건 이상 입력해 주세요.' : '모든 행을 뺄 수 없습니다. 기초재고 취소를 사용해 주세요.');
  if (rows.length > STOCK_OPENING_MAX_ROWS) add('기초재고는 최대 1,000행까지 입력할 수 있습니다.');
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.materialId === null) add('품목을 선택해 주세요.');
    if (!row.warehouseId) add('창고를 선택해 주세요.');
    if (!(Number(row.openingQty) > 0)) add('수량은 0보다 커야 합니다.');
    if (row.remark.trim().length > 500) add('비고는 500자 이내로 입력해 주세요.');
    if (row.manufactureDt && input.openingDt && row.manufactureDt > input.openingDt) add('제조일은 기준일보다 늦을 수 없습니다.');
    if (row.materialId !== null && row.warehouseId) {
      const key = openingRowKey(row);
      if (seen.has(key)) add('같은 창고·Location·품목·제조일의 행이 중복되었습니다.');
      else seen.add(key);
    }
  }
  return messages;
}

/**
 * 저장 요청을 만든다. `wmsEnabled`가 false(WMS 미사용으로 확인됨)이면 Location은 항상 빈 문자열로 보낸다.
 * 사용 여부를 아직 모르면(undefined) 행 값을 그대로 보낸다. 서버도 WMS 미사용이면 `''`로 강제한다.
 */
export function buildOpeningPayload(
  input: { openingDt: string; remark: string; wmsEnabled?: boolean },
  rows: StockOpeningRow[],
): StockOpeningPayload {
  return {
    openingDt: input.openingDt,
    remark: input.remark.trim() ? input.remark.trim() : null,
    details: rows.map((row) => ({
      stockOpeningDetailId: row.stockOpeningDetailId,
      materialId: row.materialId as number,
      warehouseId: Number(row.warehouseId),
      locationCode: input.wmsEnabled === false ? '' : (row.locationCode ?? '').trim(),
      openingQty: Number(row.openingQty),
      manufactureDt: row.manufactureDt ? row.manufactureDt : null,
      remark: row.remark.trim() ? row.remark.trim() : null,
    })),
  };
}

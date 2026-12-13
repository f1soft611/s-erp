import { apiDelete, apiGetWithExactDecimals, apiPostWithExactDecimals, apiPutWithExactDecimals } from '../../../../../../shared/services/apiClient';
import { ApiResponseError } from '../../../../../../shared/services/apiErrors';
import type { DeliveryFilters, DeliveryForm, DeliveryItem, DeliveryPayload, DeliveryRow, DeliveryStatusRow, DeliveryStockProcessPayload, SourceOrderRow, SourceOrderSearchFilters } from '../types/salesDelivery.types';
import { isFullyAllocated, rowStockFromDetail, toLotPayload } from '../data/deliveryStock';
import { addSalesOrderAmounts, calculateExactSalesAmounts, calculateSalesOrderAmounts, isExactSalesPolicyNumber, isSalesTaxable, type SalesAmountRule, type SalesTaxType } from '../../../../order/create/data/salesOrderAmounts';
import { compareGridExactDecimals } from '../../../../../../shared/components/f1-grid/utils/gridExactDecimal';
import type { GridDecimalModuleRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../../shared/services/decimalColumnContract';

const PATH = '/api/v1/sales/deliveries';
const DELIVERY_DECIMAL_FIELDS = ['deliveryQty', 'unitPrice', 'supplyAmt', 'vatAmt', 'totalAmt'] as const;
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function emptyDelivery(deliveryDt = ''): DeliveryForm {
  return { deliveryDt, deliveryType: 'DIRECT', customerId: null, customerCode: '', customerName: '',
    salesOrderId: null, orderNo: '', deliveryPlace: '', deliveryMethod: '', remark: '', details: [] };
}
/** 원천 수주의 부가세 설정. 직납품·설정 없음은 과세·미포함이다(서버와 같다). */
export type DeliveryTaxSetting = { taxType: SalesTaxType; vatIncluded: boolean };
const DEFAULT_TAX: DeliveryTaxSetting = { taxType: 'TAXABLE', vatIncluded: false };
export function deliveryTaxOf(row: { taxType?: string | null; vatIncludedAt?: string | null }): DeliveryTaxSetting {
  const taxType: SalesTaxType = row.taxType === 'ZERO_RATED' || row.taxType === 'EXEMPT' ? row.taxType : 'TAXABLE';
  return { taxType, vatIncluded: taxType === 'TAXABLE' && row.vatIncludedAt === 'Y' };
}
export function deliveryTaxLabel(taxType?: string | null, vatIncludedAt?: string | null): string {
  const tax = deliveryTaxOf({ taxType, vatIncludedAt });
  if (tax.taxType === 'ZERO_RATED') return '영세';
  if (tax.taxType === 'EXEMPT') return '면세';
  return tax.vatIncluded ? '과세 포함' : '과세 미포함';
}
/** 단가가 비어 있는지(null/undefined/빈 문자열). 직접 입력한 0은 빈 값이 아니다. */
export function isBlankUnitPrice(value: unknown): boolean {
  return value == null || (typeof value === 'string' && value.trim() === '');
}
export function deliveryAmounts(qty: number | string, rawPrice: number | string, vat?: number | string, rule?: SalesAmountRule, policy?: GridDecimalModuleRule,
  tax: DeliveryTaxSetting = DEFAULT_TAX) {
  // 금액 계산에서만 빈 단가를 0으로 본다(셀 값에는 0을 쓰지 않는다).
  const price = isBlankUnitPrice(rawPrice) ? (typeof rawPrice === 'string' ? '0' : 0) : rawPrice;
  const contract = getDecimalColumnContract('sales.delivery');
  const source = policy ?? (rule && { ...rule, trailingZeros: rule.trailingZeros ?? 'FIXED' as const });
  const columns = source && {
    supplyAmount: resolveDecimalColumn(contract.supplyAmt, source),
    vatAmount: resolveDecimalColumn(contract.vatAmt, source),
    totalAmount: resolveDecimalColumn(contract.totalAmt, source),
  };
  const defaultTax = tax.taxType === 'TAXABLE' && !tax.vatIncluded;
  if (rule && (!defaultTax || typeof qty === 'string' || typeof price === 'string' || typeof vat === 'string')) {
    // 수주 화면과 같은 정밀 계산(영세·면세·포함 포함). 세액 직접 입력은 과세일 때만 대체한다.
    const calculated = calculateExactSalesAmounts(String(qty), String(price), rule, columns, tax.taxType, tax.vatIncluded,
      vat === undefined ? null : String(vat));
    const exact = typeof qty === 'string' || typeof price === 'string' || typeof vat === 'string';
    return exact
      ? { supplyAmt: calculated.supplyAmount, vatAmt: calculated.vatAmount, totalAmt: calculated.totalAmount }
      : { supplyAmt: Number(calculated.supplyAmount), vatAmt: Number(calculated.vatAmount), totalAmt: Number(calculated.totalAmount) };
  }
  const numericQty = Number(qty);
  const numericPrice = Number(price);
  const numericVat = vat === undefined ? undefined : Number(vat);
  if (!rule && !defaultTax) {
    const calculated = calculateSalesOrderAmounts(numericQty, numericPrice, undefined, undefined, tax.taxType, tax.vatIncluded);
    if (numericVat === undefined || !isSalesTaxable(tax.taxType)) {
      return { supplyAmt: calculated.supplyAmount, vatAmt: calculated.vatAmount, totalAmt: calculated.totalAmount };
    }
    return { supplyAmt: calculated.supplyAmount, vatAmt: numericVat,
      totalAmt: addSalesOrderAmounts(calculated.supplyAmount, numericVat, { places: 2, rounding: 'HALF_UP' }, '출하 합계') };
  }
  if (rule) {
    const calculated = calculateSalesOrderAmounts(numericQty, numericPrice, rule, columns);
    const vatAmt = numericVat ?? calculated.vatAmount;
    return { supplyAmt: calculated.supplyAmount, vatAmt,
      totalAmt: addSalesOrderAmounts(calculated.supplyAmount, vatAmt, columns?.totalAmount ?? rule, '출하 합계') };
  }
  const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const supplyAmt = round(numericQty * numericPrice);
  const vatAmt = numericVat === undefined ? round(supplyAmt * 0.1) : numericVat;
  return { supplyAmt, vatAmt, totalAmt: round(supplyAmt + vatAmt) };
}
export function newDeliveryRow(): DeliveryRow {
  return { rowId: `delivery-${crypto.randomUUID()}`, materialId: null, materialCode: '', materialName: '', unit: '',
    salesOrderId: null, orderNo: '', salesOrderDetailId: null, salesDeliveryPlanDetailId: null,
    deliveryQty: 0, unitPrice: '', ...deliveryAmounts(0, 0),
    warehouseId: '', allocations: [], shortageQty: '0', manualLot: false };
}
export function sourceOrderForm(rows: SourceOrderRow[], deliveryDt: string, rule?: SalesAmountRule, policy?: GridDecimalModuleRule): DeliveryForm {
  if (!rows.length) throw new Error('수주를 선택해 주세요.');
  const source = rows[0];
  const orderNos = [...new Set(rows.map((row) => row.orderNo))];
  return { ...emptyDelivery(deliveryDt), deliveryType: 'ORDER', customerId: source.customerId,
    customerCode: source.customerCode, customerName: source.customerName, salesOrderId: source.salesOrderId,
    orderNo: orderNos.join(', '), deliveryPlace: source.deliveryPlace ?? '', deliveryMethod: source.deliveryMethod ?? '',
    details: rows.map((row) => {
      const quantity = Number(row.remainingQty) > 0 ? row.remainingQty : typeof row.remainingQty === 'string' ? '0' : 0;
      return ({
      ...newDeliveryRow(), materialId: row.materialId, materialCode: row.materialCode, materialName: row.materialName,
      unit: row.unit, salesOrderId: row.salesOrderId, orderNo: row.orderNo, salesOrderDetailId: row.salesOrderDetailId,
      salesDeliveryPlanDetailId: row.salesDeliveryPlanDetailId, deliveryQty: quantity,
      unitPrice: row.unitPrice, taxType: row.taxType ?? 'TAXABLE', vatIncludedAt: row.vatIncludedAt ?? 'N',
      ...deliveryAmounts(quantity, row.unitPrice, undefined, rule, policy, deliveryTaxOf(row)),
    }); }) };
}
/** 그리드 셀 수정 한 건을 행의 수주 부가세 설정으로 다시 계산한 patch. 세액 직접 수정은 과세 행만 인정한다. */
export function recalculateDeliveryRow(row: DeliveryRow, change: { deliveryQty?: number | string; unitPrice?: number | string; vatAmt?: number | string },
  rule?: SalesAmountRule, policy?: GridDecimalModuleRule): Partial<DeliveryRow> {
  const tax = deliveryTaxOf(row);
  const qty = change.deliveryQty ?? row.deliveryQty;
  const price = change.unitPrice ?? row.unitPrice;
  const manual = change.vatAmt !== undefined && tax.taxType === 'TAXABLE';
  const amounts = deliveryAmounts(qty, price, manual ? change.vatAmt : undefined, rule, policy, tax);
  return { ...(change.deliveryQty !== undefined ? { deliveryQty: change.deliveryQty } : {}),
    ...(change.unitPrice !== undefined ? { unitPrice: change.unitPrice } : {}), ...amounts, vatManual: manual };
}
/**
 * 불러온 납품 행의 세액이 현재 수주 설정·수량·단가로 계산한 값과 다르면 사용자가 직접 입력한 값으로 보고 vatManual을 켠다.
 * 그래야 재저장할 때 저장된 세액이 서버에서 계산값으로 덮이지 않는다. 영세·면세는 항상 false.
 */
function loadedVatManual(row: ExactLoadedRow, rule?: SalesAmountRule, policy?: GridDecimalModuleRule): boolean {
  if (deliveryTaxOf(row).taxType !== 'TAXABLE') return false;
  try {
    const calculated = deliveryAmounts(row.deliveryQty, row.unitPrice, undefined, rule, policy, deliveryTaxOf(row));
    return compareGridExactDecimals(String(row.vatAmt), String(calculated.vatAmt)) !== 0;
  } catch {
    return true;
  }
}
type ExactLoadedRow = DeliveryItem['details'][number];
export function deliveryForm(item: DeliveryItem, rule?: SalesAmountRule, policy?: GridDecimalModuleRule): DeliveryForm {
  return { deliveryDt: item.deliveryDt, deliveryType: item.deliveryType, customerId: item.customerId,
    customerCode: item.customerCode ?? '', customerName: item.customerName ?? '', salesOrderId: item.salesOrderId,
    orderNo: item.orderNo ?? '', deliveryPlace: item.deliveryPlace ?? '', deliveryMethod: item.deliveryMethod ?? '',
    remark: item.remark ?? '', details: item.details.map((row) => ({
      ...row, ...rowStockFromDetail(row), rowId: `delivery-${row.salesDeliveryDetailId}`,
      vatManual: loadedVatManual(row, rule, policy),
    })) };
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isFinite(parsed.getTime()) && localDate(parsed) === value;
}
export function validateDelivery(form: DeliveryForm, policy?: GridDecimalModuleRule): string {
  if (!validDate(form.deliveryDt)) return '출하일자를 입력해 주세요.';
  if (!form.customerId || !Number.isSafeInteger(form.customerId)) return '거래처를 선택해 주세요.';
  if (form.deliveryType === 'ORDER' && !form.salesOrderId) return '수주를 선택해 주세요.';
  if (!form.details.length) return '품목 상세를 1건 이상 입력해 주세요.';
  if (form.deliveryPlace.length > 200 || form.deliveryMethod.length > 50 || form.remark.length > 500) return '입력 가능한 글자 수를 초과했습니다.';
  const planIds = new Set<number>();
  const numeric = (value: number) => Number.isFinite(value) && value >= 0 && value <= 9_999_999_999_999.99
    && Math.abs(value * 100 - Math.round(value * 100)) < 0.01;
  const contract = getDecimalColumnContract('sales.delivery');
  const quantityRule = policy && resolveDecimalColumn(contract.deliveryQty, policy);
  const priceRule = policy && resolveDecimalColumn(contract.unitPrice, policy);
  const amountRule = policy && ('places' in policy ? policy : policy.currency);
  const supplyRule = policy && resolveDecimalColumn(contract.supplyAmt, policy);
  const vatRule = policy && resolveDecimalColumn(contract.vatAmt, policy);
  const totalRule = policy && resolveDecimalColumn(contract.totalAmt, policy);
  const quantityNumeric = (value: number | string) => quantityRule ? isExactSalesPolicyNumber(String(value), quantityRule.places) : numeric(Number(value));
  const amountNumeric = (value: number | string, places?: number) => places !== undefined
    ? isExactSalesPolicyNumber(String(value), places) : numeric(Number(value));
  const priceNumeric = (value: number | string) => priceRule ? isExactSalesPolicyNumber(String(value), priceRule.places) : numeric(Number(value));
  for (const row of form.details) {
    if (!row.materialId || !Number.isSafeInteger(row.materialId)) return '모든 상세 행의 품목을 선택해 주세요.';
    if (!quantityNumeric(row.deliveryQty) || Number(row.deliveryQty) <= 0) return '출하수량의 자릿수와 범위를 확인해 주세요.';
    if (isBlankUnitPrice(row.unitPrice)) return '단가를 입력해 주세요.';
    if (!priceNumeric(row.unitPrice)) return '단가의 자릿수와 범위를 확인해 주세요.';
    if (!amountNumeric(row.vatAmt, vatRule?.places)) return 'VAT의 자릿수와 범위를 확인해 주세요.';
    if (!amountNumeric(row.supplyAmt, supplyRule?.places) || !amountNumeric(row.totalAmt, totalRule?.places)) return '계산된 금액이 허용 범위를 초과했습니다.';
    if (amountRule) {
      try {
        const amounts = deliveryAmounts(row.deliveryQty, row.unitPrice, row.vatAmt, amountRule, policy, deliveryTaxOf(row));
        if (compareGridExactDecimals(row.supplyAmt, amounts.supplyAmt) !== 0 || compareGridExactDecimals(row.totalAmt, amounts.totalAmt) !== 0) {
          return '현재 정책에 맞게 금액을 재계산해 주세요.';
        }
      } catch {
        return '계산된 금액이 허용 범위 또는 정밀도를 초과했습니다.';
      }
    }
    if (form.deliveryType === 'ORDER') {
      if (!(row.salesOrderId ?? form.salesOrderId) || !row.salesOrderDetailId || !row.salesDeliveryPlanDetailId) {
        return '출하계획 상세를 선택해 주세요.';
      }
      if (planIds.has(row.salesDeliveryPlanDetailId)) return '중복 출하계획 상세는 사용할 수 없습니다.';
      planIds.add(row.salesDeliveryPlanDetailId);
    }
  }
  return '';
}
/**
 * 재고 연동 저장 옵션. linked=false(연동 이전 납품·생략)이면 창고·LOT·동의 값을 보내지 않는다.
 * allowPending은 부족·미배정 행을 재고 미처리로 저장하는 데 사용자가 동의했을 때만 true다.
 */
export type DeliveryStockSaveOptions = { linked: boolean; allowPending?: boolean };
export function setDeliveryDisplayRowNumbers(payload: DeliveryPayload, activeRows: DeliveryRow[], visibleRows: DeliveryRow[]) {
  const rowNumbers = new Map(visibleRows.map((row, index) => [row.rowId, index + 1]));
  payload.details.forEach((detail, index) => {
    detail.displayRowNumber = rowNumbers.get(activeRows[index].rowId) ?? 0;
  });
}
export function buildDeliveryPayload(form: DeliveryForm, decimalPolicy?: GridDecimalModuleRule,
  stock: DeliveryStockSaveOptions = { linked: false }): DeliveryPayload {
  // 이미 재고 미처리인 행은 일반 저장에서 계속 미처리로 둔다(재고 처리는 별도 경로). 그래서 동의 값을 함께 보낸다.
  const keepsPending = form.details.some((row) => row.stockStatus === 'PENDING');
  return { ...(decimalPolicy ? { decimalPolicy, decimalColumns: getDecimalColumnContract('sales.delivery') } : {}), deliveryDt: form.deliveryDt, deliveryType: form.deliveryType, customerId: Number(form.customerId),
    salesOrderId: form.deliveryType === 'ORDER' ? form.salesOrderId : null,
    deliveryPlace: form.deliveryPlace.trim(), deliveryMethod: form.deliveryMethod.trim(), remark: form.remark.trim(),
    ...(stock.linked ? { allowStockPending: Boolean(stock.allowPending) || keepsPending } : {}),
    details: form.details.map((row) => {
      // 빈 단가가 조용히 0으로 저장되지 않도록 방어한다(저장 전 validateDelivery가 먼저 막는다).
      if (isBlankUnitPrice(row.unitPrice)) throw new Error('단가를 입력해 주세요.');
      // 저장된 행만 상세 ID를 보내 서버가 제자리 갱신(바뀐 행만 재고 재반영)하게 한다. 화면에서 만든 행은 보내지 않는다.
      return { ...(row.salesDeliveryDetailId ? { salesDeliveryDetailId: row.salesDeliveryDetailId } : {}),
        materialId: Number(row.materialId),
    salesOrderId: form.deliveryType === 'ORDER' ? row.salesOrderId ?? form.salesOrderId : null,
      salesOrderDetailId: form.deliveryType === 'ORDER' ? row.salesOrderDetailId : null,
      salesDeliveryPlanDetailId: form.deliveryType === 'ORDER' ? row.salesDeliveryPlanDetailId : null,
      deliveryQty: row.deliveryQty, unitPrice: row.unitPrice,
      // 세액은 서버가 원천 수주 설정으로 계산한다. 사용자가 직접 수정한 행만 보낸다(서버는 이를 직접 입력으로 본다).
      ...(row.vatManual ? { vatAmt: row.vatAmt } : {}),
      ...(stock.linked ? deliveryStockPayload(row) : {}) }; }) };
}
/** 행의 창고·LOT. 미처리 행과 배정이 출하수량에 못 미치는 행은 LOT 없이(재고 미처리) 보낸다. */
function deliveryStockPayload(row: DeliveryRow) {
  const warehouseId = row.warehouseId ? Number(row.warehouseId) : null;
  const pending = row.stockStatus === 'PENDING' || !isFullyAllocated(row);
  return { warehouseId, lots: pending ? [] : toLotPayload(row.allocations) };
}
function requireItem(response: { item?: DeliveryItem | null }) {
  if (!response.item) throw new Error('출하 응답에 문서 정보가 없습니다.');
  return response.item;
}
export async function createDelivery(payload: DeliveryPayload) {
  return saveDelivery(() => apiPostWithExactDecimals<{ item?: DeliveryItem }>(PATH, payload, DELIVERY_DECIMAL_FIELDS));
}
export async function getDelivery(id: number) {
  return requireItem(await apiGetWithExactDecimals<{ item?: DeliveryItem }>(`${PATH}/${id}`, DELIVERY_DECIMAL_FIELDS));
}
export async function updateDelivery(id: number, payload: DeliveryPayload) {
  return saveDelivery(() => apiPutWithExactDecimals<{ item?: DeliveryItem }>(`${PATH}/${id}`, payload, DELIVERY_DECIMAL_FIELDS));
}
export class OverDeliveryConfirmationRequired extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OverDeliveryConfirmationRequired';
  }
}
/**
 * 서버가 잠근 뒤 재고가 부족하다고 판단했다(화면의 가용재고 확인 이후 다른 출고가 먼저 처리된 경우 등).
 * 입력은 그대로 두고 가용재고를 다시 불러와 사용자가 다시 저장하게 한다.
 */
export class StockShortageConflict extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StockShortageConflict';
  }
}
async function saveDelivery(request: () => Promise<{ item?: DeliveryItem }>) {
  try {
    return requireItem(await request());
  } catch (cause) {
    const prefix = '[OVER_DELIVERY_CONFIRM_REQUIRED]';
    if (cause instanceof ApiResponseError && cause.status === 409 && cause.message.startsWith(prefix)) {
      throw new OverDeliveryConfirmationRequired(cause.message.slice(prefix.length).trim());
    }
    const stockPrefix = '[STOCK_PENDING_CONFIRM_REQUIRED]';
    if (cause instanceof ApiResponseError && cause.status === 409 && cause.message.startsWith(stockPrefix)) {
      throw new StockShortageConflict(cause.message.slice(stockPrefix.length).trim());
    }
    throw cause;
  }
}
/** 재고 미처리 상세에 창고·LOT를 배정해 오늘 날짜로 출고한다. 명세서·매출마감 이후에도 허용된다. */
export async function processDeliveryStock(id: number, payload: DeliveryStockProcessPayload) {
  return saveDelivery(() => apiPostWithExactDecimals<{ item?: DeliveryItem }>(`${PATH}/${id}/stock-process`, payload, DELIVERY_DECIMAL_FIELDS));
}
export async function deleteDelivery(id: number) {
  await apiDelete(`${PATH}/${id}`);
}
export async function searchSourceOrders(filters: SourceOrderSearchFilters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value.trim()) params.set(key, value.trim());
  });
  const response = await apiGetWithExactDecimals<{ items?: SourceOrderRow[] }>(
    `${PATH}/source-orders?${params}`, ['orderQty', 'shippedQty', 'plannedQty', 'deliveredQty', 'remainingQty', 'unitPrice'],
  );
  if (!Array.isArray(response.items)) throw new Error('수주 목록 응답을 확인해 주세요.');
  return response.items;
}
export function defaultDeliveryFilters(date = new Date()): DeliveryFilters {
  return { deliveryDtFrom: localDate(new Date(date.getFullYear(), date.getMonth(), 1)),
    deliveryDtTo: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 0)), keyword: '', deliveryType: '',
    customerKeyword: '', materialKeyword: '', deliveryNo: '', stockStatus: '' };
}
export function validDeliveryPeriod(filters: Pick<DeliveryFilters, 'deliveryDtFrom' | 'deliveryDtTo'>) {
  return validDate(filters.deliveryDtFrom) && validDate(filters.deliveryDtTo) && filters.deliveryDtFrom <= filters.deliveryDtTo;
}
export function restoreDeliveryFilters(value: unknown, fallback: DeliveryFilters): DeliveryFilters {
  if (!value || typeof value !== 'object') return fallback;
  const candidate = value as Record<string, unknown>;
  if (!Object.keys(fallback).every((key) => typeof candidate[key] === 'string')) return fallback;
  const filters = candidate as DeliveryFilters;
  return validDeliveryPeriod(filters) && ['', 'DIRECT', 'ORDER'].includes(filters.deliveryType)
    && ['', 'PENDING', 'APPLIED'].includes(filters.stockStatus) ? filters : fallback;
}
export async function getDeliveryStatus(filters: DeliveryFilters): Promise<DeliveryStatusRow[]> {
  if (!validDeliveryPeriod(filters)) throw new Error('출하일 기간의 시작일과 종료일을 확인해 주세요.');
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value.trim()) params.set(key, value.trim()); });
  const response = await apiGetWithExactDecimals<{ items?: DeliveryStatusRow[] }>(`${PATH}/status?${params}`, DELIVERY_DECIMAL_FIELDS);
  if (!Array.isArray(response.items)) throw new Error('출하현황 응답을 확인해 주세요.');
  return response.items;
}

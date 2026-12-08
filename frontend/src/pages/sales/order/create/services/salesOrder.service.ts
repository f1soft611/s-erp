import {
  apiDelete,
  apiGetWithExactDecimals,
  apiPostWithExactDecimals,
  apiPutWithExactDecimals,
} from '../../../../../shared/services/apiClient';
import type {
  SalesOrderCreateInput,
  SalesOrderCreatePayload,
  SalesOrderCreateResponse,
  SalesOrderCreated,
  SalesOrderForm,
  SalesOrderItem,
  SalesOrderResponse,
  SalesOrderValidationErrors,
} from '../types/salesOrder.types';
import { calculateExactSalesAmounts, isExactSalesPolicyNumber, isSalesTaxable, SALES_TAX_TYPES, type SalesTaxType } from '../data/salesOrderAmounts';
import { compareGridExactDecimals } from '../../../../../shared/components/f1-grid/utils/gridExactDecimal';
import type { SalesOrderDecimalValue } from '../data/salesOrderDetail';
import type { GridDecimalModuleRule } from '../../../../../shared/services/gridDecimalPolicy.service';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../shared/services/decimalColumnContract';

const SALES_ORDER_PATH = '/api/v1/sales/orders';
const ORDER_DECIMAL_FIELDS = ['orderQty', 'unitPrice', 'supplyAmt', 'vatAmt', 'totalAmt', 'shippedQty'] as const;

export type SalesUnitPrice = {
  unitPrice: number | string;
  currency?: string | null;
  foreignUnitPrice?: number | string | null;
  taxType?: string | null;
  vatIncludedAt?: string | null;
};

const MAX_NUMERIC_15_2 = 9_999_999_999_999.99;

export function validateSalesOrderInput(
  input: Pick<SalesOrderCreateInput, 'orderDt' | 'deliveryDt' | 'customerId' | 'salesDestinationId' | 'billingCustomerId' | 'details'>
    & Partial<Pick<SalesOrderCreateInput, 'taxType' | 'vatIncludedAt' | 'receiptMethod' | 'orderType'>>,
  policy?: GridDecimalModuleRule,
): SalesOrderValidationErrors {
  const errors: SalesOrderValidationErrors = { detailRows: {}, detailMessages: [] };
  const taxType: SalesTaxType = input.taxType ?? 'TAXABLE';
  const vatIncluded = (input.vatIncludedAt ?? 'N') === 'Y';
  if (!SALES_TAX_TYPES.includes(taxType)) {
    errors.vatIncludedAt = '부가세구분이 올바르지 않습니다.';
  } else if (vatIncluded && !isSalesTaxable(taxType)) {
    errors.vatIncludedAt = '영세·면세는 부가세 포함을 선택할 수 없습니다.';
  }
  const contract = getDecimalColumnContract('sales.order');
  const quantityRule = policy && resolveDecimalColumn(contract.orderQty, policy);
  const priceRule = policy && resolveDecimalColumn(contract.unitPrice, policy);
  const supplyRule = policy && resolveDecimalColumn(contract.supplyAmount, policy);
  const vatRule = policy && resolveDecimalColumn(contract.vatAmount, policy);
  const totalRule = policy && resolveDecimalColumn(contract.totalAmount, policy);
  const quantityValid = (value: SalesOrderDecimalValue) => quantityRule
    ? isExactSalesPolicyNumber(String(value), quantityRule.places) : isNumeric15_2(Number(value));
  const amountValid = (value: SalesOrderDecimalValue, places?: number) => places !== undefined
    ? isExactSalesPolicyNumber(String(value), places) : isNumeric15_2(Number(value));
  const priceValid = (value: SalesOrderDecimalValue) => priceRule
    ? isExactSalesPolicyNumber(String(value), priceRule.places) : isNumeric15_2(Number(value));

  if (!input.receiptMethod?.trim()) {
    errors.receiptMethod = '접수방법을 선택해 주세요.';
  }
  if (!input.orderType?.trim()) {
    errors.orderType = '수주구분을 선택해 주세요.';
  }
  if (!input.orderDt.trim()) {
    errors.orderDt = '수주일자를 입력해 주세요.';
  }
  if (!input.deliveryDt?.trim()) {
    errors.deliveryDt = '납기일자를 입력해 주세요.';
  }
  if (
    input.customerId == null ||
    !Number.isSafeInteger(input.customerId) ||
    input.customerId < 1
  ) {
    errors.customerId = '거래처를 선택해 주세요.';
  }
  if (!Number.isSafeInteger(input.salesDestinationId) || (input.salesDestinationId ?? 0) < 1) {
    errors.salesDestinationId = '납품처를 선택해 주세요.';
  }
  if (!Number.isSafeInteger(input.billingCustomerId) || (input.billingCustomerId ?? 0) < 1) {
    errors.billingCustomerId = '매출처를 선택해 주세요.';
  }
  if (input.details.length === 0) {
    errors.details = '품목 상세를 1건 이상 입력해 주세요.';
  }

  for (const row of input.details) {
    const messages: string[] = [];
    if (
      row.materialId == null ||
      !Number.isSafeInteger(row.materialId) ||
      row.materialId < 1
    ) {
      messages.push('품목을 선택해 주세요.');
    }
    if (!quantityValid(row.orderQty) || Number(row.orderQty) <= 0) {
      messages.push('주문수량은 0보다 큰 유효한 값이어야 합니다.');
    }
    if (!priceValid(row.unitPrice) || Number(row.unitPrice) < 0) {
      messages.push('단가는 0 이상의 유효한 값이어야 합니다.');
    }
    if (!amountValid(row.vatAmount, vatRule?.places) || Number(row.vatAmount) < 0) {
      messages.push('부가세는 0 이상의 유효한 값이어야 합니다.');
    }
    if (
      !amountValid(row.supplyAmount, supplyRule?.places) ||
      !amountValid(row.totalAmount, totalRule?.places)
    ) {
      messages.push('계산된 금액이 허용 범위를 초과했습니다.');
    }
    if (!errors.vatIncludedAt && supplyRule && totalRule && vatRule && quantityValid(row.orderQty) && priceValid(row.unitPrice) && amountValid(row.vatAmount, vatRule?.places)) {
      try {
        const expected = calculateExactSalesAmounts(String(row.orderQty), String(row.unitPrice), supplyRule,
          { supplyAmount: supplyRule, vatAmount: vatRule, totalAmount: totalRule }, taxType, vatIncluded,
          String(row.vatAmount));
        if (!isSalesTaxable(taxType) && Number(row.vatAmount) !== 0) {
          messages.push('영세·면세는 부가세를 입력할 수 없습니다.');
        }
        if (compareGridExactDecimals(row.supplyAmount, expected.supplyAmount) !== 0 ||
          compareGridExactDecimals(row.totalAmount, expected.totalAmount) !== 0) {
          messages.push('현재 정책에 맞게 금액을 재계산해 주세요.');
        }
      } catch {
        messages.push('계산된 금액이 허용 범위 또는 정밀도를 초과했습니다.');
      }
    }
    if (messages.length > 0) {
      errors.detailRows[row.rowId] = messages.join(' ');
      messages.forEach((message) => {
        if (!errors.detailMessages.includes(message)) {
          errors.detailMessages.push(message);
        }
      });
    }
  }

  return errors;
}

export function buildSalesOrderCreatePayload(
  input: SalesOrderCreateInput,
  decimalPolicy?: GridDecimalModuleRule,
): SalesOrderCreatePayload {
  if (input.customerId == null) {
    throw new Error('거래처를 선택해 주세요.');
  }
  if (input.salesDestinationId == null) throw new Error('납품처를 선택해 주세요.');
  if (input.billingCustomerId == null) throw new Error('매출처를 선택해 주세요.');
  const details = input.details.map((row) => {
    if (row.materialId == null) {
      throw new Error('모든 상세 행의 품목을 선택해 주세요.');
    }
    return {
      materialId: row.materialId,
      orderQty: row.orderQty,
      unitPrice: row.unitPrice,
      vatAmt: row.vatAmount,
      deliveryDt: row.deliveryDt || null,
    };
  });

  return {
    ...(decimalPolicy ? { decimalPolicy, decimalColumns: getDecimalColumnContract('sales.order') } : {}),
    orderDt: input.orderDt,
    customerId: input.customerId,
    salesDestinationId: input.salesDestinationId,
    billingCustomerId: input.billingCustomerId,
    quotNo: toNullableText(input.quotNo),
    deliveryDt: input.deliveryDt || null,
    deliveryPlace: toNullableText(input.deliveryPlace),
    deliveryMethod: toNullableText(input.deliveryMethod),
    receiptMethod: toNullableText(input.receiptMethod),
    orderType: toNullableText(input.orderType),
    taxType: input.taxType ?? 'TAXABLE',
    vatIncludedAt: input.vatIncludedAt ?? 'N',
    remark: toNullableText(input.remark),
    details,
  };
}

export async function createSalesOrder(
  payload: SalesOrderCreatePayload,
): Promise<SalesOrderCreated> {
  const response = await apiPostWithExactDecimals<SalesOrderCreateResponse>(
    SALES_ORDER_PATH,
    payload,
    ORDER_DECIMAL_FIELDS,
  );
  if (response.item == null) {
    throw new Error('수주 저장 응답에 생성된 주문이 없습니다.');
  }
  return response.item;
}

export async function getSalesOrder(salesOrderId: number): Promise<SalesOrderItem> {
  const response = await apiGetWithExactDecimals<SalesOrderResponse>(
    `${SALES_ORDER_PATH}/${salesOrderId}`,
    ORDER_DECIMAL_FIELDS,
  );
  if (response.item == null) {
    throw new Error('수주 조회 응답에 수주 정보가 없습니다.');
  }
  return response.item;
}

export async function updateSalesOrder(
  salesOrderId: number,
  payload: SalesOrderCreatePayload,
): Promise<SalesOrderItem> {
  const response = await apiPutWithExactDecimals<SalesOrderResponse>(
    `${SALES_ORDER_PATH}/${salesOrderId}`,
    payload,
    ORDER_DECIMAL_FIELDS,
  );
  if (response.item == null) {
    throw new Error('수주 수정 응답에 수주 정보가 없습니다.');
  }
  return response.item;
}

/** 단가관리의 거래구분 매출 유효 단가. 없으면 null. 발주 fetchDefaultUnitPrice와 같은 방식. */
export async function fetchSalesUnitPrice(
  materialId: number,
  customerId: number,
  baseDt: string,
): Promise<SalesUnitPrice | null> {
  const query = new URLSearchParams({
    materialId: String(materialId),
    customerId: String(customerId),
    baseDt,
  });
  const result = await apiGetWithExactDecimals<{ item?: SalesUnitPrice | null }>(
    `${SALES_ORDER_PATH}/unit-price?${query}`,
    ['unitPrice', 'foreignUnitPrice'],
  );
  return result.item ?? null;
}

export async function deleteSalesOrder(salesOrderId: number): Promise<void> {
  await apiDelete<unknown>(`${SALES_ORDER_PATH}/${salesOrderId}`);
}

export function toSalesOrderForm(order: SalesOrderItem): SalesOrderForm {
  return {
    customer: {
      id: order.customerId,
      code: order.customerCode ?? '',
      name: order.customerName ?? '',
    },
    destination: order.salesDestinationId == null ? null : {
      id: order.salesDestinationId,
      code: order.destinationCode ?? '',
      name: order.destinationName ?? '',
    },
    billingCustomer: order.billingCustomerId == null ? null : {
      id: order.billingCustomerId,
      code: order.billingCustomerCode ?? '',
      name: order.billingCustomerName ?? '',
    },
    header: {
      orderDt: order.orderDt,
      quotNo: order.quotNo ?? '',
      deliveryDt: order.deliveryDt ?? '',
      deliveryPlace: order.deliveryPlace ?? '',
      deliveryMethod: order.deliveryMethod ?? '',
      receiptMethod: order.receiptMethod ?? '',
      orderType: order.orderType ?? '',
      taxType: order.taxType ?? 'TAXABLE',
      vatIncludedAt: order.vatIncludedAt === 'Y' ? 'Y' : 'N',
      remark: order.remark ?? '',
    },
    rows: order.details.map((detail) => ({
      rowId: `order-line-${detail.salesOrderDetailId}`,
      materialId: detail.materialId,
      materialCode: detail.materialCode ?? '',
      materialName: detail.materialName ?? '',
      orderQty: detail.orderQty,
      unitPrice: detail.unitPrice,
      supplyAmount: detail.supplyAmt,
      vatAmount: detail.vatAmt ?? 0,
      totalAmount: detail.totalAmt,
      deliveryDt: detail.deliveryDt ?? '',
      shippedQty: detail.shippedQty ?? 0,
      lineStatus: detail.lineStatus ?? '',
    })),
  };
}

function isNumeric15_2(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= MAX_NUMERIC_15_2;
}

function toNullableText(value: string | null): string | null {
  const normalized = value?.trim() ?? '';
  return normalized || null;
}

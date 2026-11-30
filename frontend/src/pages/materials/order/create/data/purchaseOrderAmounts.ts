import {
  addSalesOrderAmounts,
  calculateSalesOrderAmounts,
  multiplySalesOrderAmount,
  roundSalesOrderAmount,
  type SalesAmountRule,
} from '../../../../sales/order/create/data/salesOrderAmounts';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../shared/services/decimalColumnContract';
import type { GridDecimalModuleRule } from '../../../../../shared/services/gridDecimalPolicy.service';
import type { PurchaseOrderTaxType } from '../types/purchaseOrder.types';

export type PurchaseOrderAmounts = {
  supplyAmt: number;
  vatAmt: number;
  totalAmt: number;
};

/** 금액 컬럼별 정책·계약 규칙. 공급가·세액·합계는 구매자재 계약의 currency 컬럼을 따른다. */
export type PurchaseAmountRules = { supplyAmt: SalesAmountRule; vatAmt: SalesAmountRule; totalAmt: SalesAmountRule };

/** 모듈 정책과 계약 문서(materials.order·arrival·receipt)로 금액 규칙을 만든다. 정책이 없으면 undefined. */
export function resolvePurchaseAmountRules(
  policy: GridDecimalModuleRule | undefined,
  document: 'materials.order' | 'materials.arrival' | 'materials.receipt',
): PurchaseAmountRules | undefined {
  if (!policy) return undefined;
  const contract = getDecimalColumnContract(document);
  return {
    supplyAmt: resolveDecimalColumn(contract.supplyAmt, policy),
    vatAmt: resolveDecimalColumn(contract.vatAmt, policy),
    totalAmt: resolveDecimalColumn(contract.totalAmt, policy),
  };
}

const ZERO: PurchaseOrderAmounts = { supplyAmt: 0, vatAmt: 0, totalAmt: 0 };

/** 영세·면세는 부가세가 없으므로 포함 여부와 세액 입력을 쓰지 않는다. */
export function isTaxable(taxType: PurchaseOrderTaxType): boolean {
  return taxType === 'TAXABLE';
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * 발주 행 금액. 서버(PurchaseOrderAmountCalculator)와 같은 규칙이다.
 * 과세·미포함: 공급가 = 수량×단가, 세액 = 공급가×10%
 * 과세·포함: 공급가 = 수량×단가÷1.1, 세액 = 수량×단가 − 공급가
 * 영세·면세: 세액 0. vatOverride가 있으면 과세일 때 세액을 대체하고 합계를 다시 계산한다.
 * rules가 있으면 자릿수·반올림을 정책 규칙으로 계산한다. 정책이 아직 없는 때만 규칙 없이 호출한다(소수 2자리).
 */
export function calculateOrderAmounts(
  qty: unknown,
  unitPrice: unknown,
  taxType: PurchaseOrderTaxType,
  vatIncluded: boolean,
  vatOverride: number | null = null,
  rules?: PurchaseAmountRules,
): PurchaseOrderAmounts {
  const quantity = toNumber(qty);
  const price = toNumber(unitPrice);
  if (quantity === null || price === null || quantity < 0 || price < 0) return { ...ZERO };

  if (rules) return calculateByRules(quantity, price, taxType, vatIncluded, vatOverride, rules);
  const gross = calculateSalesOrderAmounts(quantity, price).supplyAmount;
  if (!isTaxable(taxType)) {
    return { supplyAmt: gross, vatAmt: 0, totalAmt: gross };
  }
  let supplyAmt = gross;
  let vatAmt: number;
  if (vatIncluded) {
    supplyAmt = roundSalesOrderAmount(gross / 1.1);
    vatAmt = roundSalesOrderAmount(gross - supplyAmt);
  } else {
    vatAmt = roundSalesOrderAmount(supplyAmt / 10);
  }
  if (vatOverride !== null && vatOverride >= 0) {
    vatAmt = roundSalesOrderAmount(vatOverride);
    return { supplyAmt, vatAmt, totalAmt: roundSalesOrderAmount(supplyAmt + vatAmt) };
  }
  const totalAmt = vatIncluded ? gross : roundSalesOrderAmount(supplyAmt + vatAmt);
  return { supplyAmt, vatAmt, totalAmt };
}

function calculateByRules(
  quantity: number,
  price: number,
  taxType: PurchaseOrderTaxType,
  vatIncluded: boolean,
  vatOverride: number | null,
  rules: PurchaseAmountRules,
): PurchaseOrderAmounts {
  const gross = multiplySalesOrderAmount(quantity, price, rules.totalAmt, '금액');
  if (!isTaxable(taxType)) {
    return { supplyAmt: roundSalesOrderAmount(gross, '공급가', rules.supplyAmt), vatAmt: roundSalesOrderAmount(0, '세액', rules.vatAmt), totalAmt: gross };
  }
  const supplyAmt = vatIncluded
    ? roundSalesOrderAmount(gross / 1.1, '공급가', rules.supplyAmt)
    : roundSalesOrderAmount(gross, '공급가', rules.supplyAmt);
  let vatAmt = vatIncluded
    ? roundSalesOrderAmount(gross - supplyAmt, '세액', rules.vatAmt)
    : multiplySalesOrderAmount(supplyAmt, 0.1, rules.vatAmt, '세액');
  if (vatOverride !== null && vatOverride >= 0) {
    vatAmt = roundSalesOrderAmount(vatOverride, '세액', rules.vatAmt);
    return { supplyAmt, vatAmt, totalAmt: addSalesOrderAmounts(supplyAmt, vatAmt, rules.totalAmt, '합계') };
  }
  const totalAmt = vatIncluded ? gross : addSalesOrderAmounts(supplyAmt, vatAmt, rules.totalAmt, '합계');
  return { supplyAmt, vatAmt, totalAmt };
}

export function sumOrderAmounts(rows: PurchaseOrderAmounts[], rules?: PurchaseAmountRules): PurchaseOrderAmounts {
  if (rules) {
    const sum = (field: keyof PurchaseOrderAmounts) =>
      rows.reduce((total, row) => addSalesOrderAmounts(total, row[field], rules[field], '합계'), 0);
    return { supplyAmt: sum('supplyAmt'), vatAmt: sum('vatAmt'), totalAmt: sum('totalAmt') };
  }
  const cents = rows.reduce(
    (sum, row) => ({
      supplyAmt: sum.supplyAmt + Math.round(row.supplyAmt * 100),
      vatAmt: sum.vatAmt + Math.round(row.vatAmt * 100),
      totalAmt: sum.totalAmt + Math.round(row.totalAmt * 100),
    }),
    { supplyAmt: 0, vatAmt: 0, totalAmt: 0 },
  );
  return {
    supplyAmt: cents.supplyAmt / 100,
    vatAmt: cents.vatAmt / 100,
    totalAmt: cents.totalAmt / 100,
  };
}

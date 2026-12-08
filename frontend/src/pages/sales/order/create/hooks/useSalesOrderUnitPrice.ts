import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { F1GridRef } from '../../../../../shared/components/f1-grid';
import { normalizeDateInput } from '../../../../../shared/components/f1-grid/editing/dateInput';
import type { MasterPickerOption } from '../../../../../shared/components/master-picker/masterPicker.types';
import type { GridDecimalModuleRule } from '../../../../../shared/services/gridDecimalPolicy.service';
import { isSalesTaxable, type SalesAmountRule, type SalesTaxType } from '../data/salesOrderAmounts';
import { recalculateSalesOrderRow, type SalesOrderDetailRow } from '../data/salesOrderDetail';
import {
  CUSTOMER_CHANGED_PRICE_MESSAGE,
  FOREIGN_UNIT_PRICE_MESSAGE,
  UNIT_PRICE_LOOKUP_FAILED_MESSAGE,
  lookupSalesUnitPrices,
  resolveHeaderTaxDefaults,
  type SalesUnitPriceOutcome,
} from '../data/salesOrderUnitPrice';
import { fetchSalesUnitPrice } from '../services/salesOrder.service';

export const PRICE_SKIPPED_NO_DATE_MESSAGE = '수주일자가 없어 매출단가를 불러오지 못했습니다. 단가를 직접 입력해 주세요';

type Args = {
  gridRef: RefObject<F1GridRef<SalesOrderDetailRow> | null>;
  gridRows: SalesOrderDetailRow[];
  orderDate: string;
  customer: MasterPickerOption | null;
  taxType: SalesTaxType;
  vatIncludedAt: 'Y' | 'N';
  /** 불러온 수주가 바뀌면 진행 중인 조회 결과를 버린다. */
  orderKey: number | null;
  amountRule?: SalesAmountRule;
  policy?: GridDecimalModuleRule;
  /** 재계산된 행으로 그리드를 갱신한다(forceDirty: 값이 바뀐 경우 상세 변경으로 표시). */
  commitRecalculatedRows: (rows: SalesOrderDetailRow[], forceDirty?: boolean) => void;
  onHeaderTaxChange: (taxType: SalesTaxType, vatIncludedAt: 'Y' | 'N') => void;
  setError: (message: string) => void;
  showWarning: (message: string) => void;
};

/** 수주 매출단가 자동 채움(품목 추가·거래처 변경). 늦게 도착한 응답은 토큰이 다르면 적용하지 않는다. */
export function useSalesOrderUnitPrice({
  gridRef, gridRows, orderDate, customer, taxType, vatIncludedAt, orderKey, amountRule, policy,
  commitRecalculatedRows, onHeaderTaxChange, setError, showWarning,
}: Args) {
  const [priceBusy, setPriceBusy] = useState(false);
  const tokenRef = useRef(0);

  useEffect(() => () => { tokenRef.current += 1; }, [orderKey]);

  const runPriceBusy = useCallback(async (task: (isCurrent: () => boolean) => Promise<void>) => {
    tokenRef.current += 1;
    const token = tokenRef.current;
    setPriceBusy(true);
    try {
      await task(() => tokenRef.current === token);
    } finally {
      setPriceBusy(false);
    }
  }, []);

  const applyUnitPrices = useCallback((
    outcomes: Map<string, SalesUnitPriceOutcome>,
    adoptHeaderFromRowId: string | null,
  ) => {
    const rows = gridRef.current?.getActiveRows() ?? gridRows;
    let nextTaxType = taxType;
    let nextVatIncludedAt = vatIncludedAt;
    const adopted = adoptHeaderFromRowId ? outcomes.get(adoptHeaderFromRowId) : undefined;
    if (adopted?.status === 'found') {
      const defaults = resolveHeaderTaxDefaults(adopted.price);
      nextTaxType = defaults.taxType;
      nextVatIncludedAt = defaults.vatIncludedAt;
    }
    const taxChanged = nextTaxType !== taxType || nextVatIncludedAt !== vatIncludedAt;
    const included = isSalesTaxable(nextTaxType) && nextVatIncludedAt === 'Y';
    let priceChanged = false;
    try {
      const nextRows = rows.map((row) => {
        const outcome = outcomes.get(row.rowId);
        const priced = outcome?.status === 'found' && Number(outcome.price.unitPrice) !== Number(row.unitPrice)
          ? { ...row, unitPrice: outcome.price.unitPrice } : row;
        if (priced !== row) priceChanged = true;
        return priced !== row || taxChanged
          ? recalculateSalesOrderRow(priced, nextTaxType, included, amountRule, policy) : row;
      });
      if (taxChanged) onHeaderTaxChange(nextTaxType, nextVatIncludedAt);
      if (priceChanged || taxChanged) commitRecalculatedRows(nextRows, priceChanged);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '금액을 다시 계산할 수 없습니다.');
    }
  }, [amountRule, commitRecalculatedRows, gridRef, gridRows, onHeaderTaxChange, policy, setError, taxType, vatIncludedAt]);

  /** 품목을 고른 행의 단가를 수주일자 기준으로 조회해 채운다. replacingMaterial: 이미 품목이 있던 행의 교체. */
  const fillUnitPriceForMaterial = useCallback((
    rowId: string,
    materialId: number,
    options: { replacingMaterial?: boolean } = {},
  ) => {
    if (!customer) return;
    const baseDt = normalizeDateInput(orderDate);
    if (!baseDt) {
      showWarning(PRICE_SKIPPED_NO_DATE_MESSAGE);
      return;
    }
    void runPriceBusy(async (isCurrent) => {
      const outcomes = await lookupSalesUnitPrices([{ rowId, materialId }], customer.id, baseDt, fetchSalesUnitPrice);
      if (!isCurrent()) return;
      const outcome = outcomes.get(rowId);
      if (outcome?.status === 'foreign') showWarning(FOREIGN_UNIT_PRICE_MESSAGE);
      else if (outcome?.status === 'error') showWarning(UNIT_PRICE_LOOKUP_FAILED_MESSAGE);
      // 추가 전 품목 행이 하나도 없던 경우에만 첫 단가의 부가세 설정이 헤더 기본값을 정한다.
      const otherMaterials = (gridRef.current?.getActiveRows() ?? [])
        .some((row) => row.rowId !== rowId && row.materialId != null);
      applyUnitPrices(outcomes, otherMaterials || options.replacingMaterial ? null : rowId);
    });
  }, [applyUnitPrices, customer, gridRef, orderDate, runPriceBusy, showWarning]);

  /** 거래처가 바뀌면 품목이 있는 모든 행의 단가를 새 거래처 기준으로 다시 조회한다. */
  const refreshUnitPricesForCustomer = useCallback((nextCustomer: MasterPickerOption) => {
    const targets = (gridRef.current?.getActiveRows() ?? [])
      .filter((row): row is SalesOrderDetailRow & { materialId: number } => row.materialId != null)
      .map((row) => ({ rowId: row.rowId, materialId: row.materialId }));
    if (targets.length === 0) return;
    const baseDt = normalizeDateInput(orderDate);
    if (!baseDt) {
      showWarning(PRICE_SKIPPED_NO_DATE_MESSAGE);
      return;
    }
    void runPriceBusy(async (isCurrent) => {
      const outcomes = await lookupSalesUnitPrices(targets, nextCustomer.id, baseDt, fetchSalesUnitPrice);
      if (!isCurrent()) return;
      applyUnitPrices(outcomes, null);
      const values = Array.from(outcomes.values());
      const messages = [CUSTOMER_CHANGED_PRICE_MESSAGE];
      if (values.some((outcome) => outcome.status === 'foreign')) messages.push(FOREIGN_UNIT_PRICE_MESSAGE);
      if (values.some((outcome) => outcome.status === 'error')) messages.push(UNIT_PRICE_LOOKUP_FAILED_MESSAGE);
      showWarning(messages.join('. '));
    });
  }, [applyUnitPrices, gridRef, orderDate, runPriceBusy, showWarning]);

  return { priceBusy, fillUnitPriceForMaterial, refreshUnitPricesForCustomer };
}

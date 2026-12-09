import { useMemo, type RefObject } from 'react';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridRef,
} from '../../../../../shared/components/f1-grid';
import {
  createSalesOrderDetailColumns,
  createSalesOrderDetailRow,
  duplicateSalesOrderDetailRow,
  type OpenMaterialPicker,
  type SalesOrderDetailRow,
} from '../data/salesOrderDetail';
import type { SalesOrderCodeOption } from '../../services/salesOrderCommonCode.service';
import type { SalesTaxType } from '../data/salesOrderAmounts';
import { usePolicyDecimalRule } from '../../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';

type Props = {
  gridRef: RefObject<F1GridRef<SalesOrderDetailRow> | null>;
  rows: SalesOrderDetailRow[];
  onChangesChange: (changes: F1GridChanges<SalesOrderDetailRow>) => void;
  onSelectionChange: (rowIds: (string | number)[]) => void;
  onOpenMaterialPicker: OpenMaterialPicker;
  deliveryDate: string;
  progressStatusOptions: SalesOrderCodeOption[];
  onCalculationError: (error: Error) => void;
  disabled?: boolean;
  taxType?: SalesTaxType;
  vatIncluded?: boolean;
};

export function SalesOrderDetailGrid({
  gridRef,
  rows,
  onChangesChange,
  onSelectionChange,
  onOpenMaterialPicker,
  deliveryDate,
  progressStatusOptions,
  onCalculationError,
  disabled = false,
  taxType = 'TAXABLE',
  vatIncluded = false,
}: Props) {
  const policy = usePolicyDecimalRule();
  const amountRule = policy && ('places' in policy ? policy : policy.currency);
  const columns = useMemo(
    () =>
      createSalesOrderDetailColumns(
        onOpenMaterialPicker,
        disabled,
        progressStatusOptions,
        onCalculationError,
        amountRule,
        policy,
        taxType,
        vatIncluded,
      ),
    [amountRule, disabled, onCalculationError, onOpenMaterialPicker, policy, progressStatusOptions, taxType, vatIncluded],
  );

  return (
    <F1Grid
      ref={gridRef}
      ariaLabel="수주 상세 목록"
      storageKey="sales-order-create-detail-grid-v1"
      rows={rows}
      columns={columns}
      features={[{ ftype: 'summary', dock: 'bottom' }]}
      rowKey="rowId"
      createRow={() => createSalesOrderDetailRow(deliveryDate)}
      createDuplicate={duplicateSalesOrderDetailRow}
      onChangesChange={onChangesChange}
      onSelectionChange={onSelectionChange}
      showCheckbox
      multiSelect
      height="100%"
      minHeight={260}
      allowAddRowInContextMenu={!disabled}
      allowDuplicateRowInContextMenu={!disabled}
      allowDeleteRowInContextMenu={!disabled}
      disableContextMenu={disabled}
      canExportExcel={false}
    />
  );
}

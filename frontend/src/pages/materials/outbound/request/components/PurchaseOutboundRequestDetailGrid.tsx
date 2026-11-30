import { useMemo, type RefObject } from 'react';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridRef,
} from '../../../../../shared/components/f1-grid';
import {
  createPurchaseOutboundRequestDetailColumns,
  createPurchaseOutboundRequestDetailRow,
  duplicatePurchaseOutboundRequestDetailRow,
  type OpenMaterialPicker,
  type PurchaseOutboundRequestDetailRow,
} from '../data/purchaseOutboundRequestDetail';
import type { PurchaseOutboundSelectOption } from '../types/purchaseOutboundRequest.types';

type Props = {
  gridRef: RefObject<F1GridRef<PurchaseOutboundRequestDetailRow> | null>;
  rows: PurchaseOutboundRequestDetailRow[];
  useTypeOptions: PurchaseOutboundSelectOption[];
  warehouseOptions: PurchaseOutboundSelectOption[];
  onChangesChange: (changes: F1GridChanges<PurchaseOutboundRequestDetailRow>) => void;
  onSelectionChange: (rowIds: (string | number)[]) => void;
  onOpenMaterialPicker: OpenMaterialPicker;
  /** 선택한 행 중 출고되었거나 마감된 행이 있으면 행 삭제 메뉴를 막는다. */
  deleteMenuDisabled?: boolean;
  disabled?: boolean;
};

export function PurchaseOutboundRequestDetailGrid({
  gridRef,
  rows,
  useTypeOptions,
  warehouseOptions,
  onChangesChange,
  onSelectionChange,
  onOpenMaterialPicker,
  deleteMenuDisabled = false,
  disabled = false,
}: Props) {
  const columns = useMemo(
    () => createPurchaseOutboundRequestDetailColumns(
      onOpenMaterialPicker, useTypeOptions, warehouseOptions, disabled,
    ),
    [disabled, onOpenMaterialPicker, useTypeOptions, warehouseOptions],
  );

  return (
    <F1Grid
      ref={gridRef}
      ariaLabel="자재출고의뢰 상세 목록"
      storageKey="materials-outbound-request-create-detail-grid-v1"
      rows={rows}
      columns={columns}
      rowKey="rowId"
      createRow={createPurchaseOutboundRequestDetailRow}
      createDuplicate={duplicatePurchaseOutboundRequestDetailRow}
      onChangesChange={onChangesChange}
      onSelectionChange={onSelectionChange}
      showCheckbox
      height="100%"
      minHeight={260}
      allowAddRowInContextMenu={!disabled}
      allowDuplicateRowInContextMenu={!disabled}
      allowDeleteRowInContextMenu={!disabled}
      deleteMenuDisabled={deleteMenuDisabled}
      disableContextMenu={disabled}
      canExportExcel={false}
    />
  );
}

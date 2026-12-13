import { useMemo, type CSSProperties, type RefObject } from 'react';
import { F1Grid, getCellDisplayValue, type F1GridChanges, type F1GridColumn, type F1GridRef } from '../../../../../../shared/components/f1-grid';
import type { DeliveryRow } from '../types/salesDelivery.types';
import type { MasterPickerOption } from '../../../../../../shared/components/master-picker/masterPicker.types';
import { deliveryTaxLabel, deliveryTaxOf, newDeliveryRow, recalculateDeliveryRow } from '../services/salesDelivery.service';
import { usePolicyDecimalRule } from '../../../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { getDecimalColumnContract } from '../../../../../../shared/services/decimalColumnContract';
import { StockLotChip } from '../../../../../../shared/components/stock-pick';
import { formatStockQty, isPositiveStockQty } from '../../../../../../shared/components/stock-pick/stockDecimal';
import type { GridDecimalRule } from '../../../../../../shared/services/gridDecimalPolicy.service';
import type { SelectOption } from '../../../../../../shared/types/selectOption';
import type { DeliveryRowStock } from '../hooks/useDeliveryStockAllocation';

/** 재고 연동 납품의 창고·가용재고·LOT 배정 컬럼 설정. 연동 이전 납품이면 넘기지 않는다. */
export type DeliveryStockColumns = {
  entries: Record<string, DeliveryRowStock>;
  warehouseOptions: SelectOption[];
  /** 가용재고(참고용) 컬럼을 보일지(자세히보기는 숨긴다). */
  showAvailable: boolean;
  canEditWarehouse: (row: DeliveryRow) => boolean;
  /** 칩을 읽기 전용(LOT 내역 보기)으로 보일지. */
  chipReadOnly: (row: DeliveryRow) => boolean;
  onOpenLot: (row: DeliveryRow) => void;
  /** 재고 연계 수량(가용·부족)의 표시 규칙: 재고관리 소수점 정책(GRID_DECIMAL_STOCK). 출하수량은 영업 정책 그대로다. */
  decimalRule?: GridDecimalRule;
};

type Props = {
  rows: DeliveryRow[];
  gridRef: RefObject<F1GridRef<DeliveryRow> | null>;
  disabled: boolean;
  source: boolean;
  onChanges: (changes: F1GridChanges<DeliveryRow>) => void;
  onSelection: (ids: (string | number)[]) => void;
  onMaterial: (patch: (changes: Partial<DeliveryRow>) => void) => void;
  onCalculationError?: (error: Error) => void;
  stock?: DeliveryStockColumns;
  createRow?: () => DeliveryRow;
};

const WARNING_CELL: CSSProperties = { backgroundColor: 'rgba(211, 47, 47, 0.08)' };

export function DeliveryDetailGrid({ rows, gridRef, disabled, source, onChanges, onSelection, onMaterial, onCalculationError, stock, createRow }: Props) {
  const policy = usePolicyDecimalRule();
  const rule = policy && ('places' in policy ? policy : policy.currency);
  const columns = useMemo<F1GridColumn<DeliveryRow>[]>(() => {
    const contract = getDecimalColumnContract('sales.delivery');
    const columnOptions = (field: string) => {
      const { type, ...decimal } = contract[field];
      return { type, decimal };
    };
    const calculate = (row: DeliveryRow, change: { deliveryQty?: number | string; unitPrice?: number | string; vatAmt?: number | string }) => {
      try { return recalculateDeliveryRow(row, change, rule, policy); }
      catch (error) {
        if (!(error instanceof Error)) throw error;
        onCalculationError?.(error);
        return null;
      }
    };
    const base: F1GridColumn<DeliveryRow>[] = [
    { field: 'materialCode', headerName: '품목코드', type: 'code', width: 140, align: 'center', required: true,
      editable: !disabled && !source, onOpenCodePicker: (_row, patch) => { onMaterial(patch); return undefined; },
      onValueChange: (_row, value) => {
        const material = value as MasterPickerOption;
        if (!Number.isSafeInteger(material?.id) || material.id <= 0) return {};
        return { materialId: material.id, materialCode: material.code, materialName: material.name };
      },
      validate: (_value, row) => Number(row.materialId) > 0 || '품목을 선택해 주세요.' },
    { field: 'orderNo', headerName: '연결 수주번호', width: 140, align: 'center', editable: false },
    { field: 'materialName', headerName: '품목명', width: 180, align: 'left', editable: false },
    { field: 'unit', headerName: '단위', width: 80, align: 'center', editable: false },
    { field: 'deliveryQty', headerName: '출하수량', summaryType: 'sum', ...columnOptions('deliveryQty'), exactDecimal: Boolean(rule), width: 120, align: 'right',
      editable: !disabled, required: true, min: 0, validate: (value) => Number(value) > 0 || '수량은 0보다 커야 합니다.',
      onValueChange: (row, value) => {
        const quantity = rule && (typeof value === 'string' || value == null) ? String(value ?? '') : Number(value);
        const amounts = calculate(row, { deliveryQty: quantity });
        return amounts ? amounts : typeof quantity === 'string' ? { deliveryQty: quantity } : {};
      } },
    { field: 'unitPrice', headerName: '단가', ...columnOptions('unitPrice'), exactDecimal: Boolean(rule), width: 120, align: 'right', min: 0,
      editable: !disabled, required: true,
      // 공통 숫자 서식은 빈 값(''·null)을 0으로 바꿔 보이므로, 비어 있으면 빈 칸으로 두고 입력한 0은 정책 서식으로 보인다.
      renderCell: ({ value, column }) => (value == null || String(value).trim() === '' ? '' : getCellDisplayValue(column, value, !disabled)),
      onValueChange: (row, value) => {
        // 비운 셀은 0으로 바꾸지 않고 빈 값으로 둔다(금액만 0으로 계산, 저장 시 입력 요구).
        const price = value == null || value === '' ? ''
          : rule && typeof value === 'string' ? value : Number(value);
        const amounts = calculate(row, { unitPrice: price });
        return amounts ? amounts : typeof price === 'string' ? { unitPrice: price } : {};
      } },
    { field: 'taxType', headerName: '부가세', width: 110, align: 'center', editable: false,
      renderCell: ({ row }) => deliveryTaxLabel(row.taxType, row.vatIncludedAt) },
    { field: 'supplyAmt', headerName: '공급가', summaryType: 'sum', ...columnOptions('supplyAmt'), exactDecimal: Boolean(rule), width: 130, align: 'right', editable: false },
    { field: 'vatAmt', headerName: 'VAT', summaryType: 'sum', ...columnOptions('vatAmt'), exactDecimal: Boolean(rule), width: 120, align: 'right', editable: (row) => !disabled && deliveryTaxOf(row).taxType === 'TAXABLE', min: 0,
      onValueChange: (row, value) => {
        const vat = rule && (typeof value === 'string' || value == null) ? String(value ?? '') : Number(value);
        return calculate(row, { vatAmt: vat }) ?? (typeof vat === 'string' ? { vatAmt: vat } : {});
      } },
    { field: 'totalAmt', headerName: '합계', summaryType: 'sum', ...columnOptions('totalAmt'), exactDecimal: Boolean(rule), width: 140, align: 'right', editable: false },
    ];
    if (!stock) return base;
    const { entries, warehouseOptions, showAvailable, canEditWarehouse, chipReadOnly, onOpenLot, decimalRule } = stock;
    const warehouseLabel = (row: DeliveryRow) => warehouseOptions.find((option) => option.value === row.warehouseId)?.label
      ?? row.warehouseName ?? '';
    const stockColumns: F1GridColumn<DeliveryRow>[] = [
      // 정렬: 출고창고는 가운데(품목코드·단위 열과 같은 관례), 가용재고는 수량 열 관례(오른쪽), LOT 배정 칩은 헤더·셀 모두 가운데.
      { field: 'warehouseId', headerName: '출고창고', type: 'select', options: warehouseOptions, width: 150, align: 'center',
        editable: canEditWarehouse,
        renderCell: ({ row }) => warehouseLabel(row) || '선택',
        // 이 행만 창고를 바꾸면 헤더 기본 창고를 바꿔도 따라가지 않는다. 창고가 바뀌면 페이지가 FEFO로 다시 배정한다.
        onValueChange: (row, value) => {
          const warehouseId = String(value ?? '');
          if (warehouseId === row.warehouseId) return { warehouseId };
          return { warehouseId, warehouseManual: true,
            warehouseName: warehouseOptions.find((option) => option.value === warehouseId)?.label ?? null };
        } },
      ...(showAvailable ? [{ field: 'availableQty' as const, headerName: '가용재고', width: 110, align: 'right' as const, editable: false,
        renderCell: ({ row }: { row: DeliveryRow }) => formatStockQty(entries[row.rowId]?.availableQty, decimalRule) }] : []),
      { field: 'stockLot', headerName: 'LOT 배정', width: 230, align: 'center', headerAlign: 'center', editable: false,
        renderCell: ({ row }) => {
          const entry = entries[row.rowId];
          if (!entry) return null;
          // 칩은 부족 여부를 수량 문자열로 판단하므로 서식(천 단위 구분) 없는 정확 소수를 넘긴다.
          return <StockLotChip allocations={entry.allocations} shortageQty={entry.shortageQty}
            status={row.stockStatus ?? 'APPLIED'} readOnly={chipReadOnly(row)} manual={entry.manualLot} decimalRule={decimalRule} onClick={() => onOpenLot(row)} />;
        } },
    ];
    // 재고가 부족한 행과 재고 미처리 행은 빨갛게 표시한다.
    const warn = ({ row }: { row: DeliveryRow }) => {
      const entry = entries[row.rowId];
      return row.stockStatus === 'PENDING' || (entry && isPositiveStockQty(entry.shortageQty)) ? WARNING_CELL : undefined;
    };
    // 컬럼 자체의 셀 스타일을 지우지 않고 그 위에 경고 배경을 얹는다.
    return [...base, ...stockColumns].map((column) => ({
      ...column,
      getCellStyle: (context: Parameters<NonNullable<typeof column.getCellStyle>>[0]) => {
        const own = column.getCellStyle?.(context);
        const tint = warn(context);
        return tint ? { ...own, ...tint } : own;
      },
    }));
  }, [disabled, source, onMaterial, rule, policy, onCalculationError, stock]);
  return <F1Grid ref={gridRef} ariaLabel="출하 상세 목록" rows={rows} columns={columns} rowKey="rowId"
    storageKey="sales-delivery-details-v1" createRow={createRow ?? newDeliveryRow} onChangesChange={onChanges}
    features={[{ ftype: 'summary', dock: 'bottom' }]}
    onSelectionChange={onSelection} showCheckbox height="100%" minHeight={260}
    // 재고 컬럼을 더해도 13열 남짓이라 가로 가상화가 필요 없다(가상화하면 화면 밖 LOT 칩이 그려지지 않는다).
    virtualizeColumns={false}
    allowAddRowInContextMenu={!disabled && !source} allowDuplicateRowInContextMenu={false}
    allowDeleteRowInContextMenu={!disabled} disableContextMenu={disabled} canExportExcel={false} />;
}

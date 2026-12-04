import { useMemo, type RefObject } from 'react';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridColumn,
  type F1GridRef,
  type F1GridRowId,
  type F1GridValidationError,
} from '../../../../../shared/components/f1-grid';
import { createLocationRow } from '../data/locationGridData';
import type { LocationRow } from '../types/location.types';

export type LocationGridProps = {
  rows: LocationRow[];
  columns: F1GridColumn<LocationRow>[];
  warehouseId: number | null;
  highlightKeyword?: string;
  canCreate: boolean;
  canUpdate: boolean;
  canExportExcel: boolean;
  loading: boolean;
  gridKey: number;
  gridRef: RefObject<F1GridRef<LocationRow> | null>;
  initialSelectedRowIds?: F1GridRowId[];
  onChangesChange: (changes: F1GridChanges<LocationRow>) => void;
  onSelectionChange: (rowIds: F1GridRowId[]) => void;
  onValidationErrors: (errors: F1GridValidationError[]) => void;
};

/** 창고의 Location 목록. 미지정 시스템 행은 읽기 전용이며 맨 위에 온다. */
export function LocationGrid({
  rows,
  columns,
  warehouseId,
  highlightKeyword,
  canCreate,
  canUpdate,
  canExportExcel,
  loading,
  gridKey,
  gridRef,
  initialSelectedRowIds,
  onChangesChange,
  onSelectionChange,
  onValidationErrors,
}: LocationGridProps) {
  const rowFormPlugin = useMemo(() => {
    if (!canCreate && !canUpdate) return { enabled: false };
    return {
      getTitle: ({ mode }: { mode: 'create' | 'edit' }) =>
        mode === 'create' ? 'Location 등록' : 'Location 수정',
      onBeforeApply: ({ mode, originalRow }: { mode: 'create' | 'edit'; originalRow?: LocationRow }) =>
        (mode === 'create' ? canCreate : canUpdate && originalRow?.systemAt !== 'Y'),
    };
  }, [canCreate, canUpdate]);

  return (
    <F1Grid
      key={gridKey}
      ref={gridRef}
      ariaLabel="Location 목록"
      storageKey="co-master-location-grid-v1"
      rows={rows}
      columns={columns}
      highlightKeyword={highlightKeyword}
      rowKey="locationId"
      rowFormPlugin={rowFormPlugin}
      createRow={warehouseId == null ? undefined : () => createLocationRow(warehouseId)}
      initialSelectedRowIds={initialSelectedRowIds}
      onChangesChange={onChangesChange}
      onSelectionChange={onSelectionChange}
      onValidationErrors={onValidationErrors}
      loading={loading}
      height="100%"
      showCheckbox={false}
      multiSelect={false}
      canExportExcel={canExportExcel}
      allowAddRowInContextMenu={canCreate && warehouseId != null}
      allowDuplicateRowInContextMenu={false}
      allowDeleteRowInContextMenu={false}
    />
  );
}

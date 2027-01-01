import { useMemo, useRef, useState, type RefObject } from 'react';
import { F1Grid, type F1GridChanges, type F1GridColumn, type F1GridRef } from '@f1soft/f1-grid';
import { DepartmentPickerDialog } from '../../../../../shared/components/department-picker';
import { EmployeePickerDialog } from '../../../../../shared/components/employee-picker';
import { toSheetColumns } from '../data/sheetColumns';
import { applyUser, labelKey, valueKey } from '../data/worksRows';
import type { WorksColumn, WorksGridRow } from '../types/works.types';

type Props = {
  appId: number;
  columns: WorksColumn[];
  rows: WorksGridRow[];
  gridRef: RefObject<F1GridRef<WorksGridRow> | null>;
  editable: boolean;
  loading: boolean;
  onChanges: (changes: F1GridChanges<WorksGridRow>) => void;
  /** 없으면 엑셀 내보내기를 보이지 않는다. */
  onExport?: (columns: F1GridColumn<WorksGridRow>[]) => void;
  storageKey?: string;
  ariaLabel?: string;
  arrangeColumns?: (columns: F1GridColumn<WorksGridRow>[]) => F1GridColumn<WorksGridRow>[];
};

type Picking = { column: WorksColumn; applyPatch: (patch: Record<string, unknown>) => void };

let seq = 0;
const newRowId = () => `new-${(seq += 1)}`;

/** 값만 복사한다. 행 ID·버전은 저장할 때 새로 정해진다. */
const copyRow = ({ rowId, updatedAt, ...values }: WorksGridRow): WorksGridRow => ({
  ...values,
  id: newRowId(),
});

export function SheetGrid({ appId, columns, rows, gridRef, editable, loading, onChanges, onExport, storageKey, ariaLabel = '업무 표', arrangeColumns }: Props) {
  const [picking, setPicking] = useState<Picking | null>(null);
  // 선택창 콜백이 최신 컬럼을 보도록 참조로 둔다(컬럼 정의가 다시 만들어지면 그리드 편집 상태가 흔들린다).
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const gridColumns = useMemo(() => {
    const base = [...toSheetColumns(columns, editable, (column, applyPatch) => setPicking({ column, applyPatch }))];
    return arrangeColumns ? arrangeColumns(base) : base;
  }, [columns, editable, arrangeColumns]);
  const close = () => setPicking(null);
  const patchDepartment = (value: { departmentId: number; departmentNm: string } | null) => {
    if (!picking) return;
    picking.applyPatch({
      [valueKey(picking.column.columnId)]: value?.departmentId ?? null,
      [labelKey(picking.column.columnId)]: value?.departmentNm ?? '',
    });
  };

  return (
    <>
      <F1Grid
        ref={gridRef}
        ariaLabel={ariaLabel}
        rows={rows}
        loading={loading}
        columns={gridColumns}
        rowKey="id"
        storageKey={storageKey ?? `works-sheet-${appId}-v1`}
        createRow={() => ({ id: newRowId() })}
        createDuplicate={copyRow}
        onChangesChange={onChanges}
        showCheckbox={editable}
        canExportExcel={onExport !== undefined}
        onExportExcel={(visible) => onExport?.(visible)}
        multiSelect
        virtualizeColumns={false}
        height="100%"
        minHeight={320}
        rowFormPlugin={{ enabled: false }}
        allowAddRowInContextMenu={editable}
        allowInsertRowInContextMenu={false}
        allowDuplicateRowInContextMenu={editable}
        allowDeleteRowInContextMenu={editable}
      />
      <EmployeePickerDialog
        open={picking?.column.type === 'USER'}
        onClose={close}
        onChange={(user) => picking?.applyPatch(applyUser(columnsRef.current, picking.column.columnId, user))}
        onClear={() => picking?.applyPatch(applyUser(columnsRef.current, picking.column.columnId, null))}
      />
      <DepartmentPickerDialog
        open={picking?.column.type === 'DEPARTMENT'}
        onClose={close}
        onChange={patchDepartment}
        onClear={() => patchDepartment(null)}
      />
    </>
  );
}

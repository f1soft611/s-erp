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
  onChanges: (changes: F1GridChanges<WorksGridRow>) => void;
};

type Picking = { column: WorksColumn; applyPatch: (patch: Record<string, unknown>) => void };

/** 모든 업무 표에 있는 기본 컬럼. 서버가 채우므로 입력하지 않는다. */
const SYSTEM_COLUMNS: F1GridColumn<WorksGridRow>[] = [
  { field: 'createdByName', headerName: '작성자', type: 'text', width: 110, align: 'center', editable: false },
  { field: 'createdAt', headerName: '작성일시', type: 'text', width: 140, align: 'center', editable: false },
];

let seq = 0;

export function SheetGrid({ appId, columns, rows, gridRef, editable, onChanges }: Props) {
  const [picking, setPicking] = useState<Picking | null>(null);
  // 선택창 콜백이 최신 컬럼을 보도록 참조로 둔다(컬럼 정의가 다시 만들어지면 그리드 편집 상태가 흔들린다).
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const gridColumns = useMemo(
    () => [...toSheetColumns(columns, editable, (column, applyPatch) => setPicking({ column, applyPatch })), ...SYSTEM_COLUMNS],
    [columns, editable],
  );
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
        ariaLabel="업무 표"
        rows={rows}
        columns={gridColumns}
        rowKey="id"
        storageKey={`works-sheet-${appId}-v1`}
        createRow={() => ({ id: `new-${(seq += 1)}` })}
        onChangesChange={onChanges}
        showCheckbox={editable}
        multiSelect
        virtualizeColumns={false}
        height="100%"
        minHeight={320}
        rowFormPlugin={{ enabled: false }}
        allowAddRowInContextMenu={editable}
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

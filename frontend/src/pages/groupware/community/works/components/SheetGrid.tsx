import { useMemo, useRef, useState, type RefObject } from 'react';
import HistoryIcon from '@mui/icons-material/History';
import { IconButton } from '@mui/material';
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
  onHistory: (rowId: number) => void;
  onExport: (columns: F1GridColumn<WorksGridRow>[]) => void;
};

type Picking = { column: WorksColumn; applyPatch: (patch: Record<string, unknown>) => void };

/** 모든 업무 표에 있는 기본 컬럼. 서버가 채우므로 입력하지 않는다. */
const SYSTEM_COLUMNS: F1GridColumn<WorksGridRow>[] = [
  { field: 'createdByName', headerName: '작성자', type: 'text', width: 110, align: 'center', editable: false },
  { field: 'createdAt', headerName: '작성일시', type: 'text', width: 140, align: 'center', editable: false },
];

const historyColumn = (open: (rowId: number) => void): F1GridColumn<WorksGridRow> => ({
  field: 'history',
  headerName: '이력',
  type: 'text',
  width: 60,
  align: 'center',
  editable: false,
  renderCell: ({ row }) =>
    row.rowId ? (
      <IconButton
        size="small"
        aria-label="변경 이력 보기"
        onClick={(event) => {
          event.stopPropagation();
          open(row.rowId as number);
        }}
      >
        <HistoryIcon fontSize="small" />
      </IconButton>
    ) : null,
});

let seq = 0;
const newRowId = () => `new-${(seq += 1)}`;

/** 값만 복사한다. 행 ID·버전·작성자·작성일시는 저장할 때 새로 정해진다. */
const copyRow = ({ rowId, updatedAt, createdByName, createdAt, ...values }: WorksGridRow): WorksGridRow => ({
  ...values,
  id: newRowId(),
});

export function SheetGrid({ appId, columns, rows, gridRef, editable, loading, onChanges, onHistory, onExport }: Props) {
  const [picking, setPicking] = useState<Picking | null>(null);
  // 선택창 콜백이 최신 컬럼을 보도록 참조로 둔다(컬럼 정의가 다시 만들어지면 그리드 편집 상태가 흔들린다).
  const columnsRef = useRef(columns);
  const historyRef = useRef(onHistory);
  historyRef.current = onHistory;
  columnsRef.current = columns;
  const gridColumns = useMemo(
    () => [...toSheetColumns(columns, editable, (column, applyPatch) => setPicking({ column, applyPatch })), ...SYSTEM_COLUMNS, historyColumn((rowId) => historyRef.current(rowId))],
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
        loading={loading}
        columns={gridColumns}
        rowKey="id"
        storageKey={`works-sheet-${appId}-v1`}
        createRow={() => ({ id: newRowId() })}
        createDuplicate={copyRow}
        onChangesChange={onChanges}
        showCheckbox={editable}
        canExportExcel
        onExportExcel={(visible) => onExport(visible.filter((column) => String(column.field) !== 'history'))}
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

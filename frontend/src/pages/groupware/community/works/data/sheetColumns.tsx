import type { F1GridColumn } from '@f1soft/f1-grid';
import type { WorksColumn, WorksGridRow } from '../types/works.types';
import { applyUser, labelKey, valueKey } from './worksRows';

export type CodePick = (column: WorksColumn, applyPatch: (patch: Record<string, unknown>) => void) => void;

const WIDTHS: Record<WorksColumn['type'], number> = { TEXT: 220, NUMBER: 120, PROGRESS: 160, DATE: 130, SELECT: 120, USER: 130, DEPARTMENT: 140 };
const TYPES = { TEXT: 'text', NUMBER: 'number', PROGRESS: 'progress', DATE: 'date', SELECT: 'select', USER: 'code', DEPARTMENT: 'code' } as const;

export function toSheetColumns(columns: WorksColumn[], editable: boolean, onPick: CodePick): F1GridColumn<WorksGridRow>[] {
  return columns.map((column): F1GridColumn<WorksGridRow> => {
    const code = column.type === 'USER' || column.type === 'DEPARTMENT';
    return {
      field: valueKey(column.columnId),
      headerName: column.name,
      type: TYPES[column.type],
      width: WIDTHS[column.type],
      editable,
      required: column.required,
      bulkEdit: editable && column.bulkEdit,
      ...(column.type === 'DATE' || column.type === 'SELECT' ? { align: 'center' as const } : {}),
      ...(column.type === 'SELECT'
        ? { options: column.options.map((option) => ({ label: option.name, value: option.id })) }
        : {}),
      ...(code
        ? {
            // 일괄 입력 창·정렬·필터에도 번호가 아니라 이름을 쓴다.
            getValue: (row: WorksGridRow) => String(row[labelKey(column.columnId)] ?? ''),
            renderCell: ({ row }: { row: WorksGridRow }) => String(row[labelKey(column.columnId)] ?? ''),
            // 값(번호)과 표시 이름이 따로라 붙여넣기는 받지 않고 선택창으로만 바꾼다.
            pasteable: false,
            onClear: () =>
              (column.type === 'USER'
                ? applyUser(columns, column.columnId, null)
                : { [valueKey(column.columnId)]: null, [labelKey(column.columnId)]: '' }) as Partial<WorksGridRow>,
            onOpenCodePicker: (_row: WorksGridRow, applyPatch: (changes: Partial<WorksGridRow>) => void) => {
              if (editable) onPick(column, applyPatch as (patch: Record<string, unknown>) => void);
              return undefined;
            },
          }
        : {}),
    };
  });
}

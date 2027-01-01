import type { F1GridChanges } from '@f1soft/f1-grid';
import type { WorksColumn, WorksGridRow, WorksRow, WorksRowBatch } from '../types/works.types';

export const valueKey = (columnId: number) => `c${columnId}`;
export const labelKey = (columnId: number) => `c${columnId}__label`;

export type PickedUser = { userId: number; userNm: string; departmentId: number | null; departmentNm: string };

export function toGridRows(items: WorksRow[]): WorksGridRow[] {
  return items.map(({ rowId, updatedAt, createdByName, createdAt, values, labels }) => {
    const row: WorksGridRow = { id: String(rowId), rowId, updatedAt, createdByName, createdAt, ...values };
    Object.entries(labels ?? {}).forEach(([key, label]) => {
      row[`${key}__label`] = label;
    });
    return row;
  });
}

/** 숫자는 자릿수를 잃지 않도록 문자열로 보낸다. 빈 값은 null. */
function toValues(row: WorksGridRow, columns: WorksColumn[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  columns.forEach((column) => {
    const key = valueKey(column.columnId);
    const value = row[key];
    if (value === undefined || value === null || value === '') values[key] = null;
    else values[key] = column.type === 'NUMBER' || column.type === 'PROGRESS' ? String(value) : value;
  });
  return values;
}

export function toBatch(changes: F1GridChanges<WorksGridRow>, columns: WorksColumn[]): WorksRowBatch {
  const stamp = (row: WorksGridRow) => ({ rowId: row.rowId as number, updatedAt: row.updatedAt as string });
  return {
    created: changes.insertedRows.map((row) => ({ values: toValues(row, columns) })),
    updated: changes.updatedRows.map((row) => ({ ...stamp(row), values: toValues(row, columns) })),
    deleted: changes.deletedRows.filter((row) => row.rowId !== undefined).map(stamp),
  };
}

/** 사용자 컬럼을 고르거나 비웠을 때의 행 변경분. 그 컬럼을 기준으로 하는 부서 컬럼도 함께 채운다. */
export function applyUser(columns: WorksColumn[], sourceColumnId: number, user: PickedUser | null): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    [valueKey(sourceColumnId)]: user ? user.userId : null,
    [labelKey(sourceColumnId)]: user ? user.userNm : '',
  };
  const firstUser = columns.find((column) => column.type === 'USER')?.columnId;
  columns
    .filter((column) => column.type === 'DEPARTMENT' && (column.autoFromColumnId ?? firstUser) === sourceColumnId)
    .forEach((column) => {
      patch[valueKey(column.columnId)] = user?.departmentId ?? null;
      patch[labelKey(column.columnId)] = user?.departmentId ? user.departmentNm : '';
    });
  return patch;
}

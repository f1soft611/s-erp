import type { F1GridChanges } from '../../../../shared/components/f1-grid';

/** 그리드의 기준 행에 추가·수정·삭제 변경을 반영한 현재 행 목록 */
export function resolveActiveRows<T extends { rowId: string }>(
  baseRows: T[],
  changes: F1GridChanges<T>,
): T[] {
  const deletedIds = new Set(changes.deletedRows.map((row) => row.rowId));
  const updatedById = new Map(changes.updatedRows.map((row) => [row.rowId, row]));
  return [
    ...baseRows
      .filter((row) => !deletedIds.has(row.rowId))
      .map((row) => updatedById.get(row.rowId) ?? row),
    ...changes.insertedRows.filter((row) => !deletedIds.has(row.rowId)),
  ];
}

export function hasGridChanges<T extends object>(changes: F1GridChanges<T>): boolean {
  return changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length > 0;
}

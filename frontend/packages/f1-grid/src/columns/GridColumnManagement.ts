import type { F1GridColumn } from '../types/grid.types.js';

export function getVisibleGridColumns<T extends object>(
  columns: F1GridColumn<T>[],
  hiddenFields: Set<string>,
): F1GridColumn<T>[] {
  return columns.filter((column) => !hiddenFields.has(String(column.field)));
}

export function canHideGridColumn<T extends object>(
  visibleColumns: F1GridColumn<T>[],
  column: F1GridColumn<T>,
): boolean {
  return visibleColumns.length > 1 && visibleColumns.includes(column);
}

/**
 * 저장된(또는 처음 그릴 때의) 순서로 컬럼을 정렬한다.
 * 순서에 없는 컬럼(나중에 추가된 컬럼, 저장된 배치 이후 새로 생긴 컬럼)은 맨 끝이 아니라
 * 정의상 바로 앞 컬럼 뒤에 넣는다. 앞 컬럼이 하나도 없으면 맨 앞에 둔다.
 * 예: 정의 [창고, Location, 제조일], 순서 [창고, 제조일] → [창고, Location, 제조일]
 */
export function reorderGridColumns<T extends object>(
  columns: F1GridColumn<T>[],
  order: string[],
): F1GridColumn<T>[] {
  const columnsByField = new Map(
    columns.map((column) => [String(column.field), column]),
  );
  const result = order
    .map((field) => columnsByField.get(field))
    .filter((column): column is F1GridColumn<T> => Boolean(column));
  const placed = new Set(result.map((column) => String(column.field)));
  columns.forEach((column, index) => {
    const field = String(column.field);
    if (placed.has(field)) return;
    let insertAt = 0;
    for (let previous = index - 1; previous >= 0; previous -= 1) {
      const position = result.findIndex(
        (candidate) => String(candidate.field) === String(columns[previous].field),
      );
      if (position >= 0) {
        insertAt = position + 1;
        break;
      }
    }
    result.splice(insertAt, 0, column);
    placed.add(field);
  });
  return result;
}

export function moveGridColumnOrder(
  order: string[],
  sourceField: string,
  targetField: string,
  position: 'before' | 'after' = 'before',
): string[] {
  if (sourceField === targetField) return order;
  const withoutSource = order.filter((field) => field !== sourceField);
  const targetIndex = withoutSource.indexOf(targetField);
  if (targetIndex < 0) return order;
  const insertIndex = position === 'after' ? targetIndex + 1 : targetIndex;
  return [
    ...withoutSource.slice(0, insertIndex),
    sourceField,
    ...withoutSource.slice(insertIndex),
  ];
}

export type F1GridColumnStorageState = {
  order?: string[];
  widths?: Record<string, number>;
  hidden?: string[];
  pinned?: Record<string, 'left' | 'right'>;
};

export function parseGridColumnStorageState(
  raw: string | null,
): F1GridColumnStorageState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as F1GridColumnStorageState;
    }
  } catch {
    // ignore malformed storage value
  }
  return null;
}

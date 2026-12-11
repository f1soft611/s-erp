import { useLayoutEffect, useRef, useState } from 'react';
import type { F1GridColumn } from '../types/grid.types';
import { getGridRowId } from '../utils/grid.utils';

const BATCH_SIZE = 80;
const CELL_PADDING = 16;

type Props<T extends object> = {
  columns: F1GridColumn<T>[];
  rows: T[];
  rowKey: keyof T;
  highlightKeyword?: string;
  onComplete: (widths: Record<string, number>) => void;
};

export function GridAutoFitMeasure<T extends object>({
  columns,
  rows,
  rowKey,
  highlightKeyword,
  onComplete,
}: Props<T>) {
  const [offset, setOffset] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const widthsRef = useRef<Record<string, number>>({});
  const onCompleteRef = useRef(onComplete);
  const total = rows.length * columns.length;
  const end = Math.min(offset + BATCH_SIZE, total);

  useLayoutEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useLayoutEffect(() => {
    const cells = containerRef.current?.querySelectorAll<HTMLElement>(
      '[data-f1-grid-autofit-cell]',
    );
    cells?.forEach((cell) => {
      const field = cell.dataset.f1GridAutofitCell;
      if (!field) return;
      widthsRef.current[field] = Math.max(
        widthsRef.current[field] ?? 0,
        Math.ceil(cell.getBoundingClientRect().width + CELL_PADDING),
      );
    });

    if (end === total) {
      onCompleteRef.current(widthsRef.current);
      return;
    }

    const timer = window.setTimeout(() => setOffset(end), 0);
    return () => window.clearTimeout(timer);
  }, [end, total]);

  const cells = [];
  for (let index = offset; index < end; index += 1) {
    const column = columns[index % columns.length];
    const rowIndex = Math.floor(index / columns.length);
    const row = rows[rowIndex];
    const value = column.getValue?.(row) ?? row[column.field];
    const context = {
      row,
      rowId: getGridRowId(row, rowKey),
      column,
      field: column.field,
      value,
      rowIndex,
      highlightKeyword: column.highlightSearch ? highlightKeyword : undefined,
    };
    const cellProps = column.getCellProps?.(context);
    cells.push(
      <div
        key={index}
        data-f1-grid-autofit-cell={String(column.field)}
        className={cellProps?.className}
        style={{
          ...column.getCellStyle?.(context),
          ...cellProps?.style,
          display: 'flex',
          alignItems: 'center',
          width: 'max-content',
          maxWidth: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {column.renderCell?.(context)}
      </div>,
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      inert
      style={{
        position: 'fixed',
        left: -100000,
        top: 0,
        width: 'max-content',
        height: 0,
        overflow: 'hidden',
        visibility: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {cells}
    </div>
  );
}

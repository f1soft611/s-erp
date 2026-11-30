import { describe, expect, it, vi } from 'vitest';
import {
  createGridRafScheduler,
  DEFAULT_GRID_ROW_OVERSCAN,
  getVirtualColumnIndexes,
  getVirtualRowWindow,
  isRowWindowStillCovering,
} from '../src/shared/components/f1-grid/core/GridVirtualization';
import {
  createGridCellRange,
  getGridCellRangeBounds,
} from '../src/shared/components/f1-grid/selection/GridSelection';

describe('F1Grid virtualization engine', () => {
  it('uses a default row overscan wide enough to hide blank areas while scrolling', () => {
    expect(DEFAULT_GRID_ROW_OVERSCAN).toBe(10);
  });

  it('keeps the window start stable between overscan-sized scroll steps so rendered rows keep their grid row', () => {
    const starts = new Set<number>();
    for (let scrollTop = 3_200; scrollTop < 3_200 + 32 * 9; scrollTop += 8) {
      starts.add(
        getVirtualRowWindow({ rowCount: 1_000, rowHeight: 32, scrollTop, viewportHeight: 320, overscan: 10 }).startIndex,
      );
    }
    expect(starts.size).toBeLessThanOrEqual(2);
  });

  it('honors a larger row overscan instead of clamping it to the default', () => {
    const window = getVirtualRowWindow({
      rowCount: 1_000,
      rowHeight: 32,
      scrollTop: 3_200,
      viewportHeight: 320,
      overscan: 20,
    });
    expect(window.startIndex).toBe(80);
    expect(window.endIndex).toBe(140);
  });

  it('skips row state updates until the viewport nears the rendered buffer edge', () => {
    const base = {
      renderedStartIndex: 90,
      renderedEndIndex: 130,
      rowCount: 1_000,
      rowHeight: 32,
      viewportHeight: 320,
      overscan: 10,
    };
    expect(isRowWindowStillCovering({ ...base, scrollTop: 3_200 })).toBe(true);
    expect(isRowWindowStillCovering({ ...base, scrollTop: 3_200 + 32 * 20 })).toBe(false);
    expect(isRowWindowStillCovering({ ...base, scrollTop: 3_200 - 32 * 10 })).toBe(false);
    expect(
      isRowWindowStillCovering({ ...base, renderedStartIndex: 0, scrollTop: 0 }),
    ).toBe(true);
  });

  it('calculates a fixed-height window without scanning 100,000 rows', () => {
    const window = getVirtualRowWindow({
      rowCount: 100_000,
      rowHeight: 32,
      scrollTop: 320_000,
      viewportHeight: 320,
      overscan: 4,
    });

    expect(window).toEqual({
      startIndex: 9_996,
      endIndex: 10_016,
      topPadding: 319_872,
      bottomPadding: 2_879_488,
    });
  });

  it('renders viewport columns plus overscan, pinned, and protected columns', () => {
    const indexes = getVirtualColumnIndexes({
      widths: [100, 100, 100, 100, 100, 100, 100, 100],
      scrollLeft: 300,
      viewportWidth: 250,
      overscan: 1,
      pinnedIndexes: [0, 7],
      protectedIndexes: [6],
    });

    expect(indexes).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('keeps the column window aligned when the scroll boundary lands exactly on a column edge', () => {
    const indexes = getVirtualColumnIndexes({
      widths: [40, 53, 66, 79, 92, 105],
      scrollLeft: 330,
      viewportWidth: 60,
      overscan: 1,
      pinnedIndexes: [0, 5],
      protectedIndexes: [4],
    });

    expect(indexes).toEqual([0, 3, 4, 5]);
  });

  it('reuses buffered columns until the actual viewport leaves the rendered window', () => {
    const options = {
      widths: Array.from({ length: 30 }, () => 100),
      viewportWidth: 300,
      overscan: 2,
      pinnedIndexes: [0, 29],
      protectedIndexes: [20],
    };
    const initial = getVirtualColumnIndexes({ ...options, scrollLeft: 0 });
    const previousIndexes = new Set(initial);

    expect(getVirtualColumnIndexes({
      ...options, scrollLeft: 120, previousIndexes,
    })).toEqual(initial);
    expect(getVirtualColumnIndexes({
      ...options, scrollLeft: 220, previousIndexes,
    })).toEqual(initial);

    const advanced = getVirtualColumnIndexes({
      ...options, scrollLeft: 450, previousIndexes,
    });
    expect(advanced).not.toEqual(initial);
    expect(advanced).toEqual(expect.arrayContaining([0, 4, 5, 6, 7, 20, 29]));
    const reversed = getVirtualColumnIndexes({
      ...options, scrollLeft: 0, previousIndexes: new Set(advanced),
    });
    expect(reversed).toEqual(initial);
  });

  it('does not reuse a buffered window that lacks a newly protected column', () => {
    const options = {
      widths: Array.from({ length: 30 }, () => 100),
      viewportWidth: 300,
      overscan: 2,
    };
    const initial = getVirtualColumnIndexes({ ...options, scrollLeft: 0 });
    const next = getVirtualColumnIndexes({
      ...options, scrollLeft: 120, previousIndexes: new Set(initial),
      protectedIndexes: [25],
    });
    expect(next).toContain(25);
    expect(next).toEqual(expect.arrayContaining([1, 2, 3, 4]));
  });

  it('coalesces repeated viewport updates into one animation frame using the latest value', () => {
    let frameCallback: FrameRequestCallback | undefined;
    const requestFrame = vi.fn((callback: FrameRequestCallback) => {
      frameCallback = callback;
      return 7;
    });
    const cancelFrame = vi.fn();
    const onFlush = vi.fn();
    const scheduler = createGridRafScheduler(
      onFlush,
      requestFrame,
      cancelFrame,
    );

    scheduler.schedule({ scrollTop: 32, scrollLeft: 10 });
    scheduler.schedule({ scrollTop: 96, scrollLeft: 40 });

    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(onFlush).not.toHaveBeenCalled();

    frameCallback?.(16);

    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush).toHaveBeenCalledWith({ scrollTop: 96, scrollLeft: 40 });

    scheduler.cancel();
    expect(cancelFrame).not.toHaveBeenCalled();
  });

  it('resolves an anchor/focus selection into numeric bounds once per range change', () => {
    const range = createGridCellRange(
      { rowId: 'row-8', columnIndex: 7 },
      { rowId: 'row-3', columnIndex: 2 },
    );
    const rowIndexById = new Map([
      ['row-3', 3],
      ['row-8', 8],
    ]);

    expect(getGridCellRangeBounds(range, rowIndexById)).toEqual({
      minRowIndex: 3,
      maxRowIndex: 8,
      minColumnIndex: 2,
      maxColumnIndex: 7,
    });
  });
});

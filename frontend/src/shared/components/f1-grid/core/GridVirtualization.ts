export const DEFAULT_GRID_ROW_OVERSCAN = 10;
export const DEFAULT_GRID_COLUMN_OVERSCAN = 3;
export const MAX_GRID_ROW_OVERSCAN = 60;

export function normalizeGridRowOverscan(overscan: number | undefined): number {
  if (overscan === undefined || !Number.isFinite(overscan)) {
    return DEFAULT_GRID_ROW_OVERSCAN;
  }
  return Math.max(2, Math.min(MAX_GRID_ROW_OVERSCAN, Math.floor(overscan)));
}

export type GridViewportMetrics = {
  scrollTop: number;
  scrollLeft: number;
  viewportHeight: number;
  viewportWidth: number;
  verticalScrollbarWidth: number;
};

export type GridRowWindow = {
  startIndex: number;
  endIndex: number;
  topPadding: number;
  bottomPadding: number;
};

export function getVirtualRowWindow({
  rowCount,
  rowHeight,
  scrollTop,
  viewportHeight,
  overscan,
}: {
  rowCount: number;
  rowHeight: number;
  scrollTop: number;
  viewportHeight: number;
  overscan: number;
}): GridRowWindow {
  const normalizedRowCount = Math.max(0, Math.floor(rowCount));
  const normalizedRowHeight = Math.max(1, rowHeight);
  const normalizedOverscan = normalizeGridRowOverscan(overscan);
  const normalizedScrollTop = Math.max(0, scrollTop);
  const normalizedViewportHeight = Math.max(0, viewportHeight);
  // 창 시작/끝을 overscan 단위로 정렬한다. 시작 인덱스가 행마다 바뀌면 모든 행의
  // renderIndex(grid row)가 달라져 memo된 행·셀이 전부 다시 렌더되므로,
  // 시작 인덱스는 overscan 행 스크롤마다 한 번만 바뀌게 한다.
  const startIndex = Math.max(
    0,
    Math.floor(
      Math.max(
        0,
        Math.floor(normalizedScrollTop / normalizedRowHeight) -
          normalizedOverscan,
      ) / normalizedOverscan,
    ) * normalizedOverscan,
  );
  const endIndex = Math.min(
    normalizedRowCount,
    Math.ceil(
      (Math.ceil(
        (normalizedScrollTop + normalizedViewportHeight) / normalizedRowHeight,
      ) +
        normalizedOverscan) /
        normalizedOverscan,
    ) * normalizedOverscan,
  );

  return {
    startIndex,
    endIndex,
    topPadding: startIndex * normalizedRowHeight,
    bottomPadding:
      Math.max(0, normalizedRowCount - endIndex) * normalizedRowHeight,
  };
}

/**
 * 고정 행 높이 모드에서 현재 렌더된 행 범위가 뷰포트를 충분히 덮고 있으면
 * 세로 스크롤 위치만으로 React 상태를 갱신하지 않도록 판단한다.
 * 버퍼를 끝까지 소진하기 전(overscan 절반 지점)에 미리 갱신해 빈 영역을 막는다.
 */
export function isRowWindowStillCovering({
  renderedStartIndex,
  renderedEndIndex,
  rowCount,
  rowHeight,
  scrollTop,
  viewportHeight,
  overscan,
}: {
  renderedStartIndex: number;
  renderedEndIndex: number;
  rowCount: number;
  rowHeight: number;
  scrollTop: number;
  viewportHeight: number;
  overscan: number;
}): boolean {
  const height = Math.max(1, rowHeight);
  const margin = Math.max(1, Math.floor(normalizeGridRowOverscan(overscan) / 2));
  const top = Math.max(0, scrollTop);
  const firstVisible = Math.floor(top / height);
  const lastVisible = Math.ceil((top + viewportHeight) / height);
  const coversTop =
    renderedStartIndex === 0 || firstVisible - margin >= renderedStartIndex;
  const coversBottom =
    renderedEndIndex >= rowCount || lastVisible + margin <= renderedEndIndex;
  return coversTop && coversBottom;
}

export function getVirtualColumnIndexes({
  widths,
  scrollLeft,
  viewportWidth,
  overscan,
  pinnedIndexes = [],
  protectedIndexes = [],
  previousIndexes,
}: {
  widths: number[];
  scrollLeft: number;
  viewportWidth: number;
  overscan: number;
  pinnedIndexes?: number[];
  protectedIndexes?: number[];
  previousIndexes?: ReadonlySet<number>;
}): number[] {
  if (widths.length === 0) return [];

  const normalizedScrollLeft = Math.max(0, scrollLeft);
  const viewportEnd = normalizedScrollLeft + Math.max(0, viewportWidth);
  const normalizedOverscan = Math.max(0, Math.floor(overscan));
  let currentLeft = 0;
  let firstVisible = widths.length - 1;
  let lastVisible = 0;
  let foundVisible = false;

  widths.forEach((rawWidth, index) => {
    const width = Math.max(0, rawWidth);
    const right = currentLeft + width;
    if (right >= normalizedScrollLeft && currentLeft <= viewportEnd) {
      if (!foundVisible) firstVisible = index;
      lastVisible = index;
      foundVisible = true;
    }
    currentLeft = right;
  });

  if (!foundVisible) {
    const lastIndex = widths.length - 1;
    firstVisible = lastIndex;
    lastVisible = lastIndex;
  }

  const indexes = new Set<number>();

  for (let index = firstVisible; index <= lastVisible; index += 1) {
    indexes.add(index);
  }
  [...pinnedIndexes, ...protectedIndexes].forEach((index) => {
    if (index >= 0 && index < widths.length) indexes.add(index);
  });

  // Keep the overscan buffer until the viewport actually needs an unmounted column.
  if (
    previousIndexes &&
    Array.from(indexes).every((index) => previousIndexes.has(index))
  ) {
    return Array.from(previousIndexes).sort((left, right) => left - right);
  }

  const startIndex = Math.max(0, firstVisible - normalizedOverscan);
  const endIndex = Math.min(
    widths.length - 1,
    lastVisible + normalizedOverscan,
  );
  for (let index = startIndex; index <= endIndex; index += 1) {
    indexes.add(index);
  }

  return Array.from(indexes).sort((left, right) => left - right);
}

export function createGridRafScheduler<T>(
  onFlush: (value: T) => void,
  requestFrame: (
    callback: FrameRequestCallback,
  ) => number = window.requestAnimationFrame.bind(window),
  cancelFrame: (handle: number) => void = window.cancelAnimationFrame.bind(
    window,
  ),
) {
  let frameHandle: number | undefined;
  let latestValue: T | undefined;

  return {
    schedule(value: T) {
      latestValue = value;
      if (frameHandle !== undefined) return;

      frameHandle = requestFrame(() => {
        frameHandle = undefined;
        if (latestValue !== undefined) onFlush(latestValue);
      });
    },
    cancel() {
      if (frameHandle !== undefined) {
        cancelFrame(frameHandle);
        frameHandle = undefined;
      }
      latestValue = undefined;
    },
  };
}

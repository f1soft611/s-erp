import { useLayoutEffect, type RefObject } from 'react';

/**
 * 타임라인을 처음 보여줄 때(기간이 바뀔 때 포함) 오늘 열이 고정 열 바로 옆에 오도록 가로 스크롤한다.
 * 오늘이 조회 기간 밖이면 맨 앞에 둔다.
 */
export function useScrollToToday(ref: RefObject<HTMLElement | null>, today: string, deps: ReadonlyArray<unknown>, stickyWidth = 140) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const column = box.querySelector<HTMLElement>(`thead th[data-date="${today}"]`);
    box.scrollLeft = column ? Math.max(0, column.offsetLeft - stickyWidth) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, ...deps]);
}

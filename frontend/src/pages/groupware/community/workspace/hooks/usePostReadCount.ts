import { useEffect, useState } from 'react';
import { markPostRead } from '../services/workspace.service';

/** 글이 화면에 이만큼 머물면 읽은 것으로 본다. */
const DWELL_MS = 1000;

/**
 * 피드 카드와 상세가 함께 쓴다. 화면 위쪽 3/4 안에 1초 머문 글을 읽음으로 남기고 읽은 사람 수를 받는다.
 * 남기지 못하면(테이블 적용 전 등) 숫자를 보여 주지 않는다.
 */
export function usePostReadCount(postId: string) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [read, setRead] = useState<{ postId: string; count: number } | null>(null);
  const done = read?.postId === postId;

  useEffect(() => {
    if (!node || done || typeof IntersectionObserver === 'undefined') return undefined;
    let timer: number | undefined;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (!entries.some((entry) => entry.isIntersecting)) return;
        timer = window.setTimeout(() => {
          markPostRead(postId)
            .then((count) => {
              if (active) setRead({ postId, count });
            })
            .catch(() => undefined);
        }, DWELL_MS);
      },
      // 긴 글도 잡히도록 비율이 아니라 윗부분이 화면에 들어왔는지를 본다.
      { rootMargin: '0px 0px -25% 0px' },
    );
    observer.observe(node);
    return () => {
      active = false;
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [node, done, postId]);

  return { ref: setNode, readCount: done ? read.count : null };
}

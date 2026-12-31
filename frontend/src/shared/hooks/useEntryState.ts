import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation } from 'react-router-dom';
import { getStoredAuth } from '../services/authService';
import { entryStore } from './entryMemoryStore';

/**
 * 방문 기록(location.key) 단위의 메모리 보관함. 뒤로·앞으로 가기로 같은 기록에 돌아오면 화면을 되살린다.
 * 메뉴로 새로 들어오면 키가 달라 처음 상태이고, 새로고침하면 사라진다.
 */
export function entryMemory(entryKey: string): Map<string, unknown> {
  // 로그인 사용자가 바뀌면 앞 사용자의 화면을 보여 주지 않는다.
  const auth = getStoredAuth();
  return entryStore(JSON.stringify([auth?.tenantCode, auth?.userId, entryKey]));
}

/** 방문 기록에 남는 useState. */
export function useEntryState<T>(name: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const { key } = useLocation();
  const [value, setValue] = useState<T>(() => {
    const memory = entryMemory(key);
    return memory.has(name) ? (memory.get(name) as T) : initial;
  });
  useEffect(() => {
    entryMemory(key).set(name, value);
  }, [key, name, value]);
  return [value, setValue];
}

/**
 * ref를 붙인 요소나 그 바깥 영역의 스크롤 위치를 방문 기록에 남긴다.
 * ready(내용이 그려짐)가 되면 한 번 되돌린다.
 */
export function useEntryScroll<E extends Element>(name: string, ready: boolean) {
  const { key } = useLocation();
  const ref = useRef<E>(null);
  const [saved] = useState(() => entryMemory(key).get(name) as { depth: number; top: number } | undefined);
  const restored = useRef(false);

  useEffect(() => {
    const remember = (event: Event) => {
      const node = ref.current;
      const target = event.target === document ? document.scrollingElement : event.target;
      if (!node || !(target instanceof Element) || !target.contains(node)) return;
      // 어느 영역이 스크롤되는지는 화면 폭마다 달라, ref에서 몇 단계 바깥인지를 함께 남긴다.
      let depth = 0;
      for (let current: Element | null = node; current && current !== target; current = current.parentElement) depth += 1;
      entryMemory(key).set(name, { depth, top: target.scrollTop });
    };
    document.addEventListener('scroll', remember, true);
    return () => document.removeEventListener('scroll', remember, true);
  }, [key, name]);

  useLayoutEffect(() => {
    if (!ready || restored.current || !ref.current) return;
    restored.current = true;
    if (!saved) return;
    let target: Element | null = ref.current;
    for (let step = 0; step < saved.depth && target; step += 1) target = target.parentElement;
    if (target) target.scrollTop = saved.top;
  }, [ready, saved]);

  return ref;
}

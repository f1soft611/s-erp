import { useCallback, useRef, useState } from 'react';

type History = { stack: string[]; index: number };

/**
 * 탐색기의 뒤로/앞으로 이동 기록. 폴더 코드 목록과 현재 위치만 관리하고, 실제 폴더 전환은 호출한 쪽이 한다.
 * back/forward는 이동할 폴더 코드를 돌려주며(없으면 null) 새 기록을 쌓지 않는다.
 */
export function useArchiveFolderHistory(initialFolderCode: string) {
  const historyRef = useRef<History>({ stack: [initialFolderCode], index: 0 });
  const [, setVersion] = useState(0);

  const commit = useCallback((next: History) => {
    historyRef.current = next;
    setVersion((value) => value + 1);
  }, []);

  const push = useCallback(
    (folderCode: string) => {
      const { stack, index } = historyRef.current;
      if (stack[index] === folderCode) return;
      commit({ stack: [...stack.slice(0, index + 1), folderCode], index: index + 1 });
    },
    [commit],
  );

  const back = useCallback((): string | null => {
    const { stack, index } = historyRef.current;
    if (index <= 0) return null;
    commit({ stack, index: index - 1 });
    return stack[index - 1];
  }, [commit]);

  const forward = useCallback((): string | null => {
    const { stack, index } = historyRef.current;
    if (index >= stack.length - 1) return null;
    commit({ stack, index: index + 1 });
    return stack[index + 1];
  }, [commit]);

  const { stack, index } = historyRef.current;
  return {
    canGoBack: index > 0,
    canGoForward: index < stack.length - 1,
    push,
    back,
    forward,
  };
}

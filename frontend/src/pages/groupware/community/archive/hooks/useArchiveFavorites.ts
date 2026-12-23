import { useCallback, useState } from 'react';
import { getStoredAuth } from '../../../../../shared/services/authService';
import type { ArchiveId } from '../types/archive.types';

const storageKey = () => `archive-favorites:${getStoredAuth()?.userId ?? ''}`;

function read(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey()) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * 자료실 즐겨찾기 파일을 사용자별로 브라우저에 기억한다(보기 방식 기억과 같은 방식).
 * 저장소를 쓸 수 없어도 현재 화면에서는 동작한다.
 */
export function useArchiveFavorites() {
  const [ids, setIds] = useState<string[]>(read);
  const isFavorite = useCallback((id: ArchiveId) => ids.includes(String(id)), [ids]);
  const toggleFavorite = useCallback((id: ArchiveId) => {
    setIds((prev) => {
      const key = String(id);
      const next = prev.includes(key) ? prev.filter((v) => v !== key) : [...prev, key];
      try {
        localStorage.setItem(storageKey(), JSON.stringify(next));
      } catch {
        // 저장 실패는 무시한다.
      }
      return next;
    });
  }, []);
  return { isFavorite, toggleFavorite };
}

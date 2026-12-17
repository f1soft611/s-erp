import { usePersistedViewMode } from '../../../../../shared/components/view-mode/viewModeStorage';
import type { ArchiveViewMode } from '../types/archive.types';

const SCOPE = 'groupware-archive';

/**
 * 자료실 보기 방식(자세히/아이콘)을 사용자별로 기억한다. 공통 저장 유틸의 보기 타입을 그대로 쓰기 위해
 * 자세히=`list`, 아이콘=`file`로 매핑한다(공통 `CommonViewMode`는 건드리지 않는다).
 */
export function useArchiveViewMode() {
  const [stored, setStored] = usePersistedViewMode(SCOPE, 'list', ['list', 'file']);
  const viewMode: ArchiveViewMode = stored === 'file' ? 'icons' : 'details';
  const setViewMode = (next: ArchiveViewMode) => setStored(next === 'icons' ? 'file' : 'list');
  return [viewMode, setViewMode] as const;
}

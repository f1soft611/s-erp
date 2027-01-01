import type { CommonViewMode } from '../../../../../shared/components/view-mode/commonViewTypes';
import type { WorkspaceRoom } from '../types/workspace.types';

/** 칸반은 상태가, 표는 항목이, 간트는 시작일·종료일 지정이 있어야 볼 수 있다. */
export function isViewAvailable(room: WorkspaceRoom | null, view: CommonViewMode): boolean {
  if (view === 'kanban') return (room?.columns.length ?? 0) > 0;
  if (view === 'grid') return (room?.fields?.length ?? 0) > 0;
  if (view === 'gantt') return Boolean(room?.startFieldKey && room?.endFieldKey);
  return true;
}

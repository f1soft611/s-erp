import type { WorkspaceLevel } from '../types/workspace.types';

const LEVEL_RANK: Record<WorkspaceLevel, number> = { read: 1, write: 2, admin: 3 };

/** 방 권한 수준은 서버가 판정해 `room.myLevel`로 준다. 여기서는 필요한 수준 이상인지만 비교한다. */
export function can(level: WorkspaceLevel | null | undefined, need: WorkspaceLevel): boolean {
  return level != null && LEVEL_RANK[level] >= LEVEL_RANK[need];
}

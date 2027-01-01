import { useCallback, useEffect, useState } from 'react';
import { listFieldGroups, loadGroupPrefs, saveGroupPrefs } from '../services/workspace.service';
import type { KanbanGroupPrefs, WorkspaceFieldGroup, WorkspaceRoom } from '../types/workspace.types';

const GROUPABLE = ['SELECT', 'USER', 'DEPARTMENT'];

/** 칸의 ID 는 `<항목 키>:<값>`. 미지정은 값이 빈 문자열이다. 사용자별 색·접기의 저장 키로도 쓴다. */
export const groupColumnId = (fieldKey: string, value: unknown) =>
  `${fieldKey}:${value === null || value === undefined ? '' : String(value)}`;

export const groupValueOf = (columnId: string) => columnId.slice(columnId.indexOf(':') + 1);

/** 칸반의 묶음 기준(상태 또는 항목)과 항목별 칸. 선택은 사용자·방별로 이 브라우저에 기억한다. */
export function useKanbanGroups(userId: string, room: WorkspaceRoom | null) {
  const roomId = room?.id ?? null;
  const [prefs, setPrefs] = useState<KanbanGroupPrefs>(() => loadGroupPrefs(userId, roomId));
  const [prefsRoomId, setPrefsRoomId] = useState(roomId);
  if (prefsRoomId !== roomId) {
    setPrefsRoomId(roomId);
    setPrefs(loadGroupPrefs(userId, roomId));
  }
  const fields = (room?.fields ?? []).filter((field) => GROUPABLE.includes(field.type));
  const field = fields.find((item) => item.key === prefs.fieldKey) ?? null;
  const fieldId = field?.columnId ?? null;

  const [loaded, setLoaded] = useState<{ key: string; items: WorkspaceFieldGroup[]; error: string | null } | null>(null);
  const [revision, setRevision] = useState(0);
  const requestKey = roomId !== null && fieldId !== null ? `${roomId}:${fieldId}` : '';
  useEffect(() => {
    if (!requestKey) return undefined;
    let active = true;
    const [room_, field_] = requestKey.split(':');
    listFieldGroups(room_, Number(field_))
      .then((items) => {
        if (active) setLoaded({ key: requestKey, items, error: null });
      })
      .catch((reason) => {
        if (!active) return;
        const error = reason instanceof Error && reason.message ? reason.message : '묶음 칸을 불러오지 못했습니다.';
        setLoaded({ key: requestKey, items: [], error });
      });
    return () => {
      active = false;
    };
  }, [requestKey, revision]);

  const update = useCallback(
    (patch: Partial<KanbanGroupPrefs>) => {
      if (roomId === null) return;
      setPrefs((current) => {
        const next = { ...current, ...patch };
        saveGroupPrefs(userId, roomId, next);
        return next;
      });
    },
    [userId, roomId],
  );
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  const current = loaded && loaded.key === requestKey ? loaded : null;
  const groups = current?.items ?? [];
  const columns = field
    ? groups.map((group) => {
        const id = groupColumnId(field.key, group.value);
        const color = prefs.colors[id];
        return { id, name: group.label, ...(color ? { color } : {}) };
      })
    : [];

  return { fields, field, groups, columns, prefs, update, reload, error: current?.error ?? null };
}

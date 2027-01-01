import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { deleteRoom as deleteRoomRequest, listRooms, saveRoom as saveRoomRequest } from '../services/workspace.service';
import type { WorkspaceRoom } from '../types/workspace.types';

export function useWorkspaceRooms() {
  const [rooms, setRooms] = useState<WorkspaceRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);
  // 첫 조회가 연결·권한·서버 오류로 실패하면 페이지 오류 화면(PageLoadBoundary)으로 보여준다.
  const initialLoad = useInitialLoadState();
  const { start: startInitial, succeed: succeedInitial, fail: failInitial } = initialLoad;

  const reload = useCallback(async () => {
    const request = (requestRef.current += 1);
    startInitial();
    try {
      const next = await listRooms();
      if (request !== requestRef.current) return;
      setRooms(next);
      setError(null);
      succeedInitial();
    } catch (reason) {
      if (request !== requestRef.current) return;
      failInitial(reason);
      setError(reason instanceof Error ? reason.message : '방 목록을 불러오지 못했습니다.');
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [failInitial, startInitial, succeedInitial]);

  // 저장이 끝나는 시점에는 화면 상태가 바뀌었을 수 있으므로, 항상 최신 reload로 다시 불러온다.
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload]);

  // 실패는 호출한 다이얼로그가 보여줄 수 있게 그대로 던진다.
  const saveRoom = useCallback(async (room: WorkspaceRoom) => {
    const saved = await saveRoomRequest(room);
    await reloadRef.current();
    return saved;
  }, []);

  // onDeleted(설정 창 닫기)를 목록 변경과 같은 렌더에 반영해, 열린 창이 다른 방으로 바뀌지 않게 한다.
  const removeRoom = useCallback(async (roomId: string, onDeleted: () => void) => {
    await deleteRoomRequest(roomId);
    onDeleted();
    // 삭제는 끝났으므로 다시 읽기가 실패해도 지운 방은 목록에 남기지 않는다.
    setRooms((current) => current.filter((room) => room.id !== roomId));
    void reloadRef.current();
  }, []);

  return { rooms, loading, error, reload, saveRoom, removeRoom, pageError: initialLoad.error, pageLoading: initialLoad.loading };
}

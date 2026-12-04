import { useCallback, useEffect, useRef, useState } from 'react';
import type { F1GridChanges, F1GridRef } from '../../../../shared/components/f1-grid';
import type { EmployeePickerOption } from '../../../../shared/components/employee-picker/employeePicker.types';
import { useNotification } from '../../../../shared/context/notification';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { fetchWorkers, fetchWorkplaces, saveWorkers } from '../services/workplaceWorker.service';
import type { WorkplaceRow, WorkplaceWorkerRow } from '../types/workplaceWorker.types';

export function useWorkplaceWorker() {
  const gridRef = useRef<F1GridRef<WorkplaceWorkerRow>>(null);
  const [workplaces, setWorkplaces] = useState<WorkplaceRow[]>([]);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [workers, setWorkers] = useState<WorkplaceWorkerRow[]>([]);
  const [selectedCount, setSelectedCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { showSuccess } = useNotification();
  useUnsavedChangesBeforeUnload(dirty);

  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const failLoad = useCallback((cause: unknown) => {
    fail(cause);
    setError(cause instanceof Error ? cause.message : '작업장 조회에 실패했습니다.');
  }, [fail]);

  const loadWorkers = useCallback(async (targetGroupId: number, options: { silent?: boolean } = {}) => {
    if (!options.silent) setWorkersLoading(true);
    if (!options.silent) setError('');
    try {
      const items = await fetchWorkers(targetGroupId);
      setWorkers(items);
      setDirty(false);
      setSelectedCount(0);
      setVersion((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '작업자 조회에 실패했습니다.');
    } finally {
      setWorkersLoading(false);
    }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    start();
    try {
      const items = await fetchWorkplaces();
      setWorkplaces(items);
      succeed();
      if (groupId && items.some((item) => item.groupId === groupId)) {
        await loadWorkers(groupId, { silent: true });
      } else {
        setGroupId(null);
        setWorkers([]);
        setDirty(false);
      }
    } catch (cause) {
      failLoad(cause);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- groupId는 고의로 의존성에서 뺐다. 선택된 작업장이 바뀔 때마다 reload를 다시 만들 필요가 없다.
  }, [start, succeed, failLoad, loadWorkers]);

  useEffect(() => {
    let active = true;
    start();
    fetchWorkplaces()
      .then((items) => { if (active) { setWorkplaces(items); succeed(); } })
      .catch((cause: unknown) => { if (active) failLoad(cause); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [start, succeed, failLoad]);

  /** 작업장을 선택하고 작업자 목록을 조회한다. 저장하지 않은 변경 확인은 페이지가 먼저 처리한다. */
  const selectWorkplace = (nextGroupId: number) => {
    if (nextGroupId === groupId) return;
    setGroupId(nextGroupId);
    void loadWorkers(nextGroupId);
  };

  const onChanges = (changes: F1GridChanges<WorkplaceWorkerRow>) =>
    setDirty(changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length > 0);
  const onSelectionChange = (ids: (string | number)[]) => setSelectedCount(ids.length);

  const openPicker = () => setPickerOpen(true);
  const closePicker = () => setPickerOpen(false);
  /** 이미 그리드에 있는 작업자는 제외하고 새 행으로 추가한다(저장 전, dirty 상태). */
  const applyPicker = (options: EmployeePickerOption[]) => {
    setPickerOpen(false);
    const grid = gridRef.current;
    if (!grid) return;
    const existingUserIds = new Set(grid.getActiveRows().map((row) => row.userId));
    let nextSeq = grid.getActiveRows().length;
    options.forEach((option) => {
      if (existingUserIds.has(option.userId)) return;
      existingUserIds.add(option.userId);
      grid.addRow({
        mapId: `new-${crypto.randomUUID()}`,
        userId: option.userId,
        userNm: option.userNm,
        departmentNm: option.departmentNm,
        teamLeader: false,
        sortSeq: nextSeq++,
      });
    });
  };
  const existingWorkerUserIds = (): ReadonlySet<number> =>
    new Set((gridRef.current?.getActiveRows() ?? []).map((row) => row.userId));

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || !groupId || !grid.validate()) return;
    const changes = grid.getChanges();
    setSaving(true);
    setError('');
    try {
      const saved = await saveWorkers(groupId, {
        added: changes.insertedRows.map((row) => ({ userId: row.userId, teamLeader: row.teamLeader })),
        updated: changes.updatedRows
          .filter((row): row is WorkplaceWorkerRow & { mapId: number } => typeof row.mapId === 'number')
          .map((row) => ({ mapId: row.mapId, teamLeader: row.teamLeader })),
        deletedMapIds: changes.deletedRows
          .filter((row): row is WorkplaceWorkerRow & { mapId: number } => typeof row.mapId === 'number')
          .map((row) => row.mapId),
      });
      setWorkers(saved);
      setDirty(false);
      setSelectedCount(0);
      setVersion((value) => value + 1);
      showSuccess('작업자를 저장했습니다.');
      void fetchWorkplaces().then(setWorkplaces).catch(() => undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '작업자 저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const workplaceName = (targetGroupId: number | null) =>
    workplaces.find((item) => item.groupId === targetGroupId)?.name ?? '';

  return {
    gridRef, workplaces, groupId, workers, selectedCount, error, setError, loading, workersLoading, saving, dirty,
    version, initialLoad, onChanges, onSelectionChange, selectWorkplace, reload, save,
    pickerOpen, openPicker, closePicker, applyPicker, existingWorkerUserIds, workplaceName,
  };
}

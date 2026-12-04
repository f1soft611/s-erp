import { useCallback, useEffect, useRef, useState } from 'react';
import type { F1GridChanges, F1GridRef } from '../../../../shared/components/f1-grid';
import { useNotification } from '../../../../shared/context/notification';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import {
  fetchDefectItems, fetchProcessDefectItems, fetchProcesses, saveProcessDefectItems,
} from '../services/processDefect.service';
import type { DefectItemRow, DefectProcessRow, ProcessDefectLinkRow } from '../types/processDefect.types';

export function useProcessDefect() {
  const gridRef = useRef<F1GridRef<ProcessDefectLinkRow>>(null);
  const [processes, setProcesses] = useState<DefectProcessRow[]>([]);
  const [processId, setProcessId] = useState<number | null>(null);
  const [links, setLinks] = useState<ProcessDefectLinkRow[]>([]);
  const [selectedCount, setSelectedCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [linksLoading, setLinksLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerItems, setPickerItems] = useState<DefectItemRow[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState('');
  const [masterDialogOpen, setMasterDialogOpen] = useState(false);
  const { showSuccess } = useNotification();
  useUnsavedChangesBeforeUnload(dirty);

  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const failLoad = useCallback((cause: unknown) => {
    fail(cause);
    setError(cause instanceof Error ? cause.message : '공정 조회에 실패했습니다.');
  }, [fail]);

  const loadLinks = useCallback(async (targetProcessId: number, options: { silent?: boolean } = {}) => {
    if (!options.silent) setLinksLoading(true);
    if (!options.silent) setError('');
    try {
      const items = await fetchProcessDefectItems(targetProcessId);
      setLinks(items);
      setDirty(false);
      setSelectedCount(0);
      setVersion((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '연결된 불량항목 조회에 실패했습니다.');
    } finally {
      setLinksLoading(false);
    }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    start();
    try {
      const items = await fetchProcesses();
      setProcesses(items);
      succeed();
      if (processId && items.some((item) => item.processId === processId)) {
        await loadLinks(processId, { silent: true });
      } else {
        setProcessId(null);
        setLinks([]);
        setDirty(false);
      }
    } catch (cause) {
      failLoad(cause);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- processId는 고의로 의존성에서 뺐다. 선택된 공정이 바뀔 때마다 reload를 다시 만들 필요가 없다.
  }, [start, succeed, failLoad, loadLinks]);

  useEffect(() => {
    let active = true;
    start();
    fetchProcesses()
      .then((items) => { if (active) { setProcesses(items); succeed(); } })
      .catch((cause: unknown) => { if (active) failLoad(cause); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [start, succeed, failLoad]);

  /** 공정을 선택하고 연결된 불량항목을 조회한다. 저장하지 않은 변경 확인은 페이지가 먼저 처리한다. */
  const selectProcess = (nextProcessId: number) => {
    if (nextProcessId === processId) return;
    setProcessId(nextProcessId);
    void loadLinks(nextProcessId);
  };

  const onChanges = (changes: F1GridChanges<ProcessDefectLinkRow>) =>
    setDirty(changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length > 0);
  const onSelectionChange = (ids: (string | number)[]) => setSelectedCount(ids.length);

  const openPicker = () => {
    setPickerOpen(true);
    setPickerLoading(true);
    setPickerError('');
    fetchDefectItems()
      .then(setPickerItems)
      .catch((cause: unknown) => setPickerError(cause instanceof Error ? cause.message : '불량항목 조회에 실패했습니다.'))
      .finally(() => setPickerLoading(false));
  };
  const closePicker = () => setPickerOpen(false);
  /** 이미 그리드에 있는 불량항목은 제외하고 새 행으로 추가한다(저장 전, dirty 상태). */
  const applyPicker = (selected: DefectItemRow[]) => {
    setPickerOpen(false);
    const grid = gridRef.current;
    if (!grid) return;
    const existingIds = new Set(grid.getActiveRows().map((row) => row.defectItemId));
    let nextSeq = grid.getActiveRows().length;
    selected.forEach((item) => {
      if (item.defectItemId === null || existingIds.has(item.defectItemId)) return;
      existingIds.add(item.defectItemId);
      grid.addRow({
        mapId: `new-${crypto.randomUUID()}`,
        defectItemId: item.defectItemId,
        name: item.name,
        unitCode: item.unitCode,
        sortSeq: nextSeq++,
      });
    });
  };
  const linkedDefectItemIds = (): ReadonlySet<number> =>
    new Set((gridRef.current?.getActiveRows() ?? []).map((row) => row.defectItemId));

  const openMasterDialog = () => setMasterDialogOpen(true);
  const closeMasterDialog = () => setMasterDialogOpen(false);
  /** 불량항목 관리 저장 후 공정 목록(연결 건수)·현재 연결 목록을 조용히 다시 조회한다. */
  const onMasterSaved = () => {
    void fetchProcesses().then(setProcesses).catch(() => undefined);
    if (processId) void loadLinks(processId, { silent: true });
  };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || !processId || !grid.validate()) return;
    const changes = grid.getChanges();
    setSaving(true);
    setError('');
    try {
      const saved = await saveProcessDefectItems(processId, {
        addedDefectItemIds: changes.insertedRows.map((row) => row.defectItemId),
        deletedMapIds: changes.deletedRows
          .filter((row): row is ProcessDefectLinkRow & { mapId: number } => typeof row.mapId === 'number')
          .map((row) => row.mapId),
      });
      setLinks(saved);
      setDirty(false);
      setSelectedCount(0);
      setVersion((value) => value + 1);
      showSuccess('연결된 불량항목을 저장했습니다.');
      void fetchProcesses().then(setProcesses).catch(() => undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '연결된 불량항목 저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const processName = (targetProcessId: number | null) =>
    processes.find((item) => item.processId === targetProcessId)?.name ?? '';

  return {
    gridRef, processes, processId, links, selectedCount, error, setError, loading, linksLoading, saving, dirty,
    version, initialLoad, onChanges, onSelectionChange, selectProcess, reload, save, processName,
    pickerOpen, pickerItems, pickerLoading, pickerError, openPicker, closePicker, applyPicker, linkedDefectItemIds,
    masterDialogOpen, openMasterDialog, closeMasterDialog, onMasterSaved,
  };
}

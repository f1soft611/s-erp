import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, useMediaQuery } from '@mui/material';
import { AppSaveButton } from '../../../../shared/components/AppSaveButton';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../shared/components/f1-grid';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { useNotification } from '../../../../shared/context/notification';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { createDefectItemColumns } from '../data/processDefect.columns';
import { createDefectItemRow } from '../data/processDefect.data';
import { fetchDefectItems, fetchUnits, saveDefectItems } from '../services/processDefect.service';
import type { DefectItemRow, UnitOption } from '../types/processDefect.types';

type Props = {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
  /** 불량항목이 저장되어 공정 목록·연결 목록을 다시 조회해야 할 때 호출한다. */
  onSaved: () => void;
};

/** 불량항목 마스터(이름·단위·사용여부)를 등록·수정·삭제한다. */
export function DefectItemMasterDialog({ canCreate, canUpdate, canDelete, onClose, onSaved }: Props) {
  const mobile = useMediaQuery('(max-width:599px)');
  const { showSuccess } = useNotification();
  const gridRef = useRef<F1GridRef<DefectItemRow>>(null);
  const [rows, setRows] = useState<DefectItemRow[]>([]);
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>([]);
  const [gridKey, setGridKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [selectedCount, setSelectedCount] = useState(0);
  const [error, setError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const busy = loading || saving;
  useUnsavedChangesBeforeUnload(dirty);

  const load = () => {
    setLoading(true);
    setError('');
    return Promise.all([fetchDefectItems(), fetchUnits()])
      .then(([items, units]) => {
        setRows(items);
        setUnitOptions(units);
        setGridKey((key) => key + 1);
        setDirty(false);
        setSelectedCount(0);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '불량항목 목록을 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 시 한 번만 불러온다. load는 상태만 참조하는 안정적인 클로저다.
  useEffect(() => { void load(); }, []);

  const canEdit = (row: DefectItemRow) => !busy && (row.id.startsWith('d:new-') ? canCreate : canUpdate);
  const columns = useMemo(() => createDefectItemColumns({ canEdit, unitOptions }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- canEdit은 매 렌더 새로 만들어지는 함수라 의존성에 넣으면 메모이제이션이 무의미해진다.
    [busy, canCreate, canUpdate, unitOptions]);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || busy || !grid.validate()) return;
    const changes: F1GridChanges<DefectItemRow> = grid.getChanges();
    setSaving(true);
    setError('');
    try {
      const saved = await saveDefectItems(changes);
      setRows(saved);
      setGridKey((key) => key + 1);
      setDirty(false);
      setSelectedCount(0);
      showSuccess('불량항목을 저장했습니다.');
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '불량항목을 저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };
  const requestClose = () => { if (saving) return; if (dirty) setConfirmClose(true); else onClose(); };

  return (
    <CommonDialog open title="불량항목 관리" size="lg" fullScreenOnMobile onClose={requestClose}
      description="공정에 연결할 불량항목을 등록합니다. 연결된 공정이 있는 불량항목은 삭제할 수 없습니다."
      actions={<>
        <AppSaveButton variant="contained" saving={saving} progressLabel="불량항목 저장 중" onClick={() => void save()}
          disabled={(!canCreate && !canUpdate && !canDelete) || !dirty || busy}>저장</AppSaveButton>
        <Button onClick={requestClose} disabled={saving}>닫기</Button>
      </>}>
      <Box sx={{ minWidth: 0, overflowX: 'hidden' }}>
        {error && <Alert severity="error" sx={{ mb: 2 }} action={loading ? undefined : (
          rows.length === 0 && !dirty ? <Button color="inherit" onClick={() => void load()}>다시 조회</Button> : undefined
        )}>{error}</Alert>}
        <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {canCreate && <Button variant="outlined" disabled={busy} onClick={() => gridRef.current?.addRow(createDefectItemRow())}>불량항목 추가</Button>}
          {canDelete && <Button variant="outlined" color="error" disabled={busy || selectedCount === 0}
            onClick={() => gridRef.current?.deleteSelectedRows()}>선택 삭제</Button>}
        </Stack>
        <Box sx={{ minWidth: 0, width: '100%', overflow: 'hidden' }}>
          <F1Grid key={gridKey} ref={gridRef} storageKey="defect-item-master-grid-v2" ariaLabel="불량항목 관리" rows={rows}
            rowKey="id" columns={columns} height={mobile ? 360 : 440} minHeight={200} rowHeight={44} showCheckbox
            loading={loading} createRow={createDefectItemRow}
            onChangesChange={(changes) => setDirty(changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length > 0)}
            onSelectionChange={(ids) => setSelectedCount(ids.length)}
            onValidationErrors={(errors) => setError(errors.map((item) => item.message).join('\n'))}
            disableContextMenu allowDuplicateRowInContextMenu={false} />
        </Box>
      </Box>
      <UnsavedChangesConfirmDialog open={confirmClose} title="저장하지 않은 변경사항"
        description="불량항목의 변경사항을 버리고 계속하시겠습니까?" cancelLabel="취소" continueLabel="계속"
        onCancel={() => setConfirmClose(false)} onContinue={() => { setConfirmClose(false); onClose(); }} />
    </CommonDialog>
  );
}

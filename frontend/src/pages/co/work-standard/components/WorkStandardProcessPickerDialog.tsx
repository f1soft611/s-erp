import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { F1Tree, type F1GridColumn, type F1GridRowId } from '../../../../shared/components/f1-grid';
import type { ProcessRow } from '../../../pr/process/types/processManagement.types';
import { searchWorkStandardProcessTree } from '../services/workStandard.service';

export type PickedProcess = { processGroup: string; processName: string; description: string };

type Props = {
  onClose: () => void;
  onConfirm: (processes: PickedProcess[]) => void;
};

const COLUMNS: F1GridColumn<ProcessRow>[] = [
  { field: 'name', headerName: '작업장 / 공정', width: 280, editable: false },
  { field: 'description', headerName: '설명', width: 240, editable: false },
];

/** 공정관리의 작업장/공정을 트리로 보여주고 여러 공정을 한 번에 고른다. 작업장을 체크하면 하위 공정이 모두 체크된다. */
export function WorkStandardProcessPickerDialog({ onClose, onConfirm }: Props) {
  const [rows, setRows] = useState<ProcessRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkedIds, setCheckedIds] = useState<F1GridRowId[]>([]);

  useEffect(() => {
    let active = true;
    searchWorkStandardProcessTree()
      .then((result) => {
        if (active) setRows(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : '공정 목록을 조회하지 못했습니다.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCheck = useCallback((ids: F1GridRowId[]) => setCheckedIds(ids), []);

  const selected = useMemo(() => {
    const checked = new Set(checkedIds);
    const workplaces = new Map(rows.filter((row) => row.id.startsWith('g:')).map((row) => [row.id, row.name]));
    return rows
      .filter((row) => row.id.startsWith('m:') && checked.has(row.id))
      .map((row) => ({
        processGroup: workplaces.get(row.parentId ?? '') ?? '',
        processName: row.name,
        description: row.description,
      }));
  }, [checkedIds, rows]);

  return (
    <CommonDialog
      open
      onClose={onClose}
      title="공정 선택"
      size="md"
      fullScreenOnMobile
      description="공정관리에 등록된 작업장과 공정입니다. 작업장을 체크하면 하위 공정이 모두 선택됩니다."
      actions={
        <>
          <Button variant="contained" disabled={loading || selected.length === 0} onClick={() => onConfirm(selected)}>
            {selected.length > 0 ? `${selected.length}건 추가` : '추가'}
          </Button>
          <Button onClick={onClose}>닫기</Button>
        </>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={24} aria-label="공정 조회 중" />
          </Box>
        ) : null}
        {!loading && !error && rows.length === 0 ? (
          <Alert severity="info">선택할 공정이 없습니다. 공정관리에서 작업장과 공정을 먼저 등록해 주세요.</Alert>
        ) : null}
        {!loading && rows.length > 0 ? (
          <Box sx={{ height: 420, minWidth: 0 }}>
            <F1Tree
              ariaLabel="공정 선택 트리"
              rows={rows}
              columns={COLUMNS}
              rowKey="id"
              parentKey="parentId"
              treeColumn="name"
              storageKey="work-standard-process-picker-v1"
              defaultExpandAll
              showCheckbox={false}
              treeCheckbox
              height="100%"
              canExportExcel={false}
              disableContextMenu
              onTreeCheckboxChange={handleCheck}
            />
          </Box>
        ) : null}
      </Box>
    </CommonDialog>
  );
}

import { useCallback, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { Alert, Box, Button } from '@mui/material';
import { WorkStandardProcessPickerDialog, type PickedProcess } from './WorkStandardProcessPickerDialog';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridRef,
  type F1GridRowId,
} from '../../../../shared/components/f1-grid';
import {
  createEmptyProcessRow,
  createProcessColumns,
  duplicateProcessRow,
} from '../data/workStandardProcess';
import { hasGridChanges, resolveActiveRows } from '../data/workStandardRows';
import { isProcessRowEditable } from '../services/workStandardRules';
import type { WorkStandardProcessRow } from '../types/workStandard.types';

type Props = {
  /** 품군 행(source = 'group')이 앞에, 자체 행이 뒤에 오는 병합된 행 */
  rows: WorkStandardProcessRow[];
  disabled?: boolean;
  /** 품규일 때 품군 공정이 잠겨 있다는 안내 */
  groupNotice?: string;
  onRowsChange?: (rows: WorkStandardProcessRow[], dirty: boolean) => void;
};

const createSelfRow = () => createEmptyProcessRow('self');

export function WorkStandardProcessTab({ rows, disabled = false, groupNotice, onRowsChange }: Props) {
  const gridRef = useRef<F1GridRef<WorkStandardProcessRow> | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState<PickedProcess[]>([]);
  const columns = useMemo(
    () =>
      createProcessColumns({
        disabled,
        extraGroups: [...picked.map((item) => item.processGroup), ...rows.map((row) => row.processGroup)],
        extraNames: [...picked.map((item) => item.processName), ...rows.map((row) => row.processName)],
      }),
    [disabled, picked, rows],
  );

  const addPicked = (items: PickedProcess[]) => {
    setPicked((current) => [...current, ...items]);
    items.forEach((item) =>
      gridRef.current?.addRow({
        processGroup: item.processGroup,
        processName: item.processName,
        description: item.description,
      }),
    );
    setPickerOpen(false);
  };

  const handleChangesChange = useCallback(
    (next: F1GridChanges<WorkStandardProcessRow>) => {
      onRowsChange?.(resolveActiveRows(rows, next), hasGridChanges(next));
    },
    [onRowsChange, rows],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0 }}>
      {groupNotice ? (
        <Alert severity="info" sx={{ m: { xs: 1.5, sm: 2 }, mb: 0 }}>
          {groupNotice}
        </Alert>
      ) : null}
      <Box
        data-testid="work-standard-process-toolbar"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1, px: { xs: 1.5, sm: 2 }, py: 1 }}
      >
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon fontSize="small" />}
          disabled={disabled}
          onClick={() => setPickerOpen(true)}
        >
          공정 추가
        </Button>
        <Button
          size="small"
          variant="outlined"
          color="error"
          startIcon={<DeleteOutlinedIcon fontSize="small" />}
          disabled={disabled || selectedRowIds.length === 0}
          onClick={() => gridRef.current?.deleteSelectedRows()}
        >
          공정 삭제
        </Button>
      </Box>
      <Box sx={{ flex: '1 0 320px', minHeight: 320, minWidth: 0, overflow: 'hidden', px: 1, pb: 1 }}>
        <F1Grid
          ref={gridRef}
          ariaLabel="공정절차 목록"
          storageKey="work-standard-process-grid-v1"
          rows={rows}
          columns={columns}
          rowKey="rowId"
          createRow={createSelfRow}
          createDuplicate={duplicateProcessRow}
          isRowSelectable={isProcessRowEditable}
          onChangesChange={handleChangesChange}
          onSelectionChange={setSelectedRowIds}
          showCheckbox={!disabled}
          height="100%"
          minHeight={320}
          allowAddRowInContextMenu={!disabled}
          allowDuplicateRowInContextMenu={!disabled}
          allowDeleteRowInContextMenu={!disabled}
          disableContextMenu={disabled}
          canExportExcel={false}
        />
      </Box>
      {pickerOpen ? (
        <WorkStandardProcessPickerDialog onClose={() => setPickerOpen(false)} onConfirm={addPicked} />
      ) : null}
    </Box>
  );
}

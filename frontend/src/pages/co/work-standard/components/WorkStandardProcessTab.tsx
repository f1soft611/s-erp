import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { Alert, Box, Button } from '@mui/material';
import { WorkStandardInputMaterialPickerDialog } from './WorkStandardInputMaterialPickerDialog';
import { WorkStandardProcessPickerDialog } from './WorkStandardProcessPickerDialog';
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
import type {
  WorkStandardProcessOption,
  WorkStandardProcessRow,
} from '../types/workStandard.types';

type Props = {
  /** 품군 행(source = 'group')이 앞에, 자체 행이 뒤에 오는 병합된 행 */
  rows: WorkStandardProcessRow[];
  formulaRows?: Array<{ inputOrder?: string; materialName: string }>;
  disabled?: boolean;
  validationAttempt?: number;
  /** 품규일 때 품군 공정이 잠겨 있다는 안내 */
  groupNotice?: string;
  onRowsChange?: (rows: WorkStandardProcessRow[], dirty: boolean) => void;
};

const createSelfRow = () => createEmptyProcessRow('self');

export function WorkStandardProcessTab({
  rows,
  formulaRows = [],
  disabled = false,
  validationAttempt = 0,
  groupNotice,
  onRowsChange,
}: Props) {
  const gridRef = useRef<F1GridRef<WorkStandardProcessRow> | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [processPickerTarget, setProcessPickerTarget] = useState<{
    mode: 'multiple' | 'single';
    rowId?: string;
    applyPatch?: (changes: Partial<WorkStandardProcessRow>) => void;
  } | null>(null);
  const [inputPickerTarget, setInputPickerTarget] = useState<{
    rowId: string;
    applyPatch?: (changes: Partial<WorkStandardProcessRow>) => void;
  } | null>(null);

  useEffect(() => {
    if (validationAttempt > 0) gridRef.current?.validate();
  }, [validationAttempt]);

  const inputOrderOptions = useMemo(
    () => {
      const materialsByOrder = new Map<string, string[]>();
      formulaRows.forEach((row) => {
        const inputOrder = row.inputOrder?.trim() ?? '';
        if (!inputOrder) return;
        const materials = materialsByOrder.get(inputOrder) ?? [];
        materials.push(row.materialName);
        materialsByOrder.set(inputOrder, materials);
      });
      return [...materialsByOrder].map(([inputOrder, materials]) => ({
        inputOrder,
        materialName: materials.join(', '),
      }));
    },
    [formulaRows],
  );

  const chooseProcess = useCallback((row: WorkStandardProcessRow) => {
    setProcessPickerTarget({ mode: 'single', rowId: row.rowId });
  }, []);

  const openProcessPicker = useCallback(
    (
      row: WorkStandardProcessRow,
      applyPatch: (changes: Partial<WorkStandardProcessRow>) => void,
    ) => {
      setProcessPickerTarget({
        mode: 'single',
        rowId: row.rowId,
        applyPatch,
      });
    },
    [],
  );

  const chooseInputMaterials = useCallback((row: WorkStandardProcessRow) => {
    setInputPickerTarget({ rowId: row.rowId });
  }, []);

  const openInputPicker = useCallback(
    (
      row: WorkStandardProcessRow,
      applyPatch: (changes: Partial<WorkStandardProcessRow>) => void,
    ) => {
      setInputPickerTarget({ rowId: row.rowId, applyPatch });
    },
    [],
  );

  const columns = useMemo(
    () =>
      createProcessColumns({
        disabled,
        onChooseProcess: chooseProcess,
        onOpenProcessPicker: openProcessPicker,
        onChooseInputMaterials: chooseInputMaterials,
        onOpenInputPicker: openInputPicker,
      }),
    [disabled, chooseInputMaterials, chooseProcess, openInputPicker, openProcessPicker],
  );

  const handleProcessConfirm = (options: WorkStandardProcessOption[]) => {
    const target = processPickerTarget;
    if (!target) return;

    if (target.mode === 'single') {
      const option = options[0];
      if (option) {
        const changes: Partial<WorkStandardProcessRow> = {
          processMapId: option.processMapId,
          processId: option.processId,
          groupId: option.groupId,
          groupName: option.groupName,
          processGroup: option.groupName,
          processName: option.processName,
        };
        if (target.applyPatch) target.applyPatch(changes);
        else if (target.rowId) {
          gridRef.current?.setCellValue(target.rowId, 'processName', option);
        }
      }
    } else {
      options.forEach((option) =>
        gridRef.current?.addRow({
          ...createEmptyProcessRow('self'),
          processMapId: option.processMapId,
          processId: option.processId,
          groupId: option.groupId,
          groupName: option.groupName,
          processGroup: option.groupName,
          processName: option.processName,
        }),
      );
    }

    setProcessPickerTarget(null);
  };

  const handleInputConfirm = (value: string) => {
    if (inputPickerTarget) {
      if (inputPickerTarget.applyPatch) {
        inputPickerTarget.applyPatch({ inputMaterials: value });
      } else {
        gridRef.current?.setCellValue(inputPickerTarget.rowId, 'inputMaterials', value);
      }
    }
    setInputPickerTarget(null);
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
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: 1,
          px: { xs: 1.5, sm: 2 },
          py: 1,
        }}
      >
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon fontSize="small" />}
          disabled={disabled}
          onClick={() => setProcessPickerTarget({ mode: 'multiple' })}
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
          virtualizeColumns={false}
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
      {processPickerTarget ? (
        <WorkStandardProcessPickerDialog
          selectionMode={processPickerTarget.mode}
          selectedProcessMapId={
            processPickerTarget.rowId
              ? rows.find((row) => row.rowId === processPickerTarget.rowId)?.processMapId
              : null
          }
          onClose={() => setProcessPickerTarget(null)}
          onConfirm={handleProcessConfirm}
        />
      ) : null}
      {inputPickerTarget !== null ? (
        <WorkStandardInputMaterialPickerDialog
          options={inputOrderOptions}
          value={rows.find((row) => row.rowId === inputPickerTarget.rowId)?.inputMaterials ?? ''}
          onClose={() => setInputPickerTarget(null)}
          onConfirm={handleInputConfirm}
        />
      ) : null}
    </Box>
  );
}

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
import {
  buildInputOrderOptions,
  applyInputOrderSelection,
  deriveInputMaterials,
  findUnlinkedFormulaRows,
  isProcessRowEditable,
  pickSelfProcessRows,
  type InputOrderToggles,
} from '../services/workStandardRules';
import type {
  WorkStandardFormulaRow,
  WorkStandardProcessOption,
  WorkStandardProcessRow,
} from '../types/workStandard.types';

type Props = {
  /** 품군 행(source = 'group')이 앞에, 자체 행이 뒤에 오는 병합된 행 */
  rows: WorkStandardProcessRow[];
  /** 투입원료로 고를 수 있는 배합비 행(최신 화면 상태). rowId가 연결의 키다. */
  formulaRows?: WorkStandardFormulaRow[];
  /** false이면 투입원료를 고를 수 없고 연결 안내도 표시하지 않는다(품규는 배합비가 없다). */
  inputLinkable?: boolean;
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
  inputLinkable = true,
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
  /** 경고 계산용 현재 공정 행(그리드의 추가·수정·삭제 반영) */
  const [liveRows, setLiveRows] = useState(rows);

  useEffect(() => {
    if (validationAttempt > 0) gridRef.current?.validate();
  }, [validationAttempt]);

  const currentRows = useCallback(
    () => pickSelfProcessRows(gridRef.current?.getActiveRows() ?? rows),
    [rows],
  );

  const unlinkedFormulaRows = useMemo(
    () => (inputLinkable ? findUnlinkedFormulaRows(formulaRows, pickSelfProcessRows(liveRows)) : []),
    [formulaRows, inputLinkable, liveRows],
  );

  const getInputDisplay = useCallback(
    (row: WorkStandardProcessRow) =>
      row.inputFormulaRowIds.length === 0 ? '' : deriveInputMaterials(formulaRows, row.inputFormulaRowIds),
    [formulaRows],
  );

  const inputPickerModel = useMemo(() => {
    if (inputPickerTarget === null) return null;
    const all = currentRows();
    const target = all.find((row) => row.rowId === inputPickerTarget.rowId);
    if (!target) return null;
    return { options: buildInputOrderOptions(formulaRows, target, all) };
  }, [currentRows, formulaRows, inputPickerTarget]);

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
        getInputDisplay,
        inputLinkable,
      }),
    [
      disabled,
      chooseInputMaterials,
      chooseProcess,
      getInputDisplay,
      inputLinkable,
      openInputPicker,
      openProcessPicker,
    ],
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

  /**
   * 사용자가 건드린 라벨만 연결에 반영한다. 건드리지 않은 라벨의 기존 연결은 그대로 둔다.
   * 이후 라벨이 바뀌어도 연결은 유지된다.
   */
  const handleInputConfirm = (toggles: InputOrderToggles) => {
    const target = inputPickerTarget;
    setInputPickerTarget(null);
    if (!target) return;
    const all = currentRows();
    const current = all.find((row) => row.rowId === target.rowId);
    if (!current) return;
    const inputFormulaRowIds = applyInputOrderSelection(formulaRows, current, all, toggles);
    const unchanged =
      inputFormulaRowIds.length === current.inputFormulaRowIds.length &&
      inputFormulaRowIds.every((id, index) => id === current.inputFormulaRowIds[index]);
    if (unchanged) return;
    const patch = {
      inputFormulaRowIds,
      inputMaterials: deriveInputMaterials(formulaRows, inputFormulaRowIds),
    };
    if (target.applyPatch) {
      target.applyPatch(patch);
    } else {
      gridRef.current?.setCellValue(target.rowId, 'inputMaterials', patch);
    }
  };

  const handleChangesChange = useCallback(
    (next: F1GridChanges<WorkStandardProcessRow>) => {
      const active = resolveActiveRows(rows, next);
      setLiveRows(active);
      onRowsChange?.(active, hasGridChanges(next));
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
      {unlinkedFormulaRows.length > 0 ? (
        <Alert severity="warning" role="status" sx={{ m: { xs: 1.5, sm: 2 }, mb: 0 }}>
          {`연결되지 않은 배합비: ${unlinkedFormulaRows
            .map((row) => `${formulaRows.indexOf(row) + 1}행${row.materialName ? ` ${row.materialName}` : ''}`)
            .join(', ')}`}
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
      {inputPickerTarget !== null && inputPickerModel !== null ? (
        <WorkStandardInputMaterialPickerDialog
          options={inputPickerModel.options}
          onClose={() => setInputPickerTarget(null)}
          onConfirm={handleInputConfirm}
        />
      ) : null}
    </Box>
  );
}

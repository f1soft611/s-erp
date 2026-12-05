import { useCallback, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import { Alert, Box, Button, Typography } from '@mui/material';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridRef,
  type F1GridRowId,
} from '../../../../shared/components/f1-grid';
import { MaterialPickerDialog } from '../../../../shared/components/master-picker/MasterPickers';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import {
  createFormulaColumns,
  createFormulaRow,
  duplicateFormulaRow,
  toFormulaMaterialPatch,
  resolveActiveFormulaRows,
} from '../data/workStandardFormula';
import { searchWorkStandardMaterials } from '../services/workStandard.service';
import { findInputOrderCaseVariants } from '../services/workStandardRules';
import type { WorkStandardFormulaRow } from '../types/workStandard.types';

type Props = {
  rows: WorkStandardFormulaRow[];
  disabled?: boolean;
  /** 읽기 전용 사유 안내(품규가 품군 배합비를 볼 때). 있으면 행 추가·삭제를 숨긴다. */
  readOnlyNotice?: string;
  onRowsChange?: (rows: WorkStandardFormulaRow[], dirty: boolean) => void;
};

type FormulaPickerTarget =
  | { rowId: F1GridRowId }
  | { applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void };

export function WorkStandardFormulaTab({
  rows,
  disabled = false,
  readOnlyNotice,
  onRowsChange,
}: Props) {
  const gridRef = useRef<F1GridRef<WorkStandardFormulaRow> | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [pickerTarget, setPickerTarget] = useState<FormulaPickerTarget | null>(null);
  const locked = disabled || Boolean(readOnlyNotice);
  const [liveRows, setLiveRows] = useState(rows);
  const caseVariants = useMemo(() => findInputOrderCaseVariants(liveRows), [liveRows]);

  const openMaterialPicker = useCallback(
    (applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void) => {
      setPickerTarget({ applyPatch });
    },
    [],
  );

  const closeMaterialPicker = useCallback(() => {
    setPickerTarget(null);
  }, []);

  const openSelectedMaterialPicker = useCallback(() => {
    const [selectedRow] = gridRef.current?.getSelectedRows() ?? [];
    if (!selectedRow) return;
    setPickerTarget({ rowId: selectedRow.rowId });
  }, []);

  const selectMaterial = useCallback(
    (option: MasterPickerOption) => {
      if (pickerTarget === null) return;
      if ('rowId' in pickerTarget) {
        gridRef.current?.setCellValue(pickerTarget.rowId, 'materialCode', option);
      } else {
        pickerTarget.applyPatch(toFormulaMaterialPatch(option));
      }
      closeMaterialPicker();
    },
    [closeMaterialPicker, pickerTarget],
  );

  const columns = useMemo(
    () =>
      createFormulaColumns({
        disabled: locked,
        onOpenMaterialPicker: openMaterialPicker,
      }),
    [locked, openMaterialPicker],
  );

  const handleChangesChange = useCallback(
    (next: F1GridChanges<WorkStandardFormulaRow>) => {
      const active = resolveActiveFormulaRows(rows, next);
      setLiveRows(active);
      onRowsChange?.(
        active,
        next.insertedRows.length + next.updatedRows.length + next.deletedRows.length > 0,
      );
    },
    [onRowsChange, rows],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0 }}>
      {readOnlyNotice ? (
        <Alert severity="info" sx={{ m: { xs: 1.5, sm: 2 }, mb: 0 }}>
          {readOnlyNotice}
        </Alert>
      ) : null}
      {caseVariants.length > 0 && !readOnlyNotice ? (
        <Alert severity="warning" role="status" sx={{ m: { xs: 1.5, sm: 2 }, mb: 0 }}>
          {`대소문자·전각 차이만 있는 투입순서가 있습니다(${caseVariants
            .map((variants) => variants.join(' / '))
            .join(', ')}). 서로 다른 투입순서로 구분됩니다.`}
        </Alert>
      ) : null}
      {readOnlyNotice ? null : (
        <Box
          data-testid="work-standard-formula-toolbar"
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
          <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
            배합비(%)는 투입량 기준으로 자동 계산됩니다.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon fontSize="small" />}
            disabled={locked}
            onClick={() => gridRef.current?.addRow()}
          >
            원료 추가
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<SearchOutlinedIcon fontSize="small" />}
            disabled={locked || selectedRowIds.length !== 1}
            onClick={openSelectedMaterialPicker}
          >
            원료 선택
          </Button>
        </Box>
      )}
      <Box sx={{ flex: '1 0 260px', minHeight: 260, minWidth: 0, overflow: 'hidden', px: 1, pt: readOnlyNotice ? 1 : 0 }}>
        <F1Grid
          ref={gridRef}
          ariaLabel="배합비 목록"
          storageKey="work-standard-formula-grid-v2"
          rows={rows}
          columns={columns}
          rowKey="rowId"
          createRow={createFormulaRow}
          createDuplicate={duplicateFormulaRow}
          onChangesChange={handleChangesChange}
          onSelectionChange={setSelectedRowIds}
          showCheckbox={!locked}
          height="100%"
          minHeight={260}
          allowAddRowInContextMenu={!locked}
          allowDuplicateRowInContextMenu={!locked}
          allowDeleteRowInContextMenu={!locked}
          disableContextMenu={locked}
          canExportExcel={false}
        />
      </Box>
      <MaterialPickerDialog
        open={pickerTarget !== null && !locked}
        search={searchWorkStandardMaterials}
        onClose={closeMaterialPicker}
        onChange={selectMaterial}
      />
    </Box>
  );
}

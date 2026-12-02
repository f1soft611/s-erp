import { useCallback, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { Box, Button, Typography } from '@mui/material';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridColumn,
  type F1GridRef,
  type F1GridRowId,
} from '../../../../shared/components/f1-grid';
import { MaterialPickerDialog } from '../../../../shared/components/master-picker/MasterPickers';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import { hasGridChanges, resolveActiveRows } from '../data/workStandardRows';
import {
  createSetProductColumns,
  createSetProductRow,
  createSubMaterialColumns,
  createSubMaterialRow,
  toMaterialPatch,
  type OpenRowMaterialPicker,
} from '../data/workStandardSubMaterial';
import { searchWorkStandardMaterials } from '../services/workStandard.service';
import type {
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';

type Props = {
  subMaterialRows: WorkStandardSubMaterialRow[];
  setProductRows: WorkStandardSetProductRow[];
  disabled?: boolean;
  onSubMaterialRowsChange?: (rows: WorkStandardSubMaterialRow[], dirty: boolean) => void;
  onSetProductRowsChange?: (rows: WorkStandardSetProductRow[], dirty: boolean) => void;
};

type SectionProps<T extends { rowId: string; materialCode: string }> = {
  title: string;
  addLabel: string;
  ariaLabel: string;
  storageKey: string;
  rows: T[];
  disabled: boolean;
  createRow: () => T;
  buildColumns: (options: {
    disabled: boolean;
    onOpenMaterialPicker: OpenRowMaterialPicker<T>;
  }) => F1GridColumn<T>[];
  onRowsChange?: (rows: T[], dirty: boolean) => void;
};

function MaterialGridSection<T extends { rowId: string; materialCode: string }>({
  title,
  addLabel,
  ariaLabel,
  storageKey,
  rows,
  disabled,
  createRow,
  buildColumns,
  onRowsChange,
}: SectionProps<T>) {
  const gridRef = useRef<F1GridRef<T> | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [pickerApply, setPickerApply] = useState<((changes: Partial<T>) => void) | null>(null);

  const openMaterialPicker = useCallback<OpenRowMaterialPicker<T>>((applyPatch) => {
    setPickerApply(() => applyPatch);
  }, []);
  const columns = useMemo(
    () => buildColumns({ disabled, onOpenMaterialPicker: openMaterialPicker }),
    [buildColumns, disabled, openMaterialPicker],
  );
  const handleChangesChange = useCallback(
    (next: F1GridChanges<T>) => onRowsChange?.(resolveActiveRows(rows, next), hasGridChanges(next)),
    [onRowsChange, rows],
  );
  const selectMaterial = useCallback(
    (option: MasterPickerOption) => {
      pickerApply?.(toMaterialPatch(option) as unknown as Partial<T>);
      setPickerApply(null);
    },
    [pickerApply],
  );

  return (
    <Box component="section" aria-label={title} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1, px: { xs: 1.5, sm: 2 }, py: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mr: 'auto' }}>
          {title}
        </Typography>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon fontSize="small" />}
          disabled={disabled}
          onClick={() => gridRef.current?.addRow()}
        >
          {addLabel}
        </Button>
        <Button
          size="small"
          variant="outlined"
          color="error"
          startIcon={<DeleteOutlinedIcon fontSize="small" />}
          disabled={disabled || selectedRowIds.length === 0}
          onClick={() => gridRef.current?.deleteSelectedRows()}
        >
          삭제
        </Button>
      </Box>
      <Box sx={{ height: 240, minWidth: 0, overflow: 'hidden', px: 1, pb: 1 }}>
        <F1Grid
          ref={gridRef}
          ariaLabel={ariaLabel}
          storageKey={storageKey}
          rows={rows}
          columns={columns}
          rowKey="rowId"
          createRow={createRow}
          onChangesChange={handleChangesChange}
          onSelectionChange={setSelectedRowIds}
          showCheckbox={!disabled}
          height="100%"
          minHeight={200}
          allowAddRowInContextMenu={!disabled}
          allowDuplicateRowInContextMenu={false}
          allowDeleteRowInContextMenu={!disabled}
          disableContextMenu={disabled}
          canExportExcel={false}
        />
      </Box>
      <MaterialPickerDialog
        open={pickerApply !== null && !disabled}
        search={searchWorkStandardMaterials}
        onClose={() => setPickerApply(null)}
        onChange={selectMaterial}
      />
    </Box>
  );
}

export function WorkStandardSubMaterialTab({
  subMaterialRows,
  setProductRows,
  disabled = false,
  onSubMaterialRowsChange,
  onSetProductRowsChange,
}: Props) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, gap: 1, pb: 1 }}>
      <MaterialGridSection
        title="부재료"
        addLabel="부재료 추가"
        ariaLabel="부재료 목록"
        storageKey="work-standard-sub-material-grid-v1"
        rows={subMaterialRows}
        disabled={disabled}
        createRow={createSubMaterialRow}
        buildColumns={createSubMaterialColumns}
        onRowsChange={onSubMaterialRowsChange}
      />
      <MaterialGridSection
        title="셋트제품"
        addLabel="셋트제품 추가"
        ariaLabel="셋트제품 목록"
        storageKey="work-standard-set-product-grid-v1"
        rows={setProductRows}
        disabled={disabled}
        createRow={createSetProductRow}
        buildColumns={createSetProductColumns}
        onRowsChange={onSetProductRowsChange}
      />
    </Box>
  );
}

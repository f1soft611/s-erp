import { useCallback, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { Alert, Box, Button } from '@mui/material';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridColumn,
  type F1GridRef,
  type F1GridRowId,
} from '../../../../shared/components/f1-grid';
import { MaterialSelectDialog, type MaterialPickerOption } from '../../../../shared/components/material-picker';
import { WorkStandardGridHeader } from './WorkStandardGridHeader';
import { hasGridChanges, resolveActiveRows } from '../data/workStandardRows';
import {
  createSetProductColumns,
  createSetProductRow,
  createSubMaterialColumns,
  createSubMaterialRow,
  toMaterialPatch,
  type OpenRowMaterialPicker,
} from '../data/workStandardSubMaterial';
import type { F1GridOption } from '../../../../shared/components/f1-grid';
import type {
  WorkStandardProcessRow,
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';

type SectionProps<T extends { rowId: string; materialCode: string }> = {
  title: string;
  description: string;
  addLabel: string;
  ariaLabel: string;
  storageKey: string;
  rows: T[];
  disabled: boolean;
  createRow: () => T;
  materialTypeCodes: string[];
  includeParentContext?: boolean;
  treeView?: boolean;
  buildColumns: (options: {
    disabled: boolean;
    onOpenMaterialPicker: OpenRowMaterialPicker<T>;
  }) => F1GridColumn<T>[];
  onRowsChange?: (rows: T[], dirty: boolean) => void;
};

function MaterialGridSection<T extends { rowId: string; materialCode: string }>({
  title,
  description,
  addLabel,
  ariaLabel,
  storageKey,
  rows,
  disabled,
  createRow,
  materialTypeCodes,
  includeParentContext = false,
  treeView = false,
  buildColumns,
  onRowsChange,
}: SectionProps<T>) {
  const gridRef = useRef<F1GridRef<T> | null>(null);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [pickerApply, setPickerApply] = useState<((changes: Partial<T>) => void) | null>(null);
  const [addPickerOpen, setAddPickerOpen] = useState(false);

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
    (option: MaterialPickerOption) => {
      pickerApply?.(toMaterialPatch(option) as unknown as Partial<T>);
      setPickerApply(null);
    },
    [pickerApply],
  );
  const addMaterials = useCallback(
    (options: MaterialPickerOption[]) => {
      options.forEach((option) => {
        gridRef.current?.addRow(toMaterialPatch(option) as unknown as Partial<T>);
      });
      setAddPickerOpen(false);
    },
    [],
  );

  return (
    <Box component="section" aria-label={title} sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, minWidth: 0 }}>
      <WorkStandardGridHeader title={title} description={description}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon fontSize="small" />}
          disabled={disabled}
          onClick={() => setAddPickerOpen(true)}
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
      </WorkStandardGridHeader>
      <Box sx={{ flex: '1 0 320px', minHeight: 320, minWidth: 0, overflow: 'hidden' }}>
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
          minHeight={320}
          allowAddRowInContextMenu={!disabled}
          allowDuplicateRowInContextMenu={false}
          allowDeleteRowInContextMenu={!disabled}
          disableContextMenu={disabled}
          canExportExcel={false}
        />
      </Box>
      <MaterialSelectDialog
        open={pickerApply !== null && !disabled}
        materialTypeCodes={materialTypeCodes}
        includeParentContext={includeParentContext}
        treeView={treeView}
        onClose={() => setPickerApply(null)}
        onChange={selectMaterial}
      />
      <MaterialSelectDialog
        open={addPickerOpen && !disabled}
        selectionMode="multiple"
        materialTypeCodes={materialTypeCodes}
        includeParentContext={includeParentContext}
        treeView={treeView}
        onClose={() => setAddPickerOpen(false)}
        onApply={addMaterials}
      />
    </Box>
  );
}

/** 공정절차 탭의 공정 이름을 중복 없이 입력 순서대로 선택지로 만든다. */
function toProcessOptions(processRows: WorkStandardProcessRow[]): F1GridOption[] {
  const names = new Set<string>();
  processRows.forEach((row) => {
    const name = row.processName.trim();
    if (name) names.add(name);
  });
  return Array.from(names, (name) => ({ value: name, label: name }));
}

type TabProps = {
  /** 공정절차 탭에 입력된 공정 행. 소모공정 선택지로 쓴다. */
  processRows: WorkStandardProcessRow[];
  /** 공통코드 WORK_STANDARD_BOM_TYPE 중 해당 탭의 항목. */
  bomTypeOptions: F1GridOption[];
  disabled?: boolean;
};

const TAB_BODY_SX = { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0 } as const;

/** 셋트제품은 품목구분이 셋트인 품목에서만 입력한다. */
export const SET_MATERIAL_DIVISION = 'SET';
export const SET_PRODUCT_DIVISION_NOTICE = "셋트제품은 품목구분이 '셋트'인 품목에서만 입력할 수 있습니다.";

export function WorkStandardSubMaterialTab({
  subMaterialRows,
  processRows,
  bomTypeOptions,
  disabled = false,
  onSubMaterialRowsChange,
}: TabProps & {
  subMaterialRows: WorkStandardSubMaterialRow[];
  onSubMaterialRowsChange?: (rows: WorkStandardSubMaterialRow[], dirty: boolean) => void;
}) {
  const processOptions = useMemo(() => toProcessOptions(processRows), [processRows]);
  const buildSubMaterialColumns = useCallback(
    (options: { disabled: boolean; onOpenMaterialPicker: OpenRowMaterialPicker<WorkStandardSubMaterialRow> }) =>
      createSubMaterialColumns({ ...options, processOptions, bomTypeOptions }),
    [processOptions, bomTypeOptions],
  );
  return (
    <Box sx={TAB_BODY_SX}>
      <MaterialGridSection
        title="부재료"
        description="부재료를 추가하고 소요량과 소모공정을 입력하세요."
        addLabel="부재료 추가"
        ariaLabel="부재료 목록"
        storageKey="work-standard-sub-material-grid-v1"
        rows={subMaterialRows}
        disabled={disabled}
        createRow={createSubMaterialRow}
        materialTypeCodes={['SUB']}
        buildColumns={buildSubMaterialColumns}
        onRowsChange={onSubMaterialRowsChange}
      />
    </Box>
  );
}

export function WorkStandardSetProductTab({
  setProductRows,
  processRows,
  bomTypeOptions,
  disabled = false,
  materialDivisionCode,
  onSetProductRowsChange,
}: TabProps & {
  setProductRows: WorkStandardSetProductRow[];
  /** 작업표준서 품목의 품목구분. 셋트(SET)가 아니면 입력이 잠긴다. */
  materialDivisionCode?: string;
  onSetProductRowsChange?: (rows: WorkStandardSetProductRow[], dirty: boolean) => void;
}) {
  const setAllowed = materialDivisionCode === SET_MATERIAL_DIVISION;
  const processOptions = useMemo(() => toProcessOptions(processRows), [processRows]);
  const buildSetProductColumns = useCallback(
    (options: { disabled: boolean; onOpenMaterialPicker: OpenRowMaterialPicker<WorkStandardSetProductRow> }) =>
      createSetProductColumns({ ...options, processOptions, bomTypeOptions }),
    [processOptions, bomTypeOptions],
  );
  return (
    <Box sx={TAB_BODY_SX}>
      {setAllowed ? null : (
        <Alert severity="info" sx={{ mb: 1 }}>
          {SET_PRODUCT_DIVISION_NOTICE}
        </Alert>
      )}
      <MaterialGridSection
        title="셋트제품"
        description="셋트제품 구성품을 추가하고 소요량과 소모공정을 입력하세요."
        addLabel="셋트제품 추가"
        ariaLabel="셋트제품 목록"
        storageKey="work-standard-set-product-grid-v1"
        rows={setProductRows}
        disabled={disabled || !setAllowed}
        createRow={createSetProductRow}
        materialTypeCodes={['PRODUCT']}
        includeParentContext
        treeView
        buildColumns={buildSetProductColumns}
        onRowsChange={onSetProductRowsChange}
      />
    </Box>
  );
}

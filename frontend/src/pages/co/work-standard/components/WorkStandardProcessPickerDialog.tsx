import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Radio } from '@mui/material';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { F1Tree, type F1GridColumn, type F1GridRowId } from '../../../../shared/components/f1-grid';
import { PROCESS_FLAG_COLUMNS } from '../../../pr/process/types/processManagement.types';
import { getWorkStandardProcessOptions } from '../services/workStandard.service';
import type { WorkStandardProcessOption } from '../types/workStandard.types';

type ProcessTreeRow = {
  id: string;
  parentId: string | null;
  name: string;
  description: string;
  productionOutsource: boolean;
  purchaseOutsource: boolean;
  inspection: boolean;
  packing: boolean;
  stockManagement: boolean;
  previousStockOut: boolean;
  finalProcess: boolean;
  plannedEquipment: boolean;
  actualEquipmentRequired: boolean;
  inactive: boolean;
  selector: string;
  processMapId?: number;
  option?: WorkStandardProcessOption;
};

type Props = {
  selectionMode: 'multiple' | 'single';
  selectedProcessMapId?: number | null;
  onClose: () => void;
  onConfirm: (options: WorkStandardProcessOption[]) => void;
};

export function WorkStandardProcessPickerDialog({
  selectionMode,
  selectedProcessMapId,
  onClose,
  onConfirm,
}: Props) {
  const [options, setOptions] = useState<WorkStandardProcessOption[]>([]);
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(selectedProcessMapId === null || selectedProcessMapId === undefined ? [] : [String(selectedProcessMapId)]),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const selectedOptions = useMemo(
    () => options.filter((option) => selectedIds.has(String(option.processMapId))),
    [options, selectedIds],
  );
  const rows = useMemo(() => {
    const treeRows: ProcessTreeRow[] = [];
    const groupIds = new Set<number>();
    options.forEach((option) => {
      if (!groupIds.has(option.groupId)) {
        groupIds.add(option.groupId);
        treeRows.push({
          id: `g:${option.groupId}`,
          parentId: null,
          name: option.groupName,
          description: '',
          productionOutsource: false,
          purchaseOutsource: false,
          inspection: false,
          packing: false,
          stockManagement: false,
          previousStockOut: false,
          finalProcess: false,
          plannedEquipment: false,
          actualEquipmentRequired: false,
          inactive: false,
          selector: '',
        });
      }
      treeRows.push({
        id: `m:${option.processMapId}`,
        parentId: `g:${option.groupId}`,
        name: option.processName,
        description: option.description ?? '',
        productionOutsource: option.productionOutsource,
        purchaseOutsource: option.purchaseOutsource,
        inspection: option.inspection,
        packing: option.packing,
        stockManagement: option.stockManagement,
        previousStockOut: option.previousStockOut,
        finalProcess: option.finalProcess,
        plannedEquipment: option.plannedEquipment,
        actualEquipmentRequired: option.actualEquipmentRequired,
        inactive: option.inactive,
        selector: String(option.processMapId),
        processMapId: option.processMapId,
        option,
      });
    });
    return treeRows;
  }, [options]);
  const columns = useMemo<F1GridColumn<ProcessTreeRow>[]>(
    () => [
      { field: 'name', headerName: '작업장 / 공정', width: 220, editable: false },
      ...(selectionMode === 'single'
        ? [{
            field: 'selector' as const,
            headerName: '선택',
            width: 64,
            align: 'center' as const,
            editable: false,
            renderCell: ({ row }: { row: ProcessTreeRow }) =>
              row.option ? (
                <Radio
                  checked={selectedIds.has(String(row.processMapId))}
                  onChange={() => setSelectedIds(new Set([String(row.processMapId)]))}
                  slotProps={{ input: { 'aria-label': `${row.option.groupName} / ${row.option.processName}` } }}
                  size="small"
                />
              ) : null,
          }]
        : []),
      { field: 'description', headerName: '설명', width: 180, editable: false },
      ...PROCESS_FLAG_COLUMNS.map(([field, headerName]): F1GridColumn<ProcessTreeRow> => ({
        field,
        headerName,
        type: 'checkbox',
        width: 100,
        align: 'center',
        editable: false,
        syncWithTreeCheckbox: false,
      })),
      {
        field: 'inactive',
        headerName: '미사용',
        type: 'checkbox',
        width: 80,
        align: 'center',
        editable: false,
        syncWithTreeCheckbox: false,
      },
    ],
    [selectedIds, selectionMode],
  );

  useEffect(() => {
    let active = true;
    getWorkStandardProcessOptions()
      .then((result) => {
        if (active) setOptions(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '공정 목록을 조회하지 못했습니다.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTreeCheckboxChange = useCallback((ids: F1GridRowId[]) => {
    const checked = new Set(ids.map(String));
    setSelectedIds(
      new Set(options
        .filter((option) => checked.has(`m:${option.processMapId}`))
        .map((option) => String(option.processMapId))),
    );
  }, [options]);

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
          <Button
            variant="contained"
            disabled={loading || Boolean(error) || selectedOptions.length === 0}
            onClick={() => onConfirm(selectedOptions)}
          >
            {selectionMode === 'multiple' ? `${selectedOptions.length}건 추가` : '선택'}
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
          <Alert severity="info">
            선택할 공정이 없습니다. 공정관리에서 작업장과 공정을 먼저 등록해 주세요.
          </Alert>
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Box sx={{ height: 420, minWidth: 0 }}>
            <F1Tree
              ariaLabel="공정 선택 트리"
              rows={rows}
              columns={columns}
              rowKey="id"
              parentKey="parentId"
              treeColumn="name"
              storageKey="work-standard-process-picker-v1"
              defaultExpandAll
              showCheckbox={false}
              treeCheckbox={selectionMode === 'multiple'}
              height="100%"
              canExportExcel={false}
              disableContextMenu
              onTreeCheckboxChange={selectionMode === 'multiple' ? handleTreeCheckboxChange : undefined}
            />
          </Box>
        ) : null}
      </Box>
    </CommonDialog>
  );
}

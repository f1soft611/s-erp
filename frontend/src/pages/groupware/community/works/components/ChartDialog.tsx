import { useEffect, useState } from 'react';
import { Button, MenuItem, Stack, TextField } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { CHART_TYPES, groupColumns, sumColumns } from '../data/worksCharts';
import type { WorksChartSpec, WorksChartType, WorksColumn } from '../types/works.types';

type Props = {
  open: boolean;
  title: string;
  columns: WorksColumn[];
  initial: WorksChartSpec | null;
  onClose: () => void;
  onSave: (spec: WorksChartSpec) => void;
};

export function ChartDialog({ open, title, columns, initial, onClose, onSave }: Props) {
  const [group, setGroup] = useState(0);
  const [sum, setSum] = useState(0);
  const [type, setType] = useState<WorksChartType>('BAR');

  useEffect(() => {
    if (!open) return;
    setGroup(initial?.groupColumnId ?? groupColumns(columns)[0]?.columnId ?? 0);
    setSum(initial?.measure === 'SUM' ? (initial.sumColumnId ?? 0) : 0);
    setType(initial?.type ?? 'BAR');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- 열 때만 처음 값을 채운다.

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={title}
      size="xs"
      actions={
        <>
          <Button
            variant="contained"
            disabled={!group}
            onClick={() => onSave({ groupColumnId: group, measure: sum ? 'SUM' : 'COUNT', sumColumnId: sum || null, type })}
          >
            저장
          </Button>
          <Button onClick={onClose}>취소</Button>
        </>
      }
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField select size="small" margin="none" label="기준 컬럼" value={group || ''} onChange={(event) => setGroup(Number(event.target.value))}>
          {groupColumns(columns).map((column) => (
            <MenuItem key={column.columnId} value={column.columnId}>{column.name}</MenuItem>
          ))}
        </TextField>
        <TextField select size="small" margin="none" label="값" value={sum} onChange={(event) => setSum(Number(event.target.value))}>
          <MenuItem value={0}>건수</MenuItem>
          {sumColumns(columns).map((column) => (
            <MenuItem key={column.columnId} value={column.columnId}>{`${column.name} 합계`}</MenuItem>
          ))}
        </TextField>
        <TextField select size="small" margin="none" label="모양" value={type} onChange={(event) => setType(event.target.value as WorksChartType)}>
          {CHART_TYPES.map((item) => (
            <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>
          ))}
        </TextField>
      </Stack>
    </CommonDialog>
  );
}

import { Box } from '@mui/material';
import { F1Grid } from '../../../../shared/components/f1-grid';
import { PROCESS_COLUMNS } from '../data/processDefect.columns';
import type { DefectProcessRow } from '../types/processDefect.types';

type Props = {
  rows: DefectProcessRow[];
  loading: boolean;
  disabled: boolean;
  onSelect: (processId: number) => void;
};

/** 공정 목록(조회 전용). 공정관리 화면에서 등록·수정한다. */
export function ProcessList({ rows, loading, disabled, onSelect }: Props) {
  return (
    <Box sx={{ height: '100%', minWidth: 0 }}>
      <F1Grid
        ariaLabel="공정 목록"
        storageKey="process-defect-process-list-v2"
        rows={rows}
        columns={PROCESS_COLUMNS}
        rowKey="processId"
        height="100%"
        rowHeight={44}
        loading={loading}
        showCheckbox={false}
        selectionMode="row"
        multiSelect={false}
        isRowSelectable={() => !disabled}
        rowFormPlugin={{ enabled: false }}
        disableContextMenu
        onSelectionChange={(ids) => {
          const id = ids[0];
          if (id !== undefined) onSelect(Number(id));
        }}
      />
    </Box>
  );
}

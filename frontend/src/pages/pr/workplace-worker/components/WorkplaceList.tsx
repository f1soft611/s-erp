import { Box } from '@mui/material';
import { F1Grid } from '../../../../shared/components/f1-grid';
import { WORKPLACE_COLUMNS } from '../data/workplaceWorker.columns';
import type { WorkplaceRow } from '../types/workplaceWorker.types';

type Props = {
  rows: WorkplaceRow[];
  loading: boolean;
  disabled: boolean;
  onSelect: (groupId: number) => void;
};

/** 작업장 목록(조회 전용). 공정관리 화면에서 등록·수정한다. */
export function WorkplaceList({ rows, loading, disabled, onSelect }: Props) {
  return (
    <Box sx={{ height: '100%', minWidth: 0 }}>
      <F1Grid
        ariaLabel="작업장 목록"
        storageKey="workplace-worker-workplace-list-v2"
        rows={rows}
        columns={WORKPLACE_COLUMNS}
        rowKey="groupId"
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

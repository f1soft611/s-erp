import { type RefObject } from 'react';
import { Box } from '@mui/material';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../shared/components/f1-grid';
import { PROCESS_DEFECT_LINK_COLUMNS } from '../data/processDefect.columns';
import type { ProcessDefectLinkRow } from '../types/processDefect.types';

type Props = {
  gridRef: RefObject<F1GridRef<ProcessDefectLinkRow> | null>;
  rows: ProcessDefectLinkRow[];
  loading: boolean;
  gridKey: number;
  onChanges: (changes: F1GridChanges<ProcessDefectLinkRow>) => void;
  onSelectionChange: (ids: (string | number)[]) => void;
};

/** 공정에 연결된 불량항목 그리드. 이름·단위는 읽기 전용(불량항목 관리에서만 바뀐다), 체크 후 삭제만 한다. */
export function ProcessDefectLinkGrid({ gridRef, rows, loading, gridKey, onChanges, onSelectionChange }: Props) {
  return (
    <Box sx={{ height: '100%', minWidth: 0 }}>
      <F1Grid
        key={gridKey}
        ref={gridRef}
        ariaLabel="연결된 불량항목"
        storageKey="process-defect-link-grid-v2"
        rows={rows}
        columns={PROCESS_DEFECT_LINK_COLUMNS}
        rowKey="mapId"
        height="100%"
        rowHeight={44}
        loading={loading}
        showCheckbox
        allowAddRowInContextMenu={false}
        allowDuplicateRowInContextMenu={false}
        onChangesChange={onChanges}
        onSelectionChange={onSelectionChange}
        disableContextMenu
      />
    </Box>
  );
}

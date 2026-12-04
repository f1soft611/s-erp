import { useMemo, type RefObject } from 'react';
import { Box } from '@mui/material';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../shared/components/f1-grid';
import { createWorkplaceWorkerColumns } from '../data/workplaceWorker.columns';
import type { WorkplaceWorkerRow } from '../types/workplaceWorker.types';

type Props = {
  gridRef: RefObject<F1GridRef<WorkplaceWorkerRow> | null>;
  rows: WorkplaceWorkerRow[];
  loading: boolean;
  saving: boolean;
  canUpdate: boolean;
  gridKey: number;
  onChanges: (changes: F1GridChanges<WorkplaceWorkerRow>) => void;
  onSelectionChange: (ids: (string | number)[]) => void;
  onValidationErrors: (message: string) => void;
};

/** 작업장에 소속된 작업자 그리드. 부서·작업자명은 읽기 전용, 조장만 편집할 수 있다. */
export function WorkerGrid({ gridRef, rows, loading, saving, canUpdate, gridKey, onChanges, onSelectionChange, onValidationErrors }: Props) {
  const busy = loading || saving;
  const columns = useMemo(() => createWorkplaceWorkerColumns({ canEdit: () => canUpdate && !busy }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- canEdit은 매 렌더 새로 만들어지는 함수라 의존성에 넣으면 메모이제이션이 무의미해진다.
    [canUpdate, busy]);

  return (
    <Box sx={{ height: '100%', minWidth: 0 }}>
      <F1Grid
        key={gridKey}
        ref={gridRef}
        ariaLabel="작업장 작업자"
        storageKey="workplace-worker-grid-v2"
        rows={rows}
        columns={columns}
        rowKey="mapId"
        height="100%"
        rowHeight={44}
        loading={loading}
        showCheckbox
        allowAddRowInContextMenu={false}
        allowDuplicateRowInContextMenu={false}
        onChangesChange={onChanges}
        onSelectionChange={onSelectionChange}
        onValidationErrors={(errors) => onValidationErrors(errors.map((item) => item.message).join('\n'))}
        disableContextMenu
      />
    </Box>
  );
}

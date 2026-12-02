import { useMemo } from 'react';
import { F1Grid } from '../../../../../shared/components/f1-grid';
import type { WorkStandardStatusRow } from '../../types/workStandard.types';
import { createWorkStandardStatusColumns } from '../data/workStandardStatusColumns';

type Props = {
  rows: WorkStandardStatusRow[];
  loading: boolean;
  canExportExcel: boolean;
  onOpen: (row: WorkStandardStatusRow) => void;
  highlightKeyword?: string;
};

export function WorkStandardStatusGrid({ rows, loading, canExportExcel, onOpen, highlightKeyword }: Props) {
  const columns = useMemo(() => createWorkStandardStatusColumns({ onOpen }), [onOpen]);

  return (
    <F1Grid
      ariaLabel="작업표준서 현황 목록"
      columns={columns}
      storageKey="workStandardStatusGrid"
      rowKey="workStandardId"
      rows={rows}
      highlightKeyword={highlightKeyword}
      loading={loading}
      selectionMode="row"
      selectRowOnContextMenu={false}
      allowAddRowInContextMenu={false}
      allowDuplicateRowInContextMenu={false}
      allowDeleteRowInContextMenu={false}
      canExportExcel={canExportExcel}
      height="100%"
      minHeight={320}
    />
  );
}

import type { F1GridColumn } from '../../../../shared/components/f1-grid';
import type { WorkplaceRow, WorkplaceWorkerRow } from '../types/workplaceWorker.types';

/** 좌측 작업장 목록(조회 전용). */
export const WORKPLACE_COLUMNS: F1GridColumn<WorkplaceRow>[] = [
  { field: 'groupId', headerName: 'No', type: 'rownumber', width: 48, align: 'center', editable: false },
  { field: 'name', headerName: '작업장', flex: 1, width: 160, editable: false },
  { field: 'workerCount', headerName: '설정인원', type: 'number', decimalPlaces: 0, width: 90, align: 'center', editable: false },
];

type WorkerColumnOptions = {
  canEdit: (row: WorkplaceWorkerRow) => boolean;
};

/** 우측 작업자 그리드. 부서·작업자명은 읽기 전용(작업자 추가 도움창으로만 바뀐다), 조장만 편집 가능하다. */
export function createWorkplaceWorkerColumns({ canEdit }: WorkerColumnOptions): F1GridColumn<WorkplaceWorkerRow>[] {
  return [
    { field: 'mapId', headerName: 'No', type: 'rownumber', width: 48, align: 'center', editable: false },
    { field: 'departmentNm', headerName: '부서', width: 140, editable: false },
    { field: 'userNm', headerName: '작업자', flex: 1, width: 140, editable: false },
    { field: 'teamLeader', headerName: '조장', type: 'checkbox', width: 80, align: 'center', editable: canEdit },
  ];
}

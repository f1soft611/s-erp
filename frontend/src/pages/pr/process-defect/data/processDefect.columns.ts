import type { F1GridColumn } from '../../../../shared/components/f1-grid';
import type { DefectItemRow, DefectProcessRow, ProcessDefectLinkRow, UnitOption } from '../types/processDefect.types';

const USE_AT_OPTIONS = [
  { value: 'Y', label: '사용' },
  { value: 'N', label: '미사용' },
];

/** 좌측 공정 목록(조회 전용). 공정관리 화면에서 등록·수정한다. */
export const PROCESS_COLUMNS: F1GridColumn<DefectProcessRow>[] = [
  { field: 'processId', headerName: 'No', type: 'rownumber', width: 48, align: 'center', editable: false },
  { field: 'name', headerName: '공정', flex: 1, width: 160, editable: false },
  { field: 'linkedDefectItemCount', headerName: '연결 건수', type: 'number', decimalPlaces: 0, width: 90, align: 'center', editable: false },
];

/** 우측 연결 불량항목 그리드. 이름·단위는 읽기 전용(불량항목 관리에서만 바뀐다), 체크 후 삭제만 한다. */
export const PROCESS_DEFECT_LINK_COLUMNS: F1GridColumn<ProcessDefectLinkRow>[] = [
  { field: 'mapId', headerName: 'No', type: 'rownumber', width: 48, align: 'center', editable: false },
  { field: 'name', headerName: '불량항목', flex: 1, width: 160, editable: false },
  { field: 'unitCode', headerName: '단위', width: 90, align: 'center', editable: false },
];

type DefectItemColumnOptions = {
  canEdit: (row: DefectItemRow) => boolean;
  unitOptions: UnitOption[];
};

/** 불량항목 관리 다이얼로그 그리드. */
export function createDefectItemColumns({ canEdit, unitOptions }: DefectItemColumnOptions): F1GridColumn<DefectItemRow>[] {
  return [
    { field: 'id', headerName: 'No', type: 'rownumber', width: 48, align: 'center', editable: false },
    {
      field: 'name', headerName: '불량항목', flex: 1, width: 200, editable: canEdit, required: true,
      validate: (value) => (typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 100
        ? true : '이름은 1~100자로 입력해 주세요.'),
    },
    {
      field: 'unitCode', headerName: '단위', type: 'select', width: 120, align: 'center', editable: canEdit, required: true,
      options: unitOptions.map((option) => ({ value: option.itemCode, label: option.itemNm })),
      validate: (value) => (typeof value === 'string' && value.trim().length > 0 ? true : '단위를 선택해 주세요.'),
    },
    {
      field: 'useAt', headerName: '사용여부', type: 'select', width: 100, align: 'center',
      editable: canEdit, options: USE_AT_OPTIONS, required: true,
    },
    { field: 'linkedProcessCount', headerName: '연결 공정 수', type: 'number', decimalPlaces: 0, width: 100, align: 'center', editable: false },
  ];
}

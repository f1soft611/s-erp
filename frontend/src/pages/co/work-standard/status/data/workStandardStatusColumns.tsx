import { Link } from '@mui/material';
import { F1GridHighlightText } from '../../../../../shared/components/f1-grid';
import type { F1GridColumn } from '../../../../../shared/components/f1-grid/types/grid.types';
import type { WorkStandardStatusRow } from '../../types/workStandard.types';

type Options = {
  onOpen?: (row: WorkStandardStatusRow) => void;
};

const textColumn = (
  field: keyof WorkStandardStatusRow,
  headerName: string,
  width: number,
  align: 'left' | 'center' = 'left',
): F1GridColumn<WorkStandardStatusRow> => ({
  field,
  headerName,
  type: 'text',
  width,
  align,
  editable: false,
  search: { hidden: true },
});

export function createWorkStandardStatusColumns({ onOpen }: Options = {}): F1GridColumn<WorkStandardStatusRow>[] {
  return [
    {
      field: 'workStandardId',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      search: { hidden: true },
      form: { hidden: true },
    },
    {
      field: 'workStandardNo',
      headerName: '작업표준서 번호',
      type: 'text',
      width: 150,
      pinned: 'left',
      editable: false,
      align: 'center',
      highlightSearch: true,
      search: { hidden: true },
      renderCell: onOpen
        ? ({ row, highlightKeyword }) => (
            <Link
              component="button"
              type="button"
              underline="hover"
              onClick={(event) => {
                event.stopPropagation();
                onOpen(row);
              }}
              sx={{ fontWeight: 700 }}
            >
              <F1GridHighlightText text={row.workStandardNo} keyword={highlightKeyword} />
            </Link>
          )
        : undefined,
    },
    { ...textColumn('managementNo', '관리번호', 130, 'center'), highlightSearch: true },
    { ...textColumn('materialCode', '품목코드', 100, 'center'), highlightSearch: true },
    { ...textColumn('materialName', '품목명', 260), highlightSearch: true },
    textColumn('itemKindLabel', '구분', 70, 'center'),
    { ...textColumn('revision', 'Rev', 60, 'center'), type: 'number' },
    textColumn('changeType', '변경구분', 130, 'center'),
    { ...textColumn('applyStartDt', '적용시작일', 100, 'center'), type: 'date' },
    { ...textColumn('applyEndDt', '적용종료일', 100, 'center'), type: 'date' },
    { ...textColumn('establishedDt', '제정일자', 100, 'center'), type: 'date' },
    { ...textColumn('revisedDt', '개정일자', 100, 'center'), type: 'date' },
    textColumn('productionManager', '생산책임자', 100, 'center'),
    textColumn('createdBy', '등록자', 90, 'center'),
    textColumn('createdAt', '등록일시', 140, 'center'),
  ];
}

import Chip from '@mui/material/Chip';
import type { F1GridColumn } from '../../../shared/components/f1-grid';
import type { BomRow, PackagingRow, ProcessPlanRow } from './types';

export const packagingColumns: F1GridColumn<PackagingRow>[] = [
  { field: 'productCode', headerName: '품번', width: 100 },
  { field: 'productName', headerName: '품목명', width: 180 },
  { field: 'spec', headerName: '규격', width: 120 },
  { field: 'unit', headerName: '단위', width: 70, align: 'center' },
  {
    field: 'groupName',
    headerName: '품군',
    width: 160,
    renderCell: ({ row }) => <Chip size="small" label={row.groupName} variant="outlined" />,
  },
  { field: 'customerName', headerName: '고객명', width: 170 },
  {
    field: 'qty', headerName: '수량(EA)', width: 110, align: 'right', type: 'number', editable: true,
  },
  { field: 'deliveryDt', headerName: '납기일', width: 110, type: 'date', editable: true },
  { field: 'remark', headerName: '비고', flex: 1, editable: true },
];

export function buildProcessPlanColumns(
  editable: boolean,
  onPlateCountChange: (rowId: string, plateCount: number) => void,
): F1GridColumn<ProcessPlanRow>[] {
  return [
    { field: 'groupName', headerName: '품군(반제품)', width: 200 },
    { field: 'productCount', headerName: '포함 제품수', width: 100, align: 'right' },
    { field: 'totalQty', headerName: '합계 수량(EA)', width: 130, align: 'right' },
    {
      field: 'plateCount',
      headerName: '판수(PLATE)',
      width: 120,
      align: 'right',
      type: 'number',
      editable,
      onValueChange: (row, value) => {
        const plateCount = Number(value) || 0;
        onPlateCountChange(row.rowId, plateCount);
        return { plateCount };
      },
    },
    { field: 'remark', headerName: '비고', flex: 1, editable },
  ];
}

export const bomColumns: F1GridColumn<BomRow>[] = [
  {
    field: 'category',
    headerName: '구분',
    width: 90,
    renderCell: ({ row }) => (
      <Chip
        size="small"
        label={row.category}
        color={row.category === '원자재' ? 'primary' : row.category === '부자재' ? 'secondary' : 'default'}
        variant="outlined"
      />
    ),
  },
  { field: 'materialCode', headerName: '품번', width: 110 },
  { field: 'materialName', headerName: '품목명', width: 180 },
  { field: 'spec', headerName: '규격', width: 110 },
  { field: 'unit', headerName: '단위', width: 70, align: 'center' },
  {
    field: 'requiredQty', headerName: '계획소요량', width: 120, align: 'right',
  },
  { field: 'remark', headerName: '비고', flex: 1 },
];

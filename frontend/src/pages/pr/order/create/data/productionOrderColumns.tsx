import Link from '@mui/material/Link';
import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import type {
  ProductionBatchItem,
  ProductionMaterialSummary,
  ProductionPackageItem,
} from '../types/productionOrder.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('pr.productionOrder');

const SOURCE_TYPE_OPTIONS = [
  { value: 'SALES_ORDER', label: '수주참조' },
  { value: 'DIRECT', label: '직접선택' },
];

/** 'Y'/'N' 체크박스 칸 공통 옵션. */
function ynColumn<T extends object>(
  field: keyof T,
  editable: boolean | ((row: T) => boolean),
): Pick<F1GridColumn<T>, 'type' | 'align' | 'editable' | 'onValueChange'> {
  return {
    type: 'checkbox',
    align: 'center',
    editable,
    onValueChange: (_row, checked) => ({ [field]: checked ? 'Y' : 'N' }) as Partial<T>,
  };
}

/** 생산일자 기간검색(현황 화면 전용) 메타데이터. 등록화면은 PageSearchArea를 쓰지 않으므로 영향 없다. */
const PRODUCTION_DT_SEARCH = {
  required: true,
  label: '생산일자',
  order: 1,
  span: 2 as const,
  group: '생산일자',
  defaultValue: {
    from: { type: 'systemDate' as const, offset: { months: -1 } },
    to: { type: 'systemDate' as const },
  },
};

export function createPackageColumns(
  editable: boolean,
  onOpenWorkStandard?: (workStandardId: number) => void,
  onEditPackage?: (row: ProductionPackageItem) => void,
  onViewPackageSource?: (row: ProductionPackageItem) => void,
): F1GridColumn<ProductionPackageItem>[] {
  const readOnly = { editable: false } as const;
  const noSearch = { search: { hidden: true } } as const;
  return [
    {
      field: 'packageNo',
      headerName: '포장계획번호',
      width: 150,
      align: 'center',
      ...readOnly,
      ...noSearch,
      renderCell: onEditPackage
        ? ({ row }) => (
          <Link
            component="button"
            type="button"
            underline="hover"
            aria-label={`${row.packageNo} 수정`}
            onClick={(event) => {
              event.stopPropagation();
              onEditPackage(row);
            }}
          >
            {row.packageNo}
          </Link>
        )
        : undefined,
    },
    { field: 'productionDt', headerName: '생산일자', type: 'date', width: 110, align: 'center', ...readOnly, search: PRODUCTION_DT_SEARCH },
    { field: 'groupMaterialName', headerName: '품군', width: 140, ...readOnly, ...noSearch },
    { field: 'materialCode', headerName: '품목코드', width: 110, align: 'center', ...readOnly, ...noSearch },
    { field: 'materialName', headerName: '품목명', width: 180, ...readOnly, ...noSearch },
    { field: 'materialSpec', headerName: '규격', width: 120, ...readOnly, ...noSearch },
    { field: 'unit', headerName: '단위', width: 64, align: 'center', ...readOnly, ...noSearch },
    { field: 'plateQty', headerName: '판당수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'plateQty'), width: 90, align: 'right', ...readOnly, ...noSearch },
    {
      field: 'sourceType',
      headerName: '출처',
      type: 'select',
      options: SOURCE_TYPE_OPTIONS,
      width: 90,
      align: 'center',
      ...readOnly,
      ...noSearch,
    },
    { field: 'orderNo', headerName: '수주번호', width: 140, align: 'center', ...readOnly, ...noSearch },
    { field: 'orderTypeName', headerName: '수주구분', width: 100, align: 'center', ...readOnly, ...noSearch },
    { field: 'customerName', headerName: '거래처', width: 140, ...readOnly, ...noSearch },
    {
      field: 'workStandardNo',
      headerName: '작업표준서번호',
      width: 150,
      align: 'center',
      editable: false,
      ...noSearch,
      renderCell: onOpenWorkStandard
        ? ({ row }) => (row.workStandardId && row.workStandardNo ? (
          <Link
            component="button"
            type="button"
            underline="hover"
            aria-label={`${row.workStandardNo} 작업표준서 보기`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenWorkStandard(row.workStandardId as number);
            }}
          >
            {row.workStandardNo}
          </Link>
        ) : (row.workStandardNo ?? '-'))
        : undefined,
    },
    {
      field: 'qtyEa',
      headerName: '생산량(EA)',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'qtyEa'),
      width: 110,
      align: 'right',
      editable,
      required: true,
      min: 0,
      validate: (value) => (Number(value) > 0 ? true : '생산량은 0보다 커야 합니다.'),
      ...noSearch,
    },
    {
      field: 'deliveryDt',
      headerName: '납기일',
      type: 'date',
      width: 120,
      // 수주참조 행은 수주의 납기일을 그대로 보여 준다(담을 때 반영). 직접추가 행만 직접 수정한다.
      editable: (row) => editable && row.sourceType === 'DIRECT',
      ...noSearch,
    },
    {
      field: 'remark',
      headerName: '비고',
      width: 180,
      editable,
      validate: (value) => (String(value ?? '').trim().length <= 500 ? true : '비고는 500자 이내로 입력해 주세요.'),
      ...noSearch,
    },
    { field: 'cancelAt', headerName: '취소', width: 72, ...ynColumn<ProductionPackageItem>('cancelAt', editable), ...noSearch },
    {
      field: 'outsourcedAt',
      headerName: '외주발주',
      width: 90,
      ...ynColumn<ProductionPackageItem>('outsourcedAt', editable),
      ...noSearch,
    },
    { field: 'equipmentName', headerName: '포장설비', width: 120, editable: false, ...noSearch },
    ...(onViewPackageSource ? [buildPackageSourceColumn(onViewPackageSource)] : []),
    { field: 'batchCount', headerName: '연결배치수', width: 90, align: 'center', ...readOnly, ...noSearch },
  ];
}

/** 소요자재 보기 링크 칸. 콜백이 없으면(등록화면) 배열에서 아예 제외해 내부 PK 노출을 막는다. */
function buildPackageSourceColumn(
  onViewPackageSource: (row: ProductionPackageItem) => void,
): F1GridColumn<ProductionPackageItem> {
  return {
    field: 'productionPackageId',
    headerName: '소요자재',
    width: 80,
    align: 'center',
    editable: false,
    search: { hidden: true },
    renderCell: ({ row }) => (
      <Link
        component="button"
        type="button"
        underline="hover"
        aria-label={`${row.packageNo} 소요자재 보기`}
        onClick={(event) => {
          event.stopPropagation();
          onViewPackageSource(row);
        }}
      >
        보기
      </Link>
    ),
  };
}

export function createBatchColumns(
  editable: boolean,
  onEditBatch?: (row: ProductionBatchItem) => void,
  onViewBatchSource?: (row: ProductionBatchItem) => void,
): F1GridColumn<ProductionBatchItem>[] {
  const readOnly = { editable: false } as const;
  const noSearch = { search: { hidden: true } } as const;
  return [
    {
      field: 'batchNo',
      headerName: '배치번호',
      width: 150,
      align: 'center',
      ...readOnly,
      ...noSearch,
      renderCell: onEditBatch
        ? ({ row }) => (
          <Link
            component="button"
            type="button"
            underline="hover"
            aria-label={`${row.batchNo} 수정`}
            onClick={(event) => {
              event.stopPropagation();
              onEditBatch(row);
            }}
          >
            {row.batchNo}
          </Link>
        )
        : undefined,
    },
    { field: 'productionDt', headerName: '생산일자', type: 'date', width: 110, align: 'center', ...readOnly, search: PRODUCTION_DT_SEARCH },
    { field: 'groupMaterialName', headerName: '품군', width: 160, ...readOnly, ...noSearch },
    { field: 'groupMaterialCode', headerName: '품목코드', width: 110, align: 'center', ...readOnly, ...noSearch },
    { field: 'unit', headerName: '단위', width: 64, align: 'center', ...readOnly, ...noSearch },
    { field: 'batchSeq', headerName: '배치순번', width: 72, align: 'center', ...readOnly, ...noSearch },
    {
      field: 'batchQty',
      headerName: '배치수량',
      ...decimalColumnOptions(DECIMAL_COLUMNS, 'batchQty'),
      width: 110,
      align: 'right',
      editable,
      required: true,
      min: 0,
      validate: (value) => (Number(value) > 0 ? true : '배치수량은 0보다 커야 합니다.'),
      ...noSearch,
    },
    { field: 'qtyUnit', headerName: '배치단위', width: 80, align: 'center', ...readOnly, ...noSearch },
    { field: 'stockQty', headerName: '재고수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'stockQty'), width: 100, align: 'right', ...readOnly, ...noSearch },
    { field: 'deliveryDt', headerName: '납기일', type: 'date', width: 120, ...readOnly, ...noSearch },
    { field: 'packageCount', headerName: '연결포장계획수', width: 100, align: 'center', ...readOnly, ...noSearch },
    { field: 'cancelAt', headerName: '취소', width: 72, ...ynColumn<ProductionBatchItem>('cancelAt', false), ...noSearch },
    ...(onViewBatchSource ? [buildBatchSourceColumn(onViewBatchSource)] : []),
    { field: 'remark', headerName: '비고', width: 180, ...readOnly, ...noSearch },
  ];
}

/** 소요자재 보기 링크 칸. 콜백이 없으면(등록화면) 배열에서 아예 제외해 내부 PK 노출을 막는다. */
function buildBatchSourceColumn(
  onViewBatchSource: (row: ProductionBatchItem) => void,
): F1GridColumn<ProductionBatchItem> {
  return {
    field: 'productionBatchId',
    headerName: '소요자재',
    width: 80,
    align: 'center',
    editable: false,
    search: { hidden: true },
    renderCell: ({ row }) => (
      <Link
        component="button"
        type="button"
        underline="hover"
        aria-label={`${row.batchNo} 소요자재 보기`}
        onClick={(event) => {
          event.stopPropagation();
          onViewBatchSource(row);
        }}
      >
        보기
      </Link>
    ),
  };
}

export function createMaterialSummaryColumns(): F1GridColumn<ProductionMaterialSummary>[] {
  const readOnly = { editable: false } as const;
  return [
    { field: 'category', headerName: '구분', width: 80, align: 'center', pinned: 'left', ...readOnly },
    { field: 'sourceNo', headerName: '원천번호', width: 140, align: 'center', ...readOnly },
    { field: 'sourceName', headerName: '원천', width: 150, ...readOnly },
    { field: 'materialCode', headerName: '품번', width: 110, align: 'center', ...readOnly },
    { field: 'materialName', headerName: '품목명', width: 180, ...readOnly },
    { field: 'materialSpec', headerName: '규격', width: 120, ...readOnly },
    { field: 'unit', headerName: '단위', width: 64, align: 'center', ...readOnly },
    { field: 'plannedQty', headerName: '계획소요량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'plannedQty'), width: 110, align: 'right', ...readOnly },
    { field: 'remark', headerName: '비고', width: 160, ...readOnly },
  ];
}

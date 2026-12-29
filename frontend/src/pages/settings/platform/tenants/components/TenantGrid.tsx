import { useMemo } from 'react';
import { Button, Chip } from '@mui/material';
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';
import { DB_STATUS_LABELS } from '../data/tenantData';
import type { TenantDbStatus, TenantRow } from '../types/tenant.types';

const STATUS_COLORS: Record<TenantDbStatus, 'info' | 'success' | 'warning' | 'error'> = {
  CREATING: 'info',
  NORMAL: 'success',
  UPDATE_REQUIRED: 'warning',
  FAILED: 'error',
};

type Props = {
  rows: TenantRow[];
  loading?: boolean;
  highlightKeyword?: string;
  onDetail: (row: TenantRow) => void;
  onMigrate: (row: TenantRow) => void;
};

export function TenantGrid({ rows, loading, highlightKeyword, onDetail, onMigrate }: Props) {
  const columns = useMemo<F1GridColumn<TenantRow>[]>(() => [
    { field: 'id', type: 'rownumber', width: 60, headerName: '순번', headerAlign: 'center', align: 'center', pinned: 'left' },
    { field: 'tenantCode', headerName: '테넌트코드', width: 140, highlightSearch: true, headerAlign: 'center', align: 'center' },
    { field: 'tenantName', headerName: '테넌트명', width: 180, highlightSearch: true, headerAlign: 'center' },
    { field: 'dbName', headerName: 'DB명', width: 190, headerAlign: 'center' },
    { field: 'dbServer', headerName: 'DB 서버', width: 110, headerAlign: 'center', align: 'center' },
    {
      field: 'dbStatus', headerName: 'DB 상태', width: 130, headerAlign: 'center', align: 'center',
      renderCell: ({ row }) => <Chip size="small" variant="outlined" color={STATUS_COLORS[row.dbStatus]} label={DB_STATUS_LABELS[row.dbStatus]} />,
    },
    { field: 'appliedVersion', headerName: '적용 버전', width: 140, headerAlign: 'center', align: 'center' },
    {
      field: 'pendingCount', headerName: '마이그레이션', width: 120, headerAlign: 'center', align: 'center',
      renderCell: ({ row }) => {
        if (row.pendingCount > 0) return <Button size="small" onClick={() => onMigrate(row)}>{row.pendingCount}건 적용</Button>;
        return row.dbStatus === 'NORMAL' && row.appliedVersion !== '-' ? '최신' : '-';
      },
    },
    { field: 'use', headerName: '사용', width: 80, type: 'checkbox', editable: false, headerAlign: 'center', align: 'center' },
    {
      field: 'central', headerName: '상세', width: 90, headerAlign: 'center', align: 'center',
      renderCell: ({ row }) => <Button size="small" aria-label={`${row.tenantName} 상세`} onClick={() => onDetail(row)}>보기</Button>,
    },
  ], [onDetail, onMigrate]);

  return (
    <F1Grid
      rows={rows}
      loading={loading}
      columns={columns}
      rowKey="id"
      storageKey="settings-platform-tenant-grid"
      ariaLabel="F1-GRID 테넌트 목록"
      height="100%"
      rowHeight={32}
      showCheckbox={false}
      // 테넌트는 등록 버튼으로만 만들고 지우지 않는다.
      allowAddRowInContextMenu={false}
      allowDuplicateRowInContextMenu={false}
      allowDeleteRowInContextMenu={false}
      columnLine
      highlightKeyword={highlightKeyword}
    />
  );
}

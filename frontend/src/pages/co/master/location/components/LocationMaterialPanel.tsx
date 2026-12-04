import { useMemo, type RefObject } from 'react';
import { Box, Typography } from '@mui/material';
import {
  F1Grid,
  type F1GridChanges,
  type F1GridRef,
  type F1GridRowId,
} from '../../../../../shared/components/f1-grid';
import { formatLocationLabel } from '../../../../../shared/components/location-picker';
import {
  createLocationMaterialColumns,
  materialAssignBlockReason,
} from '../data/locationMaterialGridData';
import type { LocationMaterialRow, LocationRow } from '../types/location.types';

type Props = {
  location: LocationRow | null;
  /** 기본위치 체크·행 선택(지정 해제)을 할 수 있는지. 추가·해제·저장 버튼은 화면 머리글에 있다. */
  editable: boolean;
  canExportExcel: boolean;
  rows: LocationMaterialRow[];
  loading: boolean;
  gridKey: number;
  gridRef: RefObject<F1GridRef<LocationMaterialRow> | null>;
  onChangesChange: (changes: F1GridChanges<LocationMaterialRow>) => void;
  onSelectionChange: (rowIds: F1GridRowId[]) => void;
};

/**
 * 선택한 Location의 지정 품목 카드 본문(제목·선택 Location·그리드). 공통코드관리·납품처관리의 상세 카드와 같은 머리글을 쓴다.
 * 미지정·미사용·저장 전 Location이면 품목을 지정할 수 없다는 안내를 그리드 위에 보여 준다.
 */
export function LocationMaterialPanel({
  location,
  editable,
  canExportExcel,
  rows,
  loading,
  gridKey,
  gridRef,
  onChangesChange,
  onSelectionChange,
}: Props) {
  const blockReason = materialAssignBlockReason(location);
  const columns = useMemo(() => createLocationMaterialColumns(editable), [editable]);

  return (
    <>
      <Box
        sx={{
          py: 1.2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>지정 품목 관리</Typography>
        <Typography
          variant="subtitle2"
          color="text.secondary"
          sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '60%', textAlign: 'right' }}
        >
          {location
            ? `선택 Location: ${formatLocationLabel(location.locationCode, location.locationName)}`
            : '선택 Location이 없습니다'}
        </Typography>
      </Box>
      {blockReason ? (
        <Typography variant="caption" color="text.secondary" role="status" sx={{ pb: 1 }}>
          {blockReason}
        </Typography>
      ) : null}
      <Box sx={{ flex: 1, height: '100%', minHeight: 240, minWidth: 0, overflow: 'hidden' }}>
        <F1Grid
          key={gridKey}
          ref={gridRef}
          ariaLabel="지정 품목 목록"
          storageKey="co-master-location-material-grid-v1"
          rows={rows}
          columns={columns}
          rowKey="locationMaterialId"
          loading={loading}
          height="100%"
          showCheckbox={editable}
          multiSelect
          rowFormPlugin={{ enabled: false }}
          onChangesChange={onChangesChange}
          onSelectionChange={onSelectionChange}
          canExportExcel={canExportExcel}
          allowAddRowInContextMenu={false}
          allowDuplicateRowInContextMenu={false}
          allowDeleteRowInContextMenu={false}
        />
      </Box>
    </>
  );
}

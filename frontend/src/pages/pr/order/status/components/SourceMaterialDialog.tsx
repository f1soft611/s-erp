import Typography from '@mui/material/Typography';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid } from '../../../../../shared/components/f1-grid';
import { createMaterialSummaryColumns } from '../../create/data/productionOrderColumns';
import type { ProductionMaterialSummary } from '../../create/types/productionOrder.types';

type Props = {
  open: boolean;
  sourceNo: string | null;
  rows: ProductionMaterialSummary[];
  onClose: () => void;
};

/** 포장계획/배치 번호 클릭 시, 이미 불러온 계량계획(소요량) 데이터를 해당 번호로 걸러 보여준다(추가 API 호출 없음). */
export function SourceMaterialDialog({
  open, sourceNo, rows, onClose,
}: Props) {
  const columns = createMaterialSummaryColumns();
  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={sourceNo ? `${sourceNo} 소요자재` : '소요자재'}
      size="lg"
      fullScreenOnMobile
    >
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">연결된 소요자재가 없습니다.</Typography>
      ) : (
        <F1Grid
          ariaLabel="소요자재 목록"
          storageKey="pr-production-order-status-source-material-grid-v1"
          rows={rows}
          columns={columns}
          rowKey="rowId"
          canExportExcel={false}
          allowAddRowInContextMenu={false}
          allowDeleteRowInContextMenu={false}
          allowDuplicateRowInContextMenu={false}
          height={420}
        />
      )}
    </CommonDialog>
  );
}

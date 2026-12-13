import SearchIcon from '@mui/icons-material/Search';
import {
  Box, Button, InputAdornment, Paper, TextField, Typography,
} from '@mui/material';
import { F1Grid } from '../../../shared/components/f1-grid';
import { bomColumns, buildProcessPlanColumns, packagingColumns } from './columns';
import type { ProductionOrderMockup } from './useProductionOrderMockup';

/** 기존 MES 생산지시등록(WPR302_VW)의 "조회조건 + 큰 리스트 + 하단 결과 패널" 구성을 이 프로젝트 컴포넌트로 옮긴 비교안. */
export function VariantMesStyle({ state }: { state: ProductionOrderMockup }) {
  const processPlanColumns = buildProcessPlanColumns(true, state.updateProcessPlateCount);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0, height: '100%' }}>
      <Paper variant="outlined" sx={{ p: 1.5, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField size="small" label="생산일자" type="date" value={state.productionDt}
          onChange={(event) => state.setProductionDt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
        <TextField
          size="small"
          label="품목통합검색"
          placeholder="품번·품목명·규격·품군"
          value={state.materialSearchTerm}
          onChange={(event) => state.setMaterialSearchTerm(event.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
          sx={{ width: 260 }}
        />
        <Box sx={{ flex: 1 }} />
        <Button size="small" variant="outlined">수주 참조</Button>
        <Button size="small" variant="outlined" onClick={state.addDirectRow}>품목 직접추가</Button>
        <Button size="small" variant="outlined" color="inherit" disabled={state.selectedIds.length === 0} onClick={state.removeSelectedRows}>선택 행 삭제</Button>
      </Paper>

      <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: '3 1 0', minHeight: 260, overflow: 'hidden', p: 1.5, gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>생산지시(포장계획) {state.filteredPackagingRows.length}건</Typography>
          <Typography variant="caption" color="text.secondary">체크하면 같은 품군의 다른 제품도 함께 체크됩니다.</Typography>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <F1Grid
            ref={state.packagingGridRef}
            rows={state.filteredPackagingRows}
            columns={packagingColumns}
            rowKey="rowId"
            storageKey="mockup-production-order-mes-packaging-v1"
            showCheckbox
            multiSelect
            onSelectionChange={state.handleSelectionChange}
            height="100%"
            minHeight={200}
          />
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: '2 1 0', minHeight: 220, overflow: 'hidden', p: 1.5, gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            공정계획 / 소요량(BOM) {state.generatedAt ? `· ${state.generatedAt} 생성` : ''}
          </Typography>
          <Button size="small" variant="contained" disabled={state.selectedIds.length === 0} onClick={state.generateProcessPlan}>
            공정계획 생성
          </Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <F1Grid
              rows={state.processPlanRows}
              columns={processPlanColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-mes-process-v1"
              height="100%"
              minHeight={160}
            />
          </Box>
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <F1Grid
              rows={state.bomRows}
              columns={bomColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-mes-bom-v1"
              height="100%"
              minHeight={160}
            />
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}

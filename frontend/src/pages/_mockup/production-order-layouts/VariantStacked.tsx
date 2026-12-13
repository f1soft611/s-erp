import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, InputAdornment, Paper, TextField, Typography,
} from '@mui/material';
import { F1Grid } from '../../../shared/components/f1-grid';
import { bomColumns, buildProcessPlanColumns, packagingColumns } from './columns';
import type { ProductionOrderMockup } from './useProductionOrderMockup';

export function VariantStacked({ state }: { state: ProductionOrderMockup }) {
  const processPlanColumns = buildProcessPlanColumns(true, state.updateProcessPlateCount);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      <Paper variant="outlined" sx={{ p: 1.5, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField size="small" label="생산일자" type="date" value={state.productionDt}
          onChange={(event) => state.setProductionDt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 170 }} />
        <Typography variant="caption" color="text.secondary">* 이 값만 생산지시 헤더(상위 1행)로 저장됩니다.</Typography>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, minHeight: 360 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>포장계획</Typography>
            <TextField
              size="small"
              placeholder="품목통합검색(품번·품목명·규격·품군)"
              value={state.materialSearchTerm}
              onChange={(event) => state.setMaterialSearchTerm(event.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
              sx={{ width: 280 }}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined">수주 참조</Button>
            <Button size="small" variant="outlined" onClick={state.addDirectRow}>품목 직접추가</Button>
            <Button size="small" variant="outlined" color="inherit" disabled={state.selectedIds.length === 0} onClick={state.removeSelectedRows}>선택 행 삭제</Button>
            <Button size="small" variant="contained" disabled={state.selectedIds.length === 0} onClick={state.generateProcessPlan}>공정계획 생성</Button>
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary">
          체크하면 같은 품군(반제품)의 다른 제품도 함께 체크됩니다. 개별 해제는 가능합니다.
        </Typography>
        <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <F1Grid
            ref={state.packagingGridRef}
            rows={state.filteredPackagingRows}
            columns={packagingColumns}
            rowKey="rowId"
            storageKey="mockup-production-order-stacked-packaging-v1"
            showCheckbox
            multiSelect
            onSelectionChange={state.handleSelectionChange}
            height="100%"
            minHeight={280}
          />
        </Box>
      </Paper>

      <Accordion defaultExpanded={false} disabled={state.processPlanRows.length === 0}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            공정계획 {state.processPlanRows.length > 0 ? `(${state.generatedAt} 생성)` : '(아직 생성되지 않음)'}
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ height: 220, overflow: 'hidden' }}>
          {state.processPlanRows.length === 0 ? (
            <Alert severity="info">포장계획에서 행을 체크하고 '공정계획 생성'을 눌러주세요.</Alert>
          ) : (
            <F1Grid
              rows={state.processPlanRows}
              columns={processPlanColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-stacked-process-v1"
              height="100%"
              minHeight={180}
            />
          )}
        </AccordionDetails>
      </Accordion>

      <Accordion defaultExpanded={false} disabled={state.bomRows.length === 0}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>소요량(BOM) {state.bomRows.length > 0 ? `· ${state.bomRows.length}건` : ''}</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ height: 260, overflow: 'hidden' }}>
          {state.bomRows.length === 0 ? (
            <Alert severity="info">공정계획이 생성되면 품군·품규 BOM을 기준으로 자동 계산됩니다.</Alert>
          ) : (
            <F1Grid
              rows={state.bomRows}
              columns={bomColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-stacked-bom-v1"
              height="100%"
              minHeight={220}
            />
          )}
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}

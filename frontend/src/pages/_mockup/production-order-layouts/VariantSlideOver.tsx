import { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert, Box, Button, Collapse, IconButton, InputAdornment, Paper, TextField, Typography,
} from '@mui/material';
import { F1Grid } from '../../../shared/components/f1-grid';
import { bomColumns, buildProcessPlanColumns, packagingColumns } from './columns';
import type { ProductionOrderMockup } from './useProductionOrderMockup';

const PANEL_WIDTH = 440;

/**
 * 포장계획은 현황 화면처럼 항상 전체 폭으로 보여주고, '공정계획 생성'을 누르면
 * 이 프로젝트의 "조회 → 상세 패널" 패턴처럼 오른쪽에서 공정계획·소요량(BOM)이 슬라이드로 열린다.
 * 패널을 닫아도 데이터는 남아 있어 오른쪽 탭으로 다시 열 수 있다.
 */
export function VariantSlideOver({ state }: { state: ProductionOrderMockup }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const processPlanColumns = buildProcessPlanColumns(true, state.updateProcessPlateCount);
  const hasGenerated = state.processPlanRows.length > 0;

  const handleGenerate = () => {
    state.generateProcessPlan();
    setPanelOpen(true);
  };

  return (
    <Box sx={{ display: 'flex', gap: 1.5, minHeight: 0, height: '100%' }}>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Paper variant="outlined" sx={{ p: 1.5, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" label="생산일자" type="date" value={state.productionDt}
            onChange={(event) => state.setProductionDt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
          <TextField
            size="small"
            placeholder="품목통합검색(품번·품목명·규격·품군)"
            value={state.materialSearchTerm}
            onChange={(event) => state.setMaterialSearchTerm(event.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
            sx={{ width: 300 }}
          />
          <Box sx={{ flex: 1 }} />
          <Button size="small" variant="outlined">수주 참조</Button>
          <Button size="small" variant="outlined" onClick={state.addDirectRow}>품목 직접추가</Button>
          <Button size="small" variant="outlined" color="inherit" disabled={state.selectedIds.length === 0} onClick={state.removeSelectedRows}>선택 행 삭제</Button>
          <Button size="small" variant="contained" disabled={state.selectedIds.length === 0} onClick={handleGenerate}>공정계획 생성</Button>
        </Paper>

        <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden', p: 1.5, gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            포장계획 {state.filteredPackagingRows.length}건 · 체크하면 같은 품군(반제품)의 다른 제품도 함께 체크됩니다.
          </Typography>
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <F1Grid
              ref={state.packagingGridRef}
              rows={state.filteredPackagingRows}
              columns={packagingColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-slideover-packaging-v1"
              showCheckbox
              multiSelect
              onSelectionChange={state.handleSelectionChange}
              height="100%"
              minHeight={280}
            />
          </Box>
        </Paper>
      </Box>

      {!panelOpen && hasGenerated ? (
        <Button
          variant="outlined"
          onClick={() => setPanelOpen(true)}
          startIcon={<FactCheckOutlinedIcon />}
          sx={{ writingMode: 'vertical-rl', minWidth: 0, py: 2, alignSelf: 'stretch' }}
        >
          공정계획·BOM ({state.processPlanRows.length}/{state.bomRows.length})
        </Button>
      ) : null}

      <Collapse in={panelOpen} orientation="horizontal" sx={{ '& .MuiCollapse-wrapperInner': { height: '100%' } }}>
        <Paper
          variant="outlined"
          sx={{
            width: PANEL_WIDTH, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', p: 1.5, gap: 1,
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              공정계획 · 소요량(BOM) {state.generatedAt ? `· ${state.generatedAt}` : ''}
            </Typography>
            <IconButton size="small" onClick={() => setPanelOpen(false)}><CloseIcon fontSize="small" /></IconButton>
          </Box>

          <Typography variant="caption" sx={{ fontWeight: 600 }}>공정계획(판수)</Typography>
          <Box sx={{ flex: '1 1 0', minHeight: 0, overflow: 'hidden' }}>
            {hasGenerated ? (
              <F1Grid
                rows={state.processPlanRows}
                columns={processPlanColumns}
                rowKey="rowId"
                storageKey="mockup-production-order-slideover-process-v1"
                height="100%"
                minHeight={120}
              />
            ) : (
              <Alert severity="info" sx={{ fontSize: 12 }}>포장계획을 체크하고 '공정계획 생성'을 눌러주세요.</Alert>
            )}
          </Box>

          <Typography variant="caption" sx={{ fontWeight: 600 }}>소요량(BOM)</Typography>
          <Box sx={{ flex: '1.2 1 0', minHeight: 0, overflow: 'hidden' }}>
            {hasGenerated ? (
              <F1Grid
                rows={state.bomRows}
                columns={bomColumns}
                rowKey="rowId"
                storageKey="mockup-production-order-slideover-bom-v1"
                height="100%"
                minHeight={140}
              />
            ) : (
              <Alert severity="info" sx={{ fontSize: 12 }}>공정계획이 생성되면 자동 계산됩니다.</Alert>
            )}
          </Box>
        </Paper>
      </Collapse>
    </Box>
  );
}

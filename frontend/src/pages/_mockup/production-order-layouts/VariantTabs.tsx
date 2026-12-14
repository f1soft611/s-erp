import { useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert, Box, Button, Chip, InputAdornment, Paper, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import { F1Grid } from '../../../shared/components/f1-grid';
import { bomColumns, buildProcessPlanColumns, packagingColumns } from './columns';
import type { ProductionOrderMockup } from './useProductionOrderMockup';

export function VariantTabs({ state }: { state: ProductionOrderMockup }) {
  const [tabIndex, setTabIndex] = useState(0);
  const processPlanColumns = buildProcessPlanColumns(true, state.updateProcessPlateCount);

  const handleGenerate = () => {
    state.generateProcessPlan();
    setTabIndex(1);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 700 }}>생산지시 기본정보</Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField size="small" label="생산일자" type="date" value={state.productionDt}
            onChange={(event) => state.setProductionDt(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 170 }} />
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 480, overflow: 'hidden' }}>
        <Tabs value={tabIndex} onChange={(_event, value) => setTabIndex(value)} sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}>
          <Tab label="포장계획" />
          <Tab
            label={(
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                공정계획
                {state.processPlanRows.length > 0 ? <Chip size="small" label={state.processPlanRows.length} /> : null}
              </Box>
            )}
          />
          <Tab
            label={(
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                소요량(BOM)
                {state.bomRows.length > 0 ? <Chip size="small" label={state.bomRows.length} /> : null}
              </Box>
            )}
          />
        </Tabs>

        <Box role="tabpanel" hidden={tabIndex !== 0} sx={{ flex: 1, p: 2, display: 'flex', flexDirection: 'column', gap: 1, minHeight: 0 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <TextField
              size="small"
              placeholder="품목통합검색(품번·품목명·규격·품군)"
              value={state.materialSearchTerm}
              onChange={(event) => state.setMaterialSearchTerm(event.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
              sx={{ width: 280 }}
            />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" variant="outlined">수주 참조</Button>
              <Button size="small" variant="outlined" onClick={state.addDirectRow}>품목 직접추가</Button>
              <Button size="small" variant="outlined" color="inherit" disabled={state.selectedIds.length === 0} onClick={state.removeSelectedRows}>선택 행 삭제</Button>
              <Button size="small" variant="contained" disabled={state.selectedIds.length === 0} onClick={handleGenerate}>공정계획 생성</Button>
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
              storageKey="mockup-production-order-tabs-packaging-v1"
              showCheckbox
              multiSelect
              onSelectionChange={state.handleSelectionChange}
              height="100%"
              minHeight={360}
            />
          </Box>
        </Box>

        <Box role="tabpanel" hidden={tabIndex !== 1} sx={{ flex: 1, p: 2, minHeight: 0, overflow: 'hidden' }}>
          {state.processPlanRows.length === 0 ? (
            <Alert severity="info">포장계획 탭에서 행을 체크하고 '공정계획 생성'을 눌러주세요.</Alert>
          ) : (
            <F1Grid
              rows={state.processPlanRows}
              columns={processPlanColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-tabs-process-v1"
              height="100%"
              minHeight={360}
            />
          )}
        </Box>

        <Box role="tabpanel" hidden={tabIndex !== 2} sx={{ flex: 1, p: 2, minHeight: 0, overflow: 'hidden' }}>
          {state.bomRows.length === 0 ? (
            <Alert severity="info">공정계획이 생성되면 품군·품규 BOM을 기준으로 자동 계산됩니다.</Alert>
          ) : (
            <F1Grid
              rows={state.bomRows}
              columns={bomColumns}
              rowKey="rowId"
              storageKey="mockup-production-order-tabs-bom-v1"
              height="100%"
              minHeight={360}
            />
          )}
        </Box>
      </Paper>
    </Box>
  );
}

import SaveIcon from '@mui/icons-material/Save';
import { useMemo } from 'react';
import {
  Alert, Box, Button, Paper, Tab, Tabs, Typography,
} from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { F1Grid } from '../../../../shared/components/f1-grid';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { BatchGenerateDialog } from '../create/components/BatchGenerateDialog';
import { createBatchColumns, createMaterialSummaryColumns, createPackageColumns } from '../create/data/productionOrderColumns';
import { ProductionOrderStatusSearchArea } from './components/ProductionOrderStatusSearchArea';
import { SourceMaterialDialog } from './components/SourceMaterialDialog';
import { useProductionOrderStatus } from './hooks/useProductionOrderStatus';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

const TAB_LABELS = ['포장계획', '배합계획', '계량계획(BOM소요량)'];

export function ProductionOrderStatusPage({
  selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions,
}: Props) {
  const canWrite = Boolean(selectedMenuPermissions?.update);
  const state = useProductionOrderStatus();
  const packageColumns = createPackageColumns(canWrite, undefined, state.openSourcePackage);
  const batchColumns = createBatchColumns(canWrite, state.openSourceBatch);
  const materialColumns = createMaterialSummaryColumns();

  const actionGroups = useMemo<PermissionActionGroupDefinition[]>(() => [
    {
      key: 'write',
      actions: [
        {
          label: '저장', icon: SaveIcon, saving: state.busy,
          visible: canWrite && state.tabIndex === 0, disabled: !state.packageDirty,
          onClick: () => state.savePackageChanges(),
        },
        {
          label: '배치수량 저장', icon: SaveIcon, saving: state.busy,
          visible: canWrite && state.tabIndex === 1, disabled: !state.batchDirty,
          onClick: () => state.saveBatchChanges(),
        },
      ],
    },
  ], [canWrite, state]);

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description}
        actionGroups={actionGroups}
      />
      <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0, overflowX: 'hidden', overflowY: 'auto', px: 2, pt: 2, pb: 2 }}>
        <PageMessageSlot>
          {state.error ? <Alert severity="error" onClose={() => state.setError('')}>{state.error}</Alert> : null}
          {state.warning ? <Alert severity="warning">{state.warning}</Alert> : null}
          {state.defaultsError ? (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={state.retryDefaults}>다시 불러오기</Button>}
            >
              {state.defaultsError}
            </Alert>
          ) : null}
          {state.validationMessages.length > 0 ? (
            <Alert severity="error">
              <Box component="ul" sx={{ my: 0, pl: 2 }}>
                {state.validationMessages.map((message) => <li key={message}>{message}</li>)}
              </Box>
            </Alert>
          ) : null}
        </PageMessageSlot>
        <Paper variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 1 }}>
          <ProductionOrderStatusSearchArea
            keyword={state.keyword}
            onKeywordChange={state.setKeyword}
            detailFields={state.detailFields}
            detailValues={state.detailValues}
            appliedDetailValues={state.appliedDetailValues}
            defaultValues={state.searchAreaDefaultValues}
            onDetailValuesChange={state.setDetailValues}
            onSearch={state.applySearch}
            onReset={state.resetSearch}
            initialized={state.defaultsInitialized}
            loading={state.defaultsLoading || state.loading}
          />
        </Paper>
        {!state.searched ? (
          <Alert severity="info">생산일자 조회 기간을 입력하고 조회해 주세요.</Alert>
        ) : (
          <Paper variant="outlined" sx={{ display: 'flex', flex: '1 0 auto', flexDirection: 'column', minHeight: 420, minWidth: 0, overflow: 'hidden', borderRadius: 1 }}>
            <Tabs value={state.tabIndex} onChange={(_e, value: number) => state.setTabIndex(value)} variant="scrollable" scrollButtons="auto" sx={{ borderBottom: 1, borderColor: 'divider', px: 1, minHeight: 44 }}>
              {TAB_LABELS.map((label) => <Tab key={label} label={label} sx={{ minHeight: 44 }} />)}
            </Tabs>
            <Box role="tabpanel" hidden={state.tabIndex !== 0} sx={{ display: state.tabIndex === 0 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="caption" color="text.secondary">체크하면 같은 품군(반제품)의 다른 품목도 함께 체크됩니다.</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  <Button size="small" variant="outlined" color="inherit" disabled={!canWrite || state.selectedPackageIds.length === 0} onClick={state.removeSelectedPackages}>선택 행 취소</Button>
                  <Button size="small" variant="contained" disabled={!canWrite || state.selectedPackageIds.length === 0} onClick={state.openBatchGenerateDialog}>배합계획 생성</Button>
                </Box>
              </Box>
              <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                <F1Grid
                  ref={state.packageGridRef}
                  ariaLabel="포장계획 목록(현황)"
                  storageKey="pr-production-order-status-package-grid-v1"
                  rows={state.packageBaseline}
                  columns={packageColumns}
                  rowKey="productionPackageId"
                  loading={state.loading}
                  showCheckbox={canWrite}
                  multiSelect
                  isRowSelectable={(row) => row.batchCount === 0}
                  onSelectionChange={state.handlePackageSelectionChange}
                  onChangesChange={state.handlePackageChangesChange}
                  canExportExcel={false}
                  allowAddRowInContextMenu={false}
                  allowDeleteRowInContextMenu={false}
                  allowDuplicateRowInContextMenu={false}
                  height="100%"
                  minHeight={360}
                />
              </Box>
            </Box>
            <Box role="tabpanel" hidden={state.tabIndex !== 1} sx={{ display: state.tabIndex === 1 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}>
              {state.batchBaseline.length === 0 ? (
                <Alert severity="info">조회 기간에 배합계획이 없습니다.</Alert>
              ) : (
                <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                  <F1Grid
                    ref={state.batchGridRef}
                    ariaLabel="배합계획(배치) 목록(현황)"
                    storageKey="pr-production-order-status-batch-grid-v1"
                    rows={state.batchActive}
                    columns={batchColumns}
                    rowKey="productionBatchId"
                    onChangesChange={state.handleBatchChangesChange}
                    canExportExcel={false}
                    allowAddRowInContextMenu={false}
                    allowDeleteRowInContextMenu={false}
                    allowDuplicateRowInContextMenu={false}
                    height="100%"
                    minHeight={360}
                  />
                </Box>
              )}
            </Box>
            <Box role="tabpanel" hidden={state.tabIndex !== 2} sx={{ display: state.tabIndex === 2 ? 'flex' : 'none', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0, p: 2 }}>
              {state.materialSummary.length === 0 ? (
                <Alert severity="info">조회 기간에 계량계획(BOM소요량)이 없습니다.</Alert>
              ) : (
                <F1Grid
                  ariaLabel="계량계획(BOM소요량) 목록(현황)"
                  storageKey="pr-production-order-status-material-summary-grid-v1"
                  rows={state.materialSummary}
                  columns={materialColumns}
                  rowKey="rowId"
                  canExportExcel={false}
                  allowAddRowInContextMenu={false}
                  allowDeleteRowInContextMenu={false}
                  allowDuplicateRowInContextMenu={false}
                  height="100%"
                  minHeight={360}
                />
              )}
            </Box>
          </Paper>
        )}
      </Box>
      <BatchGenerateDialog
        open={state.batchGenerateOpen}
        groups={state.batchGenerateGroups}
        onClose={() => state.setBatchGenerateOpen(false)}
        onConfirm={state.confirmBatchGenerate}
      />
      <SourceMaterialDialog
        open={state.openedSourceNo !== null}
        sourceNo={state.openedSourceNo}
        rows={state.sourceMaterialRows}
        onClose={state.closeSourceMaterial}
      />
    </Box>
  );
}

import SaveIcon from '@mui/icons-material/Save';
import { useMemo, useState } from 'react';
import {
  Alert, Box, Button, Paper, Table, TableBody, TableCell, TableHead, TableRow, Tab, Tabs, Typography,
} from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { F1Grid } from '@f1soft/f1-grid';
import { FormDateField } from '../../../../shared/components/FormDateField';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { WorkStandardEditorDialog } from '../../../co/work-standard/status/components/WorkStandardEditorDialog';
import { BatchGenerateDialog } from './components/BatchGenerateDialog';
import { SalesOrderReferencePicker } from './components/SalesOrderReferencePicker';
import { WorkStandardCandidatePicker } from './components/WorkStandardCandidatePicker';
import { createBatchColumns, createMaterialSummaryColumns, createPackageColumns } from './data/productionOrderColumns';
import { useProductionOrderCreate } from './hooks/useProductionOrderCreate';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

const TAB_LABELS = ['포장계획', '배합계획', '계량계획(BOM소요량)'];

export function ProductionOrderCreatePage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
}: Props) {
  const canWrite = Boolean(selectedMenuPermissions?.create || selectedMenuPermissions?.update);
  const state = useProductionOrderCreate();
  const [workStandardViewId, setWorkStandardViewId] = useState<number | null>(null);
  const packageColumns = createPackageColumns(canWrite, setWorkStandardViewId);
  const batchColumns = createBatchColumns(canWrite);
  const materialColumns = createMaterialSummaryColumns();

  const actionGroups = useMemo<PermissionActionGroupDefinition[]>(() => [
    {
      key: 'write',
      actions: [
        {
          label: '저장',
          icon: SaveIcon,
          saving: state.busy,
          visible: canWrite && state.tabIndex === 0,
          disabled: !state.packageDirty,
          onClick: () => state.savePackageChanges(),
        },
        {
          label: '배치수량 저장',
          icon: SaveIcon,
          saving: state.busy,
          visible: canWrite && state.tabIndex === 1,
          disabled: !state.batchDirty,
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
      <Box
        sx={{
          display: 'flex', flex: 1, flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0,
          overflowX: 'hidden', overflowY: 'auto', px: 2, pt: 2, pb: 2,
        }}
      >
        <PageMessageSlot>
          {state.error ? <Alert severity="error" onClose={() => state.setError('')}>{state.error}</Alert> : null}
          {state.warning ? <Alert severity="warning">{state.warning}</Alert> : null}
          {state.validationMessages.length > 0 ? (
            <Alert severity="error">
              <Box component="ul" sx={{ my: 0, pl: 2 }}>
                {state.validationMessages.map((message) => <li key={message}>{message}</li>)}
              </Box>
            </Alert>
          ) : null}
        </PageMessageSlot>
        <Paper variant="outlined" sx={{ p: 2, minWidth: 0, borderRadius: 1 }}>
          <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 700 }}>생산지시 기본정보</Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              columnGap: 2,
              rowGap: 1,
              '& > .MuiFormControl-root': { m: 0 },
            }}
          >
            <FormDateField
              label="생산일자"
              value={state.productionDt}
              disabled={!canWrite}
              onChange={state.changeProductionDt}
            />
          </Box>
        </Paper>
        <Paper
          variant="outlined"
          sx={{
            display: 'flex', flex: '1 0 auto', flexDirection: 'column', minHeight: 420, minWidth: 0,
            overflow: 'hidden', borderRadius: 1,
          }}
        >
          <Tabs
            value={state.tabIndex}
            onChange={(_event, value: number) => state.setTabIndex(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="생산지시등록 상세 탭"
            sx={{ borderBottom: 1, borderColor: 'divider', px: 1, minHeight: 44 }}
          >
            {TAB_LABELS.map((label, index) => (
              <Tab key={label} label={label} id={`production-order-tab-${index}`} aria-controls={`production-order-tabpanel-${index}`} sx={{ minHeight: 44 }} />
            ))}
          </Tabs>

          <Box
            role="tabpanel"
            hidden={state.tabIndex !== 0}
            sx={{ display: state.tabIndex === 0 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="caption" color="text.secondary">
                체크하면 같은 품군(반제품)의 다른 품목도 함께 체크됩니다. 개별 해제는 가능합니다.
                이미 배합계획이 생성된 행은 선택할 수 없습니다(생산지시현황에서 배합계획을 삭제해 주세요).
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Button size="small" variant="outlined" disabled={!canWrite || !state.productionDt} onClick={() => state.setSalesOrderPickerOpen(true)}>수주 참조</Button>
                <Button size="small" variant="outlined" disabled={!canWrite || !state.productionDt} onClick={() => state.setWorkStandardPickerOpen(true)}>품목 직접추가</Button>
                <Button size="small" variant="outlined" color="inherit" disabled={!canWrite || state.selectedPackageIds.length === 0} onClick={state.removeSelectedPackages}>선택 행 삭제</Button>
                <Button size="small" variant="contained" disabled={!canWrite || state.selectedPackageIds.length === 0} onClick={state.openBatchGenerateDialog}>배합계획 생성</Button>
              </Box>
            </Box>
            <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
              <F1Grid
                ref={state.packageGridRef}
                ariaLabel="포장계획 목록"
                storageKey="pr-production-order-package-grid-v1"
                rows={state.displayedPackages}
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

          <Box
            role="tabpanel"
            hidden={state.tabIndex !== 1}
            sx={{ display: state.tabIndex === 1 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}
          >
            {state.batchBaseline.length > 0 ? (
              <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                <F1Grid
                  ref={state.batchGridRef}
                  ariaLabel="배합계획(배치) 목록"
                  storageKey="pr-production-order-batch-grid-v1"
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
            ) : state.batchPreview.groups.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, overflow: 'auto' }}>
                <Alert severity="info">
                  아직 저장되지 않은 미리보기입니다. 포장계획을 추가로 체크하면 바로 반영됩니다. &apos;배합계획 생성&apos;을 눌러야 실제로 만들어집니다.
                </Alert>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>품군</TableCell>
                      <TableCell align="right">포장계획 건수</TableCell>
                      <TableCell align="right">예상 수량</TableCell>
                      <TableCell>상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {state.batchPreview.groups.map((group) => (
                      <TableRow key={group.groupMaterialId}>
                        <TableCell>{group.groupMaterialName}</TableCell>
                        <TableCell align="right">{group.packageCount}</TableCell>
                        <TableCell align="right">{group.blocked ? '—' : `${group.totalQty}${group.qtyUnit ?? ''}`}</TableCell>
                        <TableCell>
                          {group.blocked ? (
                            <Typography variant="body2" color="error">{group.blockedReason}</Typography>
                          ) : '생성 가능'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            ) : (
              <Alert severity="info">포장계획 탭에서 행을 체크하고 '배합계획 생성'을 눌러주세요.</Alert>
            )}
          </Box>

          <Box
            role="tabpanel"
            hidden={state.tabIndex !== 2}
            sx={{ display: state.tabIndex === 2 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}
          >
            {state.materialSummary.length > 0 ? (
              <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                <F1Grid
                  ariaLabel="계량계획(BOM소요량) 목록"
                  storageKey="pr-production-order-material-summary-grid-v1"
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
              </Box>
            ) : state.batchPreview.materialSummary.length > 0 ? (
              <>
                <Alert severity="info">아직 저장되지 않은 미리보기입니다.</Alert>
                <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                  <F1Grid
                    ariaLabel="계량계획(BOM소요량) 미리보기 목록"
                    storageKey="pr-production-order-material-summary-preview-grid-v1"
                    rows={state.batchPreview.materialSummary}
                    columns={materialColumns}
                    rowKey="rowId"
                    canExportExcel={false}
                    allowAddRowInContextMenu={false}
                    allowDeleteRowInContextMenu={false}
                    allowDuplicateRowInContextMenu={false}
                    height="100%"
                    minHeight={360}
                  />
                </Box>
              </>
            ) : (
              <Alert severity="info">배합계획이 생성되면 품군·품규 BOM을 기준으로 자동 계산됩니다.</Alert>
            )}
          </Box>
        </Paper>
      </Box>

      <SalesOrderReferencePicker
        open={state.salesOrderPickerOpen}
        onClose={() => state.setSalesOrderPickerOpen(false)}
        onSelect={state.addFromSalesOrder}
      />
      <WorkStandardCandidatePicker
        open={state.workStandardPickerOpen}
        onClose={() => state.setWorkStandardPickerOpen(false)}
        onSelect={state.addFromWorkStandard}
      />
      <BatchGenerateDialog
        open={state.batchGenerateOpen}
        groups={state.batchGenerateGroups}
        onClose={() => state.setBatchGenerateOpen(false)}
        onConfirm={state.confirmBatchGenerate}
      />
      <WorkStandardEditorDialog
        mode={workStandardViewId !== null ? 'view' : null}
        workStandardId={workStandardViewId}
        selectedModule={selectedModule}
        onClose={() => setWorkStandardViewId(null)}
        onRequestCopy={() => {}}
        onRequestRevise={() => {}}
        onSaved={() => {}}
        onRevised={() => {}}
        onDeleted={() => {}}
      />
    </Box>
  );
}

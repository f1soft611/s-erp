import { useEffect } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Paper, Tab, Tabs,
} from '@mui/material';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { F1Grid } from '@f1soft/f1-grid';
import type {
  MenuPermission, MenuTreeNode, ModuleItem, PageContent,
} from '../../../dashboard/types/dashboard';
import { createBatchColumns, createMaterialSummaryColumns, createPackageColumns } from '../create/data/productionOrderColumns';
import { BatchEditorDialog } from './components/BatchEditorDialog';
import { PackageEditorDialog } from './components/PackageEditorDialog';
import { ProductionBatchDetailPanel } from './components/ProductionBatchDetailPanel';
import { ProductionOrderStatusSearchArea } from './components/ProductionOrderStatusSearchArea';
import { ProductionPackageDetailPanel } from './components/ProductionPackageDetailPanel';
import { useProductionOrderStatus, type ProductionSearchTarget } from './hooks/useProductionOrderStatus';

const CREATE_PAGE_KEY = 'create';

function findMenuPermissions(nodes: MenuTreeNode[], pageKey: string): MenuPermission | undefined {
  for (const node of nodes) {
    if (!node.children?.length && node.pageKey === pageKey) return node.permissions;
    const found = node.children ? findMenuPermissions(node.children, pageKey) : undefined;
    if (found) return found;
  }
  return undefined;
}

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
  const location = useLocation();
  const navigate = useNavigate();
  const productionTarget = (location.state as { productionTarget?: ProductionSearchTarget } | null)?.productionTarget;
  const state = useProductionOrderStatus(productionTarget);
  useEffect(() => {
    if (productionTarget) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, navigate, productionTarget]);
  // 수정·삭제 권한은 생산지시등록 메뉴의 UPDATE 권한을 쓴다(발주현황과 같은 방식).
  const createPermissions = findMenuPermissions(selectedModule.tree, CREATE_PAGE_KEY);
  const canEdit = Boolean(createPermissions?.update);
  const packageColumns = createPackageColumns(false, undefined, state.openPackageDetail);
  const batchColumns = createBatchColumns(false, state.openBatchDetail);
  const materialColumns = createMaterialSummaryColumns();
  const pageActionGroups: PermissionActionGroupDefinition[] = [
    {
      key: 'read',
      actions: [
        {
          label: '조회',
          icon: SearchIcon,
          visible: selectedMenuPermissions?.read ?? false,
          disabled: !state.defaultsInitialized || state.loading,
          onClick: () => state.applySearch(state.appliedDetailValues),
        },
      ],
    },
  ];

  return (
    <Box sx={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description}
        actionGroups={pageActionGroups}
      />
      <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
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
        <PageMessageSlot>
          {state.error ? <Alert severity="error" onClose={() => state.setError('')} sx={{ mx: 2, mt: 2 }}>{state.error}</Alert> : null}
          {state.warning ? <Alert severity="warning" sx={{ mx: 2, mt: 2 }}>{state.warning}</Alert> : null}
          {state.defaultsError ? (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={state.retryDefaults}>다시 불러오기</Button>}
              sx={{ mx: 2, mt: 2 }}
            >
              {state.defaultsError}
            </Alert>
          ) : null}
          {state.validationMessages.length > 0 ? (
            <Alert severity="error" sx={{ mx: 2, mt: 2 }}>
              <Box component="ul" sx={{ my: 0, pl: 2 }}>
                {state.validationMessages.map((message) => <li key={message}>{message}</li>)}
              </Box>
            </Alert>
          ) : null}
        </PageMessageSlot>
        <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0, overflowX: 'hidden', overflowY: 'auto', px: 2, pt: 2, pb: 2 }}>
          {!state.searched ? (
            <Alert severity="info">생산일자 조회 기간을 입력하고 조회해 주세요.</Alert>
          ) : (
            <Paper variant="outlined" sx={{ display: 'flex', flex: '1 0 auto', flexDirection: 'column', minHeight: 420, minWidth: 0, overflow: 'hidden', borderRadius: 1 }}>
              <Tabs value={state.tabIndex} onChange={(_e, value: number) => state.setTabIndex(value)} variant="scrollable" scrollButtons="auto" sx={{ borderBottom: 1, borderColor: 'divider', px: 1, minHeight: 44 }}>
                {TAB_LABELS.map((label) => <Tab key={label} label={label} sx={{ minHeight: 44 }} />)}
              </Tabs>
              <Box role="tabpanel" hidden={state.tabIndex !== 0} sx={{ display: state.tabIndex === 0 ? 'flex' : 'none', flex: 1, flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, p: 2 }}>
                <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                  <F1Grid
                    ref={state.packageGridRef}
                    ariaLabel="포장계획 목록(현황)"
                    storageKey="pr-production-order-status-package-grid-v1"
                    rows={state.packageBaseline}
                    columns={packageColumns}
                    rowKey="productionPackageId"
                    loading={state.loading}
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
                  <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                    <F1Grid
                      ref={state.batchGridRef}
                      ariaLabel="배합계획(배치) 목록(현황)"
                      storageKey="pr-production-order-status-batch-grid-v1"
                      rows={state.batchBaseline}
                      columns={batchColumns}
                      rowKey="productionBatchId"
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
                  <Box sx={{ flex: '1 0 360px', minHeight: 360, minWidth: 0, overflow: 'hidden' }}>
                    <F1Grid
                      ariaLabel="계량계획(BOM소요량) 목록(현황)"
                      storageKey="pr-production-order-status-material-summary-grid-v1"
                      rows={state.filteredMaterialSummary}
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
                )}
              </Box>
            </Paper>
          )}
        </Box>
      </Box>
      <PackageEditorDialog
        mode={state.packageEditorMode}
        item={state.selectedPackage}
        canEdit={canEdit}
        onClose={state.closePackageEditor}
        onSaved={state.handlePackageSaved}
        onCanceled={state.handlePackageCanceled}
      />
      <BatchEditorDialog
        mode={state.batchEditorMode}
        item={state.selectedBatch}
        canEdit={canEdit}
        onClose={state.closeBatchEditor}
        onSaved={state.handleBatchSaved}
        onDeleted={state.handleBatchDeleted}
      />
      {state.selectedPackageId !== null ? (
        <ProductionPackageDetailPanel
          item={state.selectedPackage}
          materialRows={state.packageMaterialRows}
          canEdit={canEdit}
          selectedModule={selectedModule}
          onClose={state.closePackageDetail}
          onView={() => state.openPackageEditor('view')}
          onEdit={() => state.openPackageEditor('edit')}
        />
      ) : null}
      {state.selectedBatchId !== null ? (
        <ProductionBatchDetailPanel
          item={state.selectedBatch}
          materialRows={state.batchMaterialRows}
          canEdit={canEdit}
          onClose={state.closeBatchDetail}
          onView={() => state.openBatchEditor('view')}
          onEdit={() => state.openBatchEditor('edit')}
        />
      ) : null}
    </Box>
  );
}

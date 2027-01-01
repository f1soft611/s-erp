import { Suspense } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import { PageHeader } from '../../../shared/components/PageHeader';
import { pageContentMap } from '../services/dashboardData';
import type {
  MenuPermission,
  ModuleItem,
  PageContent,
} from '../types/dashboard';
import {
  OverviewPage,
  CommunityNoticePage,
  ArchiveBoardPage,
  WorkspacePage,
  DocumentWritePage,
  DocumentStatusPage,
  MenuManagementPage,
  ModuleManagementPage,
  TenantManagementPage,
  AccountManagementPage,
  RoleManagementPage,
  SystemPolicyPage,
  HistoryPage,
  CommonCodeManagementPage,
  CustomerManagementPage,
  CompanyInfoPage,
  WarehouseManagementPage,
  WorkdayManagementPage,
  LocationManagementPage,
  MaterialManagementPage,
  ItemPartnerPriceManagementPage,
  WorkStandardCreatePage,
  WorkStandardStatusPage,
  ProcessManagementPage,
  WorkplaceWorkerPage,
  ProcessDefectPage,
  ProductionOrderCreatePage,
  ProductionOrderStatusPage,
  SalesOrderCreatePage,
  SalesDestinationPage,
  SalesOrderStatusPage,
  QuotationCreatePage,
  QuotationStatusPage,
  SalesDeliveryCreatePage,
  SalesDeliveryStatusPage,
  SalesDeliveryPlanCreatePage,
  SalesCalendarPage,
  SalesDeliveryPlanStatusPage,
  SalesStatementCreatePage,
  SalesStatementStatusPage,
  RevenueClosingPage,
  PurchaseRequestCreatePage,
  PurchaseRequestStatusPage,
  PurchaseOutboundRequestCreatePage,
  PurchaseOutboundCreatePage,
  PurchaseOutboundStatusPage,
  StockOpeningCreatePage,
  StockClosingPage,
  StockOpeningStatusPage,
  StockStatusPage,
  PurchaseOrderCreatePage,
  PurchaseOrderStatusPage,
  PurchaseArrivalCreatePage,
  PurchaseArrivalStatusPage,
  PurchaseReceiptClosingPage,
  PurchaseReceiptCreatePage,
  QualityInspectionCreatePage,
  QualityInspectionStatusPage,
  PurchaseReceiptStatusPage,
  PurchaseRequestConfirmPage,
  PurchaseCalendarPage,
  DraftFormManagementPage,
  DepartmentManagePage,
  EmployeeManagePage,
  OrderManagePage,
  F1GridTestPage,
  F1GridDocsPage,
} from './dashboardPages';
import type { DocumentApprovalScope } from '../../groupware/documents/write/types/documentWrite.types';

type DashboardContentProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  currentPageKey: string;
  breadcrumbItems: string[];
  content: PageContent;
  selectedMenuPermissions?: MenuPermission;
  deliveryPlanMode?: 'AUTO' | 'MANUAL';
  isTenantAdmin?: boolean;
  isPlatformAdmin?: boolean;
  dashboardScope?: DocumentApprovalScope | null;
  onDashboardScopeChange?: (scope: DocumentApprovalScope | null) => void;
  requestedApprovalId?: number | null;
  onRequestedApprovalClose?: () => void;
  requestedPostId?: number | null;
  onRequestedPostClose?: () => void;
  sharedDocumentId?: number | string | null;
  onSharedDocumentClose?: () => void;
};

export function ComingSoonPage({
  title,
}: {
  title?: string;
  description?: string;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 'calc(100vh - 220px)',
        bgcolor: theme.palette.background.default,
        color: theme.palette.text.primary,
        textAlign: 'center',
        px: 2,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1.5,
          maxWidth: 520,
        }}
      >
        <FactCheckOutlined
          sx={{
            fontSize: 40,
            color: isDark
              ? 'rgba(226, 232, 240, 0.7)'
              : 'rgba(15, 23, 42, 0.3)',
          }}
        />

        <Typography
          variant="h6"
          sx={{
            fontWeight: 700,
            fontSize: '1.05rem',
            lineHeight: 1.4,
            color: theme.palette.text.primary,
          }}
        >
          요청하신 페이지는 현재 준비 중입니다
        </Typography>

        <Typography
          variant="body2"
          sx={{
            color: theme.palette.text.secondary,
            fontSize: '0.78rem',
            lineHeight: 1.6,
          }}
        >
          {title
            ? `${title} 메뉴는 추후 서비스될 예정입니다.`
            : '추후 실제 화면이 연결됩니다.'}
        </Typography>
      </Box>
    </Box>
  );
}

function TrendIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ width: '1em', height: '1em', display: 'block' }}
    >
      <path d="M4 17.5 9 12l3 3 8-9" />
      <path d="M15 6h5v5" />
    </svg>
  );
}

function DashboardContentView({
  selectedModule,
  currentMenuName,
  currentPageKey,
  breadcrumbItems,
  content,
  selectedMenuPermissions,
  deliveryPlanMode,
  isTenantAdmin = false,
  isPlatformAdmin = false,
  dashboardScope = null,
  onDashboardScopeChange,
  requestedApprovalId,
  requestedPostId,
  onRequestedPostClose,
  onRequestedApprovalClose,
  sharedDocumentId,
  onSharedDocumentClose,
}: DashboardContentProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (selectedModule.id === 'sales' && currentPageKey === 'calendar') {
    return <SalesCalendarPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && currentPageKey === 'purchase-calendar') {
    return <PurchaseCalendarPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'destinations') {
    return <SalesDestinationPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'pr' && currentPageKey === 'process-management') {
    return <ProcessManagementPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'pr' && currentPageKey === 'workplace-worker') {
    return <WorkplaceWorkerPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'pr' && currentPageKey === 'process-defect') {
    return <ProcessDefectPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'pr' && currentPageKey === 'create') {
    return <ProductionOrderCreatePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'pr' && currentPageKey === 'status') {
    return <ProductionOrderStatusPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'co' && currentPageKey === 'company-info') {
    return <CompanyInfoPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'co' && currentPageKey === 'materials') {
    return (
      <MaterialManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && (currentPageKey === 'item-purchase-prices' || currentPageKey === 'item-sales-prices')) {
    return (
      <ItemPartnerPriceManagementPage
        tradeType={currentPageKey === 'item-sales-prices' ? '매출' : '매입'}
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && (currentPageKey === 'work-standard-recipe' || currentPageKey === 'work-standard-status')) {
    const WorkStandardPage = currentPageKey === 'work-standard-recipe' ? WorkStandardCreatePage : WorkStandardStatusPage;
    return (
      <WorkStandardPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'sales' && (currentPageKey === 'delivery-create' || currentPageKey === 'delivery-status')) {
    const DeliveryPage = currentPageKey === 'delivery-create' ? SalesDeliveryCreatePage : SalesDeliveryStatusPage;
    return <DeliveryPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'revenue-closing') {
    return (
      <RevenueClosingPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'sales' && (currentPageKey === 'statement-create' || currentPageKey === 'statement-status')) {
    const StatementPage = currentPageKey === 'statement-create' ? SalesStatementCreatePage : SalesStatementStatusPage;
    return <StatementPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'sales'
    && (currentPageKey === 'delivery-plan-create' || currentPageKey === 'delivery-plan-status')) {
    const PlanPage = currentPageKey === 'delivery-plan-create'
      ? SalesDeliveryPlanCreatePage : SalesDeliveryPlanStatusPage;
    return <PlanPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions}
      deliveryPlanMode={deliveryPlanMode} />;
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'quotation-create') {
    return (
      <QuotationCreatePage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'quotation-status') {
    return (
      <QuotationStatusPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'status') {
    return (
      <SalesOrderStatusPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'materials'
    && (currentPageKey === 'request-create' || currentPageKey === 'request-status'
      || currentPageKey === 'request-confirm')) {
    const PurchaseRequestPage = currentPageKey === 'request-create'
      ? PurchaseRequestCreatePage
      : currentPageKey === 'request-confirm' ? PurchaseRequestConfirmPage : PurchaseRequestStatusPage;
    return <PurchaseRequestPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && (currentPageKey === 'order-create' || currentPageKey === 'order-status')) {
    const PurchaseOrderPage = currentPageKey === 'order-create' ? PurchaseOrderCreatePage : PurchaseOrderStatusPage;
    return <PurchaseOrderPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && currentPageKey === 'outbound-create') {
    return <PurchaseOutboundCreatePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'stock' && (currentPageKey === 'opening-create' || currentPageKey === 'opening-status')) {
    const StockOpeningPage = currentPageKey === 'opening-create' ? StockOpeningCreatePage : StockOpeningStatusPage;
    return <StockOpeningPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'stock' && currentPageKey === 'closing') {
    return <StockClosingPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'stock' && currentPageKey === 'onhand-status') {
    return <StockStatusPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && currentPageKey === 'outbound-request-status') {
    return <PurchaseOutboundStatusPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && currentPageKey === 'outbound-request-create') {
    return <PurchaseOutboundRequestCreatePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && (currentPageKey === 'arrival-create' || currentPageKey === 'arrival-status')) {
    const PurchaseArrivalPage = currentPageKey === 'arrival-create' ? PurchaseArrivalCreatePage : PurchaseArrivalStatusPage;
    return <PurchaseArrivalPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && currentPageKey === 'receipt-closing') {
    return <PurchaseReceiptClosingPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'materials' && (currentPageKey === 'receipt-create' || currentPageKey === 'receipt-status')) {
    const PurchaseReceiptPage = currentPageKey === 'receipt-create' ? PurchaseReceiptCreatePage : PurchaseReceiptStatusPage;
    return <PurchaseReceiptPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'hr' && currentPageKey === 'department-manage') {
    return <DepartmentManagePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions}
      isTenantAdmin={isTenantAdmin} />;
  }

  if (selectedModule.id === 'hr' && currentPageKey === 'employee-manage') {
    return <EmployeeManagePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions}
      isTenantAdmin={isTenantAdmin} />;
  }

  if (selectedModule.id === 'hr' && currentPageKey === 'order-manage') {
    return <OrderManagePage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions}
      isTenantAdmin={isTenantAdmin} />;
  }

  if (selectedModule.id === 'quality' && (currentPageKey === 'inspect-create' || currentPageKey === 'inspect-status')) {
    const QualityInspectionPage = currentPageKey === 'inspect-create' ? QualityInspectionCreatePage : QualityInspectionStatusPage;
    return <QualityInspectionPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
  }

  if (selectedModule.id === 'sales' && currentPageKey === 'create') {
    return (
      <SalesOrderCreatePage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'groupware' && currentPageKey === 'overview') {
    return (
      <OverviewPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
      />
    );
  }

  if (
    selectedModule.id === 'groupware' &&
    (currentPageKey === 'documents' || currentPageKey === 'read')
  ) {
    return (
      <DocumentStatusPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        selectedMenuPermissions={selectedMenuPermissions}
        dashboardScope={dashboardScope}
        onDashboardScopeChange={onDashboardScopeChange}
      />
    );
  }

  if (selectedModule.id === 'groupware' && currentPageKey === 'write') {
    return (
      <DocumentWritePage
        requestedApprovalId={requestedApprovalId}
        onRequestedApprovalClose={onRequestedApprovalClose}
        sharedDocumentId={sharedDocumentId}
        onSharedDocumentClose={onSharedDocumentClose}
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        dashboardScope={dashboardScope}
        onDashboardScopeChange={onDashboardScopeChange}
      />
    );
  }

  if (selectedModule.id === 'groupware' && currentPageKey === 'notice') {
    return (
      <CommunityNoticePage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        requestedPostId={requestedPostId}
        onRequestedPostClose={onRequestedPostClose}
      />
    );
  }

  if (selectedModule.id === 'groupware' && currentPageKey === 'archive') {
    return (
      <ArchiveBoardPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'groupware' && currentPageKey === 'workspace') {
    return (
      <WorkspacePage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'policies') {
    return <SystemPolicyPage isPlatformAdmin={isPlatformAdmin} selectedMenuPermissions={selectedMenuPermissions} breadcrumbItems={breadcrumbItems} />;
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'tenants') {
    return <TenantManagementPage isPlatformAdmin={isPlatformAdmin} selectedMenuPermissions={selectedMenuPermissions} breadcrumbItems={breadcrumbItems} />;
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'history') {
    return <HistoryPage selectedMenuPermissions={selectedMenuPermissions} breadcrumbItems={breadcrumbItems} />;
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'roles') {
    return (
      <RoleManagementPage
        selectedModule={selectedModule}
        isPlatformAdmin={isPlatformAdmin}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'accounts') {
    return <AccountManagementPage selectedModule={selectedModule} currentMenuName={currentMenuName}
      content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions}
      isTenantAdmin={isTenantAdmin} />;
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'menus') {
    return (
      <MenuManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isPlatformAdmin={isPlatformAdmin}
      />
    );
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'modules') {
    return (
      <ModuleManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        isPlatformAdmin={isPlatformAdmin}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (
    selectedModule.id === 'co' &&
    (currentPageKey === 'common-code' || currentPageKey === 'cmncodes')
  ) {
    return (
      <CommonCodeManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isPlatformAdmin={isPlatformAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && currentPageKey === 'warehouse') {
    return (
      <WarehouseManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && currentPageKey === 'workday') {
    return (
      <WorkdayManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
      />
    );
  }

  if (selectedModule.id === 'co' && currentPageKey === 'location') {
    return (
      <LocationManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && currentPageKey === 'customers') {
    return (
      <CustomerManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'co' && currentPageKey === 'form') {
    return (
      <DraftFormManagementPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
        breadcrumbItems={breadcrumbItems}
        selectedMenuPermissions={selectedMenuPermissions}
        isTenantAdmin={isTenantAdmin}
      />
    );
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'f1-grid-test') {
    return (
      <F1GridTestPage
        selectedModule={selectedModule}
        currentMenuName={currentMenuName}
        content={content}
      />
    );
  }

  if (selectedModule.id === 'settings' && currentPageKey === 'f1-grid-docs') {
    return <F1GridDocsPage />;
  }

  const isUnknownPageKey =
    Boolean(currentPageKey) &&
    !Object.prototype.hasOwnProperty.call(pageContentMap, currentPageKey) &&
    currentPageKey !== 'approval' &&
    currentPageKey !== 'empty-access';

  if (isUnknownPageKey) {
    return (
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <PageHeader
          breadcrumbItems={[selectedModule.name, currentMenuName]}
          description={content.description}
        />
        <Container maxWidth="xl" sx={{ py: 4 }}>
          <ComingSoonPage
            title={currentMenuName || selectedModule.name}
            description="현재 준비 중인 메뉴입니다. 빠른 시일 내에 제공될 예정입니다."
          />
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        breadcrumbItems={[selectedModule.name, currentMenuName]}
        description={content.description}
      />

      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 2,
            }}
          >
            {content.cards.map((card) => (
              <Card
                key={card.label}
                sx={{
                  borderRadius: 1,
                  border: '1px solid rgba(148,163,184,0.18)',
                  boxShadow: 'none',
                  bgcolor: 'background.paper',
                }}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Box
                    sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {card.label}
                    </Typography>
                    <Typography
                      variant="h5"
                      sx={{ fontWeight: 800, color: 'primary.main' }}
                    >
                      {card.value}
                    </Typography>
                    <Chip
                      label="상세 보기"
                      size="small"
                      sx={{
                        width: 'fit-content',
                        bgcolor: isDark
                          ? 'rgba(96, 165, 250, 0.18)'
                          : '#dbeafe',
                        color: isDark ? '#dbeafe' : '#1d4ed8',
                        fontWeight: 700,
                      }}
                    />
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>

          <Box
            sx={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 2 }}
          >
            <Card
              sx={{
                borderRadius: 1,
                border: '1px solid rgba(148,163,184,0.18)',
                boxShadow: 'none',
              }}
            >
              <CardContent sx={{ p: 2.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 2,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {currentMenuName} 현황
                  </Typography>
                  <Chip label="최근" size="small" color="primary" />
                </Box>
                <Stack spacing={1.5}>
                  {content.items.map((item) => (
                    <Box
                      key={item.title}
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.5,
                        border: '1px solid rgba(148,163,184,0.18)',
                        borderRadius: 1,
                        p: 1.5,
                      }}
                    >
                      <Typography sx={{ fontWeight: 700 }}>
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.meta}
                      </Typography>
                      {item.status ? (
                        <Chip
                          label={item.status}
                          size="small"
                          sx={{
                            alignSelf: 'flex-start',
                            mt: 0.5,
                            bgcolor: 'rgba(45, 212, 191, 0.14)',
                            color: 'success.main',
                            fontWeight: 700,
                          }}
                        />
                      ) : null}
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Card
              sx={{
                borderRadius: 1,
                border: '1px solid rgba(148,163,184,0.18)',
                boxShadow: 'none',
              }}
            >
              <CardContent sx={{ p: 2.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 2,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    업무 요약
                  </Typography>
                  <Box
                    component="span"
                    sx={{
                      display: 'flex',
                      fontSize: 18,
                      color: 'primary.main',
                    }}
                  >
                    <TrendIcon />
                  </Box>
                </Box>
                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      진행 건수
                    </Typography>
                    <Typography sx={{ fontWeight: 700 }}>
                      {content.cards[0]?.value ?? '0'}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      검토 항목
                    </Typography>
                    <Typography sx={{ fontWeight: 700 }}>
                      {content.cards[1]?.value ?? '0'}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      완료율
                    </Typography>
                    <Typography sx={{ fontWeight: 700 }}>
                      {content.cards[3]?.value ?? '0%'}
                    </Typography>
                  </Box>
                  <Divider />
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Chip label="대시보드" size="small" />
                    <Chip label="업무 추적" size="small" />
                    <Chip label="일정" size="small" />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

export function DashboardContent(props: DashboardContentProps) {
  return (
    <Suspense fallback={null}>
      <DashboardContentView {...props} />
    </Suspense>
  );
}

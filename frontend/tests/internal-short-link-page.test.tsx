import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import InternalShortLinkPage from '../src/pages/share/InternalShortLinkPage';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn() }));

function openPage() {
  function Destination() {
    const location = useLocation();
    return <div>수주 상세 페이지<span data-testid="destination">{location.pathname}{location.search}</span>
      <span data-testid="state">{JSON.stringify(location.state)}</span></div>;
  }
  render(<MemoryRouter initialEntries={['/s/AAAAAAAAAAAAAAAAAAAAAA']}>
    <Routes>
      <Route path="/s/:token" element={<InternalShortLinkPage />} />
      <Route path="/sales/order/status" element={<Destination />} />
      <Route path="/other" element={<div>잘못된 페이지</div>} />
    </Routes>
  </MemoryRouter>);
}

describe('internal short-link destination', () => {
  it('moves to the registered document page', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: {
      contentType: 'SALES_ORDER', contentId: 42, destination: '/sales/order/status?salesOrderId=42',
    } });
    openPage();
    expect(await screen.findByText('수주 상세 페이지')).toBeInTheDocument();
    expect(screen.getByTestId('destination')).toHaveTextContent('/sales/order/status');
    expect(screen.getByTestId('destination')).not.toHaveTextContent('?');
    expect(screen.getByTestId('state')).toHaveTextContent('"contentId":42');
  });

  it('opens the workspace page with the shared post id in state only', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: {
      contentType: 'WORKSPACE_POST', contentId: 42, destination: '/groupware/community/workspace?workspacePostId=42',
    } });
    function Destination() {
      const location = useLocation();
      return <div data-testid="target">{JSON.stringify({ path: location.pathname, search: location.search, state: location.state })}</div>;
    }
    render(<MemoryRouter initialEntries={['/s/AAAAAAAAAAAAAAAAAAAAAA']}>
      <Routes>
        <Route path="/s/:token" element={<InternalShortLinkPage />} />
        <Route path="/groupware/community/workspace" element={<Destination />} />
      </Routes>
    </MemoryRouter>);
    expect(JSON.parse((await screen.findByTestId('target')).textContent || '{}')).toEqual({
      path: '/groupware/community/workspace',
      search: '',
      state: { shortLinkDetail: { contentType: 'WORKSPACE_POST', contentId: 42, paramName: 'workspacePostId' } },
    });
  });

  it('opens stock opening status with the linked document id', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: {
      contentType: 'STOCK_OPENING', contentId: 42, destination: '/stock/opening-status?openingId=42',
    } });
    function Destination() {
      const location = useLocation();
      return <div data-testid="target">{JSON.stringify({
        path: location.pathname,
        search: location.search,
        state: location.state,
      })}</div>;
    }
    render(<MemoryRouter initialEntries={['/s/AAAAAAAAAAAAAAAAAAAAAA']}>
      <Routes>
        <Route path="/s/:token" element={<InternalShortLinkPage />} />
        <Route path="/stock/opening-status" element={<Destination />} />
      </Routes>
    </MemoryRouter>);
    const target = JSON.parse((await screen.findByTestId('target')).textContent || '{}');
    expect(target).toEqual({
      path: '/stock/opening-status',
      search: '',
      state: {
        shortLinkDetail: { contentType: 'STOCK_OPENING', contentId: 42, paramName: 'openingId' },
        openingId: 42,
      },
    });
  });

  it.each([
    ['DOCUMENT', '/groupware/doc/write?documentId=', '/groupware/doc/write', 'documentId'],
    ['NOTICE', '/groupware/community/notice?dashboardPostId=', '/groupware/community/notice', 'dashboardPostId'],
    ['SALES_QUOTATION', '/sales/quotation/quotation-status?quotationId=', '/sales/quotation/quotation-status', 'quotationId'],
    ['SALES_DELIVERY_PLAN', '/sales/delivery-plan/delivery-plan-status?deliveryPlanId=', '/sales/delivery-plan/delivery-plan-status', 'deliveryPlanId'],
    ['SALES_DELIVERY', '/sales/delivery/delivery-status?deliveryId=', '/sales/delivery/delivery-status', 'deliveryId'],
    ['SALES_STATEMENT', '/sales/delivery/statement-status?statementId=', '/sales/delivery/statement-status', 'statementId'],
    ['PURCHASE_REQUEST', '/materials/request/request-status?purchaseRequestId=', '/materials/request/request-status', 'purchaseRequestId'],
    ['PURCHASE_ORDER', '/materials/order/order-status?purchaseOrderId=', '/materials/order/order-status', 'purchaseOrderId'],
    ['PURCHASE_ARRIVAL', '/materials/arrival/arrival-status?purchaseArrivalId=', '/materials/arrival/arrival-status', 'purchaseArrivalId'],
    ['PURCHASE_RECEIPT', '/materials/receipt/receipt-status?purchaseReceiptId=', '/materials/receipt/receipt-status', 'purchaseReceiptId'],
    ['PURCHASE_OUTBOUND_REQUEST', '/materials/outbound/outbound-request-status?purchaseOutboundRequestId=', '/materials/outbound/outbound-request-status', 'purchaseOutboundRequestId'],
    ['QUALITY_INSPECTION', '/quality/inspect/inspect-status?qualityInspectionId=', '/quality/inspect/inspect-status', 'qualityInspectionId'],
  ])('passes %s through state without a query string', async (contentType, prefix, pathname, paramName) => {
    vi.mocked(apiGet).mockResolvedValue({ item: { contentType, contentId: 42, destination: `${prefix}42` } });
    function Destination() {
      const location = useLocation();
      return <div data-testid="target">{JSON.stringify({ path: location.pathname, search: location.search, state: location.state })}</div>;
    }
    render(<MemoryRouter initialEntries={['/s/AAAAAAAAAAAAAAAAAAAAAA']}>
      <Routes><Route path="/s/:token" element={<InternalShortLinkPage />} /><Route path={pathname} element={<Destination />} /></Routes>
    </MemoryRouter>);
    const target = JSON.parse((await screen.findByTestId('target')).textContent || '{}');
    expect(target).toEqual({ path: pathname, search: '', state: { shortLinkDetail: { contentType, contentId: 42, paramName } } });
  });

  it('shows the racing loading screen until resolution fails', async () => {
    let reject!: (error: Error) => void;
    vi.mocked(apiGet).mockReturnValue(new Promise((_, fail) => { reject = fail; }));
    openPage();
    expect(screen.getByTestId('share-link-loading').querySelector('.bs-mark .bs-lap')).toBeInTheDocument();
    reject(new Error('failed'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('share-link-loading')).not.toBeInTheDocument();
  });

  it('rejects a destination outside the registered document route', async () => {
    vi.mocked(apiGet).mockResolvedValue({ item: {
      contentType: 'SALES_ORDER', contentId: 42, destination: '/other',
    } });
    openPage();
    expect(await screen.findByText('접근할 수 없거나 삭제된 문서입니다.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveStyle({ flex: '1', justifyContent: 'center', alignItems: 'center' });
    expect(screen.queryByText('잘못된 페이지')).not.toBeInTheDocument();
  });
});

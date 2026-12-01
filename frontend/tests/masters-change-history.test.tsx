import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { act, type ReactElement } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeChangePath } from '../src/shared/components/change-history/changeFieldLabels';
import { usePriceChangeHistory } from '../src/pages/co/master/item-partner-prices/hooks/usePriceChangeHistory';
import type { ItemPartnerPriceRow } from '../src/pages/co/master/item-partner-prices/types/itemPartnerPrice.types';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);

describe('master change-history labels', () => {
  it('shows material screen column names and hides ids and legacy values', () => {
    expect(describeChangePath('MATERIAL', 'materialWeight')).toEqual({ label: '단위중량', hidden: false });
    expect(describeChangePath('MATERIAL', 'pkgWeight').label).toBe('PKG중량');
    expect(describeChangePath('MATERIAL', 'pkgQty').label).toBe('PKG수량');
    expect(describeChangePath('MATERIAL', 'materialNo').label).toBe('고객사품번');
    expect(describeChangePath('MATERIAL', 'warehouseCode').label).toBe('기본창고');
    expect(describeChangePath('MATERIAL', 'materialId').hidden).toBe(true);
    expect(describeChangePath('MATERIAL', 'itemClsId').hidden).toBe(true);
    expect(describeChangePath('MATERIAL', 'itemClsPath').label).toBe('품목분류');
  });

  it('uses the same price column names for purchase and sales prices', () => {
    for (const docType of ['ITEM_PURCHASE_PRICE', 'ITEM_SALES_PRICE']) {
      expect(describeChangePath(docType, 'unitPrice').label).toBe('원화단가');
      expect(describeChangePath(docType, 'startDt').label).toBe('적용 시작일');
      expect(describeChangePath(docType, 'orderTypeName').label).toBe('발주구분');
      expect(describeChangePath(docType, 'orderType').hidden).toBe(true);
      expect(describeChangePath(docType, 'priceId').hidden).toBe(true);
    }
  });
});

describe('price change-history hook', () => {
  type HookProps = Parameters<typeof usePriceChangeHistory>[0];
  const row = (priceId: number | string) => ({
    priceId, materialCode: '000101', materialName: 'Flour', customerCode: '000201', customerName: 'Mill',
    startDt: '2026-12-01',
  }) as ItemPartnerPriceRow;
  const rows = [row(44), row(45), row('new-price-1')];
  const setup = (overrides: Partial<HookProps> = {}) => renderHook(
    (props: HookProps) => usePriceChangeHistory(props),
    { initialProps: { rows, tradeType: '매입', hasChanges: false, canRead: true, ...overrides } as HookProps },
  );

  it('enables the button only for one saved row and opens the purchase document', () => {
    const { result } = setup();
    expect(result.current.action).toMatchObject({ label: '변경 이력', visible: true, disabled: true });
    expect(result.current.dialog).toBeNull();

    act(() => result.current.onSelectionChange([44]));
    expect(result.current.action.disabled).toBe(false);
    const dialog = result.current.dialog as ReactElement<{ docType: string; docId: number; description: string }>;
    expect(dialog.props).toMatchObject({ docType: 'ITEM_PURCHASE_PRICE', docId: 44 });
    expect(dialog.props.description).toContain('000101 Flour');
    expect(dialog.props.description).toContain('2026-12-01');

    act(() => result.current.onSelectionChange([44, 45]));
    expect(result.current.action.disabled).toBe(true);
    act(() => result.current.onSelectionChange(['new-price-1']));
    expect(result.current.action.disabled).toBe(true);
  });

  it('uses the sales document, hides without read permission and blocks with unsaved changes', () => {
    const sales = setup({ tradeType: '매출' });
    act(() => sales.result.current.onSelectionChange([45]));
    expect((sales.result.current.dialog as ReactElement<{ docType: string }>).props.docType).toBe('ITEM_SALES_PRICE');

    const blocked = setup({ hasChanges: true });
    act(() => blocked.result.current.onSelectionChange([44]));
    expect(blocked.result.current.action.disabled).toBe(true);

    expect(setup({ canRead: false }).result.current.action.visible).toBe(false);
  });

  it('keeps the same selection state when the grid reports an equal selection', () => {
    const { result } = setup();
    act(() => result.current.onSelectionChange([44]));
    const first = result.current.onSelectionChange;
    act(() => result.current.onSelectionChange([44]));
    expect(result.current.onSelectionChange).toBe(first);
  });
});

describe('material change-history button', () => {
  const source = {
    expiryedStatus: 'NONE', safeInvoice: 0, materialWeight: null, expiryedCount: null, matCataType: '',
    materialId: 1, tenantId: 9, materialCode: '000001', materialName: '생초콜릿', materialTypeCode: 'RAW',
    childCount: 0, useAt: 'Y',
  };
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.sessionStorage.setItem('s-erp:page:material-management', JSON.stringify({
      version: 1, value: { keyword: '', detailValues: {}, viewMode: 'LIST' },
    }));
    api.apiGet.mockImplementation(async (url: string) => {
      if (url.includes('/system/history/change/')) return { resultList: [], resultCnt: 0 };
      return { resultList: url.endsWith('/options') || url.includes('/classifications/') ? [] : [source] };
    });
  });

  it('opens the change history of the selected saved material', async () => {
    render(<ThemeProvider theme={createTheme()}><NotificationProvider>
      <DashboardContent
        selectedModule={{ id: 'co', name: '기준정보', icon: null, tree: [], menus: [] }}
        currentMenuName="품목관리" currentPageKey="materials"
        content={{ title: '품목관리', description: '품목', cards: [], items: [] }}
        selectedMenuPermissions={{ read: true, create: true, update: true, delete: false, excel: false }}
        isTenantAdmin
      />
    </NotificationProvider></ThemeProvider>);
    await screen.findByText('생초콜릿');
    const button = screen.getByRole('button', { name: '변경 이력' });
    expect(button).toBeDisabled();

    fireEvent.click(screen.getByRole('gridcell', { name: '000001' }));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog', { name: /변경 이력/ });
    expect(within(dialog).getByText(/품목: 000001 생초콜릿/)).toBeInTheDocument();
    await waitFor(() => expect(api.apiGet).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/system/history/change/documents/MATERIAL/1?'),
    ));
  }, 20000);
});

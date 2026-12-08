import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSalesOrder,
  deleteSalesOrder,
  fetchSalesUnitPrice,
  getSalesOrder,
  updateSalesOrder,
} from '../src/pages/sales/order/create/services/salesOrder.service';
import {
  searchOrderCustomers,
  searchOrderQuotations,
} from '../src/pages/sales/order/create/services/salesOrderMaster.service';
import { SalesOrderCreatePage } from '../src/pages/sales/order/create/SalesOrderCreatePage';
import { SalesOrderEditorDialog } from '../src/pages/sales/order/status/components/SalesOrderEditorDialog';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { useState } from 'react';
import type {
  SalesOrderCreated,
  SalesOrderItem,
} from '../src/pages/sales/order/create/types/salesOrder.types';
import type { MenuPermission } from '../src/pages/dashboard/types/dashboard';
import { getSystemDate } from '../src/shared/services/systemDateService';
import { fetchSalesOrderCommonCodes } from '../src/pages/sales/order/services/salesOrderCommonCode.service';
import { GridDecimalModuleProvider } from '../src/shared/components/f1-grid/core/GridDecimalPolicy';
import { uploadCommonFile } from '../src/shared/services/commonContentApi';
import * as decimalPolicyService from '../src/shared/services/gridDecimalPolicy.service';

vi.mock('../src/shared/services/commonContentApi', () => ({
  fetchCommonFiles: vi.fn(async () => []),
  uploadCommonFile: vi.fn(),
  deleteCommonFile: vi.fn(),
  downloadCommonFile: vi.fn(),
}));
vi.mock('../src/shared/services/systemDateService', () => ({
  getSystemDate: vi.fn(),
}));
vi.mock('../src/pages/sales/order/services/salesOrderCommonCode.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/pages/sales/order/services/salesOrderCommonCode.service')>();
  return { ...actual, fetchSalesOrderCommonCodes: vi.fn() };
});
vi.mock('../src/pages/sales/order/create/services/salesOrder.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/pages/sales/order/create/services/salesOrder.service')>();
  return {
    ...actual,
    createSalesOrder: vi.fn(),
    deleteSalesOrder: vi.fn(),
    fetchSalesUnitPrice: vi.fn(),
    getSalesOrder: vi.fn(),
    updateSalesOrder: vi.fn(),
  };
});

vi.mock('../src/pages/sales/order/create/services/salesOrderMaster.service', () => ({
  searchOrderCustomers: vi.fn(async () => [
    { id: 10, code: 'C-10', name: '거래처 10' },
  ]),
  searchOrderMaterials: vi.fn(async () => [
    { id: 20, code: 'M-20', name: '품목 20' },
  ]),
  searchOrderQuotations: vi.fn(async () => [
    { id: 71, code: 'QT-20261116-0001', name: '거래처 10', customerId: 10 },
  ]),
}));
vi.mock('../src/pages/sales/master/destination/services/salesDestination.service', () => ({
  searchSalesDestinations: vi.fn(async () => [{ id: 90, code: 'D-90', name: '납품처 90' }]),
}));

const createSalesOrderMock = vi.mocked(createSalesOrder);
const searchOrderCustomersMock = vi.mocked(searchOrderCustomers);
const searchOrderQuotationsMock = vi.mocked(searchOrderQuotations);
const getSalesOrderMock = vi.mocked(getSalesOrder);
const updateSalesOrderMock = vi.mocked(updateSalesOrder);
const deleteSalesOrderMock = vi.mocked(deleteSalesOrder);
const fetchSalesUnitPriceMock = vi.mocked(fetchSalesUnitPrice);
const getSystemDateMock = vi.mocked(getSystemDate);
const fetchSalesOrderCommonCodesMock = vi.mocked(fetchSalesOrderCommonCodes);

describe('sales order entry page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSystemDateMock.mockResolvedValue('2000-02-03');
    fetchSalesUnitPriceMock.mockResolvedValue(null);
    fetchSalesOrderCommonCodesMock.mockResolvedValue({
      orderStatusOptions: [
        { value: '수주등록', label: '신규 접수' },
        { value: '생산대기', label: '생산 대기' },
      ],
      progressStatusOptions: [
        { value: '대기', label: '대기 중' },
        { value: '수주등록', label: '신규 접수' },
      ],
      deliveryMethodOptions: [
        { value: 'PARCEL', label: '택배 배송' },
        { value: 'CARGO', label: '화물 배송' },
      ],
      receiptMethodOptions: [{ value: 'EMAIL', label: '이메일' }, { value: 'FAX', label: '팩스' }],
      orderTypeOptions: [{ value: 'NORMAL', label: '일반' }, { value: 'SAMPLE', label: '샘플' }],
    });
    getSalesOrderMock.mockResolvedValue(loadedOrder());
    searchOrderCustomersMock.mockResolvedValue([
      { id: 10, code: 'C-10', name: '거래처 10' },
    ]);
    searchOrderQuotationsMock.mockResolvedValue([
      { id: 71, code: 'QT-20261116-0001', name: '거래처 10', customerId: 10 },
    ]);
  });

  it('disables order editing and saving when the decimal policy cannot be loaded', async () => {
    const policy = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockRejectedValue(new Error('offline'));
    try {
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} selectedMenuPermissions={{ read: true, create: true }} />
      </GridDecimalModuleProvider> }]);
      render(<RouterProvider router={router} />);
      expect(await screen.findByText('소수점 정책을 불러오지 못했습니다. 다시 조회해 주세요.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '저장', exact: true })).toBeDisabled();
    } finally { policy.mockRestore(); }
  });

  it('updates loaded order totals when the currency policy arrives after the order', async () => {
    const rules = { SALES: {
      number: { places: 0, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      decimal: { places: 6, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      currency: { places: 6, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
    } };
    let resolvePolicy!: (value: typeof rules) => void;
    const strict = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict')
      .mockImplementation(() => new Promise((resolve) => { resolvePolicy = resolve; }));
    const standard = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
    try {
      const loaded = loadedOrder();
      loaded.details[0].supplyAmt = '1.234567';
      loaded.details[0].vatAmt = '0.123456';
      loaded.details[0].totalAmt = '1.358023';
      getSalesOrderMock.mockResolvedValue(loaded);
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} mode="edit" salesOrderId={300}
          selectedMenuPermissions={{ read: true, update: true }} />
      </GridDecimalModuleProvider> }]);
      render(<RouterProvider router={router} />);
      await screen.findByDisplayValue('SO-20261027-0001');
      await act(async () => { resolvePolicy(rules); });
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
        /공급가 합계\s*1\.234567\s*부가세 합계\s*0\.123456\s*총 합계\s*1\.358023/,
      ));
    } finally { strict.mockRestore(); standard.mockRestore(); }
  });

  it('updates totals from edited rows when the currency policy changes', async () => {
    const rules = { SALES: {
      number: { places: 0, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      decimal: { places: 3, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      currency: { places: 3, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
    } };
    const strict = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
    const standard = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
    try {
      const loaded = loadedOrder();
      loaded.details[0].supplyAmt = '200.000';
      loaded.details[0].vatAmt = '20.000';
      loaded.details[0].totalAmt = '220.000';
      getSalesOrderMock.mockResolvedValue(loaded);
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} mode="edit" salesOrderId={300}
          selectedMenuPermissions={{ read: true, update: true }} />
      </GridDecimalModuleProvider> }]);
      render(<RouterProvider router={router} />);
      await screen.findByDisplayValue('SO-20261027-0001');
      await waitFor(() => expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled());
      const row = screen.getByRole('row', { name: /order-line-450 행 선택/ });
      fireEvent.doubleClick(within(row).getAllByRole('gridcell')[6]);
      fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '30.123' } });
      fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'Enter', code: 'Enter' });
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent('230.123'));
      const updated = { SALES: { ...rules.SALES, currency: { ...rules.SALES.currency, places: 2 } } };
      strict.mockResolvedValue(updated);
      standard.mockResolvedValue(updated);
      await act(async () => { decimalPolicyService.resetGridDecimalPolicyCache(); });
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
        /공급가 합계\s*200\.00\s*부가세 합계\s*30\.12\s*총 합계\s*230\.12/,
      ));
    } finally { strict.mockRestore(); standard.mockRestore(); }
  });

  it('saves an exact six-place price without losing digits after grid editing', async () => {
    const rules = { SALES: {
      number: { places: 0, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      decimal: { places: 6, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      currency: { places: 3, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
    } };
    const strict = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
    const standard = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
    try {
      const loaded = loadedOrder();
      loaded.deliveryDt = '2026-11-30';
      loaded.details[0].orderQty = 1;
      getSalesOrderMock.mockResolvedValue(loaded);
      updateSalesOrderMock.mockResolvedValue(loaded);
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} mode="edit" salesOrderId={300}
          selectedMenuPermissions={{ read: true, update: true }} />
      </GridDecimalModuleProvider> }]);
      render(<RouterProvider router={router} />);
      await screen.findByDisplayValue('SO-20261027-0001');
      await waitFor(() => expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled());
      const row = screen.getByRole('row', { name: /order-line-450 행 선택/ });
      fireEvent.doubleClick(within(row).getAllByRole('gridcell')[4]);
      const editor = screen.getByRole('spinbutton');
      fireEvent.change(editor, { target: { value: '1234567890123.100001' } });
      fireEvent.keyDown(editor, { key: 'Enter', code: 'Enter' });
      expect(within(row).getAllByRole('gridcell')[4]).toHaveTextContent('1,234,567,890,123.100001');
      fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
      await waitFor(() => expect(updateSalesOrderMock).toHaveBeenCalledWith(300, expect.objectContaining({
        details: [expect.objectContaining({ unitPrice: '1234567890123.100001' })],
      })));
    } finally { strict.mockRestore(); standard.mockRestore(); }
  });

  it('rejects fractional quantity input under the zero-place policy', async () => {
    const rules = { SALES: {
      number: { places: 0, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      decimal: { places: 6, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
      currency: { places: 3, trailingZeros: 'FIXED' as const, rounding: 'DOWN' as const },
    } };
    const strict = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
    const standard = vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
    try {
      const loaded = loadedOrder();
      loaded.deliveryDt = '2026-11-30';
      getSalesOrderMock.mockResolvedValue(loaded);
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} mode="edit" salesOrderId={300}
          selectedMenuPermissions={{ read: true, update: true }} />
      </GridDecimalModuleProvider> }]);
      render(<RouterProvider router={router} />);
      await screen.findByDisplayValue('SO-20261027-0001');
      await waitFor(() => expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled());
      const row = screen.getByRole('row', { name: /order-line-450 행 선택/ });
      fireEvent.doubleClick(within(row).getAllByRole('gridcell')[3]);
      const editor = screen.getByRole('spinbutton');
      fireEvent.change(editor, { target: { value: '1.5' } });
      expect(editor).toHaveValue(2);
      const save = screen.getByRole('button', { name: '저장', exact: true });
      fireEvent.mouseDown(save);
      expect(within(row).getAllByRole('gridcell')[3]).toHaveTextContent('2');
      expect(updateSalesOrderMock).not.toHaveBeenCalled();
    } finally { strict.mockRestore(); standard.mockRestore(); }
  });

  it('orders the header fields according to the requested entry layout', async () => {
    renderSalesOrderPage();
    await screen.findByDisplayValue('2000-02-03');
    const fields = [
      screen.getByLabelText('수주번호'),
      screen.getByLabelText(/수주일자/, { selector: 'input' }),
      screen.getByLabelText('납기일자'),
      screen.getByLabelText('수주상태'),
      screen.getByLabelText(/거래처/, { selector: 'input' }),
      screen.getByLabelText(/납품처/, { selector: 'input' }),
      screen.getByLabelText(/매출처/, { selector: 'input' }),
      screen.getByLabelText('견적번호'),
      screen.getByRole('combobox', { name: '배송방법' }),
      screen.getByLabelText('비고'),
    ];
    for (let index = 1; index < fields.length; index += 1) {
      expect(fields[index - 1].compareDocumentPosition(fields[index]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('requires a customer before selecting a destination and shows the billing customer picker', async () => {
    renderSalesOrderPage();
    await screen.findByDisplayValue('2000-02-03');
    expect(screen.getByRole('button', { name: '납품처 선택' })).toBeDisabled();
    expect(screen.getByLabelText(/매출처/, { selector: 'input' })).toBeInTheDocument();
    expect(screen.queryByLabelText('납품장소')).not.toBeInTheDocument();
  });

  it('uses the server date as the initial order date for a new order', async () => {
    renderSalesOrderPage();

    expect(await screen.findByDisplayValue('2000-02-03')).toBeInTheDocument();
    expect(getSystemDateMock).toHaveBeenCalledOnce();
  });

  it('does not use the browser date when the server date cannot be loaded', async () => {
    getSystemDateMock.mockRejectedValueOnce(new Error('offline'));
    renderSalesOrderPage();

    expect(await screen.findByText(/서버 기준일을 불러오지 못했습니다\./)).toBeInTheDocument();
    expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveValue('');
  });

  it('displays common-code names and lets delivery method retain its code value', async () => {
    getSalesOrderMock.mockResolvedValue({
      ...loadedOrder(),
      deliveryDt: '2026-11-30',
      deliveryMethod: 'PARCEL',
    });
    renderSalesOrderPage(undefined, { mode: 'edit', salesOrderId: 300 });

    await screen.findByDisplayValue('SO-20261027-0001');
    await waitFor(() => {
      expect(screen.getByLabelText('수주상태')).toHaveValue('신규 접수');
    });
    const deliveryMethod = screen.getByRole('combobox', { name: '배송방법' });
    expect(deliveryMethod).toHaveTextContent('택배 배송');
    fireEvent.mouseDown(deliveryMethod);
    fireEvent.click(await screen.findByRole('option', { name: '화물 배송' }));
    expect(deliveryMethod).toHaveTextContent('화물 배송');
  });

  it('shows a common-code load error and retries the lookup', async () => {
    fetchSalesOrderCommonCodesMock
      .mockRejectedValueOnce(new Error('공통코드 조회 실패'))
      .mockResolvedValueOnce({
        orderStatusOptions: [{ value: '수주등록', label: '신규 접수' }],
        progressStatusOptions: [{ value: '수주등록', label: '신규 접수' }],
        deliveryMethodOptions: [{ value: 'PARCEL', label: '택배 배송' }],
        receiptMethodOptions: [{ value: 'EMAIL', label: '이메일' }],
        orderTypeOptions: [{ value: 'NORMAL', label: '일반' }],
      });
    renderSalesOrderPage();

    expect(await screen.findByText('공통코드 조회 실패')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '공통코드 다시 불러오기' }));

    expect(await screen.findByRole('combobox', { name: '배송방법' })).toBeEnabled();
    expect(fetchSalesOrderCommonCodesMock).toHaveBeenCalledTimes(2);
  });

  it('shows only the common-code error when the business date lookup also fails', async () => {
    fetchSalesOrderCommonCodesMock.mockRejectedValueOnce(new Error('공통코드 조회 실패'));
    vi.mocked(getSystemDate).mockRejectedValueOnce(new Error('기준일 조회 실패'));
    renderSalesOrderPage();

    expect(await screen.findByText('공통코드 조회 실패')).toBeInTheDocument();
    await waitFor(() => expect(getSystemDate).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(/기준일 조회 실패/)).not.toBeInTheDocument();
  });

  it('does not replace missing common codes with hard-coded delivery options', async () => {
    fetchSalesOrderCommonCodesMock.mockResolvedValue({
      orderStatusOptions: [],
      progressStatusOptions: [],
      deliveryMethodOptions: [],
      receiptMethodOptions: [],
      orderTypeOptions: [],
    });
    renderSalesOrderPage();

    expect(await screen.findByText(/수주 공통코드가 등록되지 않았습니다/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: '배송방법' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('requires the header delivery date before saving', async () => {
    renderSalesOrderPage();

    await screen.findByDisplayValue('2000-02-03');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText('납기일자를 입력해 주세요.')).toBeInTheDocument();
    expect(createSalesOrderMock).not.toHaveBeenCalled();
  });

  it('copies the header delivery date into a newly added detail row', async () => {
    renderSalesOrderPage();

    await screen.findByDisplayValue('2000-02-03');
    fireEvent.change(screen.getByLabelText('납기일자'), {
      target: { value: '2026-11-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));

    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    expect(within(row).getAllByRole('gridcell')[8]).toHaveTextContent('2026-11-30');
  });

  it('shows amount overflow and keeps the previous quantity when editing a detail row', async () => {
    renderSalesOrderPage();
    await selectCustomer();
    fireEvent.change(screen.getByLabelText('납기일자'), {
      target: { value: '2026-11-30' },
    });
    await addAndCompleteDetail(false);

    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    fireEvent.doubleClick(within(row).getAllByRole('gridcell')[3]);
    const editor = screen.getByRole('spinbutton');
    fireEvent.change(editor, { target: { value: '999999999999999999999999999' } });
    fireEvent.keyDown(editor, { key: 'Enter', code: 'Enter' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '계산된 공급가 계산 결과가 지원 범위를 초과했습니다.',
    );
    expect(within(row).getByRole('gridcell', { name: '2' })).toBeInTheDocument();
  }, 10000);

  it('normalizes form dates on blur and again when saving without blur', async () => {
    updateSalesOrderMock.mockResolvedValue(loadedOrder());
    renderSalesOrderPage(undefined, { mode: 'edit', salesOrderId: 300 });
    await screen.findByDisplayValue('SO-20261027-0001');
    expect(screen.getByRole('button', { name: '수주일자 달력 열기' })).toBeEnabled();
    const orderDate = screen.getByLabelText(/수주일자/, { selector: 'input' });
    const deliveryDate = screen.getByLabelText('납기일자') as HTMLInputElement;
    fireEvent.change(orderDate, { target: { value: '20261117' } });
    fireEvent.blur(orderDate);
    expect(orderDate).toHaveValue('2026-11-17');
    fireEvent.change(deliveryDate, { target: { value: '261118' } });
    fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
    await waitFor(() => expect(updateSalesOrderMock).toHaveBeenCalledWith(
      300, expect.objectContaining({ orderDt: '2026-11-17', deliveryDt: '2026-11-18' }),
    ));
  }, 15000);

  it.each(['수주일자', '납기일자'])('blocks invalid %s without discarding its input', async (label) => {
    renderSalesOrderPage(undefined, { mode: 'edit', salesOrderId: 300 });
    await screen.findByDisplayValue('SO-20261027-0001');
    const input = screen.getByLabelText(new RegExp(label), { selector: 'input' });
    fireEvent.change(input, { target: { value: '20260230' } });
    fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveValue('20260230');
    expect(updateSalesOrderMock).not.toHaveBeenCalled();
  });

  it('읽기전용 배경을 실제 편집 가능 여부에 따라 표시한다', () => {
    renderSalesOrderPage();
    const background = (label: string) => {
      const input = screen.getByLabelText(new RegExp(label), { selector: 'input, textarea' });
      return getComputedStyle(input.closest('.MuiInputBase-root')!).backgroundColor;
    };

    expect(background('수주번호')).toBe('rgba(0, 0, 0, 0.12)');
    expect(background('수주상태')).toBe('rgba(0, 0, 0, 0.12)');
    expect(background('거래처')).not.toBe('rgba(0, 0, 0, 0.12)');
    expect(background('견적번호')).not.toBe('rgba(0, 0, 0, 0.12)');
    expect(screen.getByRole('button', { name: '거래처 선택' })).toBeEnabled();
  });

  it('권한이 없으면 모든 기본정보에 읽기전용 배경을 표시한다', () => {
    renderSalesOrderPage({ read: true, create: false, update: false, delete: false });
    for (const label of ['수주번호', '수주일자', '거래처', '납품처', '매출처', '견적번호', '납기일자', '수주상태', '비고']) {
      const input = screen.getByLabelText(new RegExp(label), { selector: 'input, textarea' });
      expect(getComputedStyle(input.closest('.MuiInputBase-root')!).backgroundColor).toBe('rgba(0, 0, 0, 0.12)');
    }
    expect(screen.getByRole('combobox', { name: '배송방법' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: '거래처 선택' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '수주일자 달력 열기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '납기일자 달력 열기' })).toBeDisabled();
  });

  it('renders the sales order form with its breadcrumb and API notice', () => {
    renderSalesOrderPage();
    expect(screen.getByRole('region', { name: '수주 입력 내용' })).toHaveStyle({
      paddingTop: '16px',
      paddingLeft: '16px',
      paddingRight: '16px',
      paddingBottom: '16px',
    });
    expect(screen.getByRole('grid', { name: '수주 상세 목록' }).parentElement).toHaveStyle({
      paddingLeft: '16px', paddingRight: '16px',
    });

    const formGrid = screen.getByLabelText('수주번호')
      .closest('.MuiFormControl-root')
      ?.parentElement;

    expect(formGrid).toHaveStyle({ columnGap: '16px', rowGap: '8px' });
    const customerTrigger = screen.getByRole('button', { name: '거래처 선택' });
    expect(customerTrigger.closest('.MuiInputAdornment-root')).not.toBeNull();
    expect(customerTrigger.closest('.MuiStack-root')).toHaveStyle({
      marginTop: '0px',
    });
    expect(
      screen.queryByRole('button', { name: '선택', exact: true }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('수주번호')).toHaveValue(
      '저장 시 자동 채번',
    );
    expect(screen.getByText('영업관리 > 수주관리 > 수주등록')).toBeInTheDocument();
    expect(
      screen.queryByText(/저장 API는 아직 연결되지 않았습니다/),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();

  });

  it('places add-row beside material picker in the grid header and removes rows via the context menu', () => {
    renderSalesOrderPage();

    expect(
      screen.queryByRole('button', { name: '선택 행 삭제' }),
    ).not.toBeInTheDocument();
    const gridHeader = screen.getByTestId('sales-order-detail-toolbar');
    const toolbarButtons = within(gridHeader)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(toolbarButtons).toEqual(['상세 행 추가', '품목 선택']);

    fireEvent.click(
      within(gridHeader).getByRole('button', { name: '상세 행 추가' }),
    );
    expect(screen.getByRole('grid', { name: '수주 상세 목록' })).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });

    fireEvent.contextMenu(within(row).getAllByRole('gridcell')[1]);
    fireEvent.click(screen.getByRole('menuitem', { name: '행 삭제' }));
    expect(
      screen.queryByRole('row', { name: /order-line-.*행 선택/ }),
    ).not.toBeInTheDocument();
  });

  it('requires 접수방법 and 수주구분 before a legacy order with null values can be saved', async () => {
    getSalesOrderMock.mockResolvedValue({ ...loadedOrder(), receiptMethod: null, orderType: null });
    renderSalesOrderPage(undefined, { mode: 'edit', salesOrderId: 300 });
    await screen.findByDisplayValue('SO-20261027-0001');
    const receipt = screen.getByRole('combobox', { name: /^접수방법/ });
    const type = screen.getByRole('combobox', { name: /^수주구분/ });
    expect(receipt).toHaveTextContent(/^​?$/);
    expect(screen.getByRole('button', { name: '저장', exact: true })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('비고'), { target: { value: '메모' } });
    fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
    expect(await screen.findByText('접수방법을 선택해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('수주구분을 선택해 주세요.')).toBeInTheDocument();
    expect(updateSalesOrderMock).not.toHaveBeenCalled();

    fireEvent.mouseDown(receipt);
    fireEvent.click(await screen.findByRole('option', { name: '팩스' }));
    fireEvent.mouseDown(type);
    fireEvent.click(await screen.findByRole('option', { name: '샘플' }));
    expect(screen.queryByText('접수방법을 선택해 주세요.')).not.toBeInTheDocument();
  }, 15000);

  it('fills the sales unit price on item add and re-fetches every row when the customer changes', async () => {
    fetchSalesUnitPriceMock.mockResolvedValue({ unitPrice: 1500, currency: 'KRW', taxType: 'ZERO_RATED', vatIncludedAt: 'N' });
    renderSalesOrderPage();
    await screen.findByDisplayValue('2000-02-03');
    await selectCustomer();
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    fireEvent.doubleClick(within(row).getAllByRole('gridcell')[1]);
    fireEvent.click(within(row).getByRole('button', { name: '코드 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(await screen.findByRole('button', { name: 'M-20 품목 20 선택' }));

    await waitFor(() => expect(fetchSalesUnitPriceMock).toHaveBeenCalledWith(20, 10, '2000-02-03'));
    await waitFor(() => expect(within(screen.getByRole('row', { name: /order-line-.*행 선택/ }))
      .getAllByRole('gridcell')[4]).toHaveTextContent(/1,?500/));
    // 행이 없던 상태의 첫 단가가 헤더 부가세구분 기본값을 정한다.
    expect(screen.getByRole('combobox', { name: '부가세구분' })).toHaveTextContent('영세');

    fetchSalesUnitPriceMock.mockClear();
    searchOrderCustomersMock.mockResolvedValue([{ id: 11, code: 'C-11', name: '거래처 11' }]);
    fireEvent.click(screen.getByRole('button', { name: '거래처 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(await screen.findByRole('button', { name: 'C-11 거래처 11 선택' }));
    await waitFor(() => expect(fetchSalesUnitPriceMock).toHaveBeenCalledWith(20, 11, '2000-02-03'));
    expect(await screen.findByText(/거래처 변경으로 단가를 다시 불러왔습니다/)).toBeInTheDocument();
  }, 20000);

  it('duplicates a detail row from the context menu with a new row id', async () => {
    renderSalesOrderPage();
    await addAndCompleteDetail();

    const sourceRow = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    fireEvent.contextMenu(within(sourceRow).getAllByRole('gridcell')[1]);
    fireEvent.click(screen.getByRole('menuitem', { name: '행 복사' }));

    const rows = screen.getAllByRole('row', { name: /order-line-.*행 선택/ });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(within(row).getByRole('gridcell', { name: 'M-20' })).toBeInTheDocument();
    }
  }, 15000);

  it('lets users select a material from the selected detail row without editing a cell', async () => {
    renderSalesOrderPage();
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));

    expect(screen.getByRole('button', { name: '품목 선택' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: '품목 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'M-20 품목 20 선택' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const updatedRow = screen.getByRole('row', {
      name: /order-line-.*행 선택/,
    });
    expect(
      within(updatedRow).getByRole('gridcell', { name: 'M-20' }),
    ).toBeInTheDocument();
    expect(
      within(updatedRow).getByRole('gridcell', { name: '품목 20' }),
    ).toBeInTheDocument();
  }, 10000);

  it('selects a quotation into the optional number and clears it when its customer changes', async () => {
    searchOrderCustomersMock.mockResolvedValue([
      { id: 10, code: 'C-10', name: '거래처 10' },
      { id: 20, code: 'C-20', name: '거래처 20' },
    ]);
    renderSalesOrderPage();
    await selectCustomer();

    fireEvent.click(screen.getByRole('button', { name: '견적 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'QT-20261116-0001 거래처 10 선택',
      }),
    );

    expect(await screen.findByLabelText('견적번호')).toHaveValue('QT-20261116-0001');
    expect(searchOrderQuotationsMock).toHaveBeenCalledWith(10, '');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '거래처 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'C-20 거래처 20 선택' }),
    );

    await waitFor(() => {
      expect(screen.getByLabelText('견적번호')).toHaveValue('');
    });
  }, 15000);

  it('preserves a loaded legacy quotation number when the order customer changes', async () => {
    searchOrderCustomersMock.mockResolvedValue([
      { id: 10, code: 'C-10', name: '거래처 10' },
      { id: 20, code: 'C-20', name: '거래처 20' },
    ]);
    renderSalesOrderPage(undefined, { mode: 'edit', salesOrderId: 300 });

    await waitFor(() => {
      expect(screen.getByLabelText('견적번호')).toHaveValue('Q-LOADED');
      expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue(
        'C-10 · 거래처 10',
      );
      expect(screen.getByRole('textbox', { name: '납품처' })).toHaveValue('D-90 · 납품처 90');
    });

    fireEvent.click(screen.getByRole('button', { name: '거래처 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'C-20 거래처 20 선택' }),
    );

    await waitFor(() => {
      expect(screen.getByLabelText('견적번호')).toHaveValue('Q-LOADED');
      expect(screen.getByRole('textbox', { name: '납품처' })).toHaveValue('');
    });
  }, 15000);

  it('recalculates line and order totals when grid amounts are edited', async () => {
    const rules = { SALES: {
      number: { places: 6, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
      decimal: { places: 6, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
      currency: { places: 2, trailingZeros: 'AUTO' as const, rounding: 'HALF_UP' as const },
    } };
    vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(rules);
    vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(rules);
    const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
      <SalesOrderCreatePage {...salesOrderPageProps} selectedMenuPermissions={{ read: true, create: true, update: true, delete: true }} />
    </GridDecimalModuleProvider> }]);
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));

    const editCell = (cellIndex: number, value: string) => {
      const row = screen.getByRole('row', {
        name: /order-line-.*행 선택/,
      });
      const cell = within(row).getAllByRole('gridcell')[cellIndex];
      fireEvent.doubleClick(cell);
      const editor = screen.getByRole('spinbutton');
      fireEvent.change(editor, { target: { value } });
      fireEvent.keyDown(editor, { key: 'Enter', code: 'Enter' });
    };

    editCell(3, '2');
    editCell(4, '100');

    const grid = screen.getByRole('grid', { name: '수주 상세 목록' });
    expect(within(grid).getByRole('gridcell', { name: '200' })).toBeInTheDocument();
    const summary = within(grid).getByTestId('f1-grid-summary-bottom');
    expect(within(summary).getByRole('gridcell', { name: '주문수량 집계' })).toHaveTextContent('2');
    expect(within(summary).getByRole('gridcell', { name: '공급가 집계' })).toHaveTextContent('200');
    expect(within(summary).getByRole('gridcell', { name: '라인합계 집계' })).toHaveTextContent('220');
    await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
      /공급가 합계\s*200\s*부가세 합계\s*20\s*총 합계\s*220/,
    ));

    editCell(6, '30');
    expect(within(summary).getByRole('gridcell', { name: '부가세 집계' })).toHaveTextContent('30');
    expect(within(summary).getByRole('gridcell', { name: '라인합계 집계' })).toHaveTextContent('230');
    await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
      /공급가 합계\s*200\s*부가세 합계\s*30\s*총 합계\s*230/,
    ));
  });

  it('marks required header fields and detail grid columns', () => {
    renderSalesOrderPage();

    expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toBeRequired();
    expect(screen.getByLabelText('납기일자')).toBeRequired();
    expect(screen.getByLabelText(/거래처/, { selector: 'input' })).toBeRequired();
    expect(screen.getByLabelText(/견적번호/)).not.toBeRequired();

    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
    const grid = screen.getByRole('grid', { name: '수주 상세 목록' });
    expect(within(grid).getByLabelText('품목코드 필수')).toBeInTheDocument();
    expect(within(grid).getByLabelText('주문수량 필수')).toBeInTheDocument();
    expect(within(grid).getByLabelText('단가 필수')).toBeInTheDocument();
    expect(within(grid).queryByLabelText('납기 필수')).not.toBeInTheDocument();
  });

  it('uses the same content spacing for order-save errors and validation messages', async () => {
    createSalesOrderMock.mockRejectedValue(new Error('수주 저장에 실패했습니다.'));
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('수주 저장에 실패했습니다.');
    expect(alert.parentElement).toHaveStyle({
      paddingTop: '16px',
      paddingBottom: '16px',
    });
  }, 15000);

  it('highlights invalid detail cells with F1-Grid validation and clears them after correction', async () => {
    renderSalesOrderPage();
    await selectCustomer();
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(createSalesOrderMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/거래처/, { selector: 'input' })).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
    const grid = screen.getByRole('grid', { name: '수주 상세 목록' });
    expect(
      grid.querySelector('[data-grid-error="품목코드은(는) 필수입니다."]'),
    ).not.toBeNull();
    expect(
      grid.querySelector('[data-grid-error="주문수량은 0보다 커야 합니다."]'),
    ).not.toBeNull();

    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    fireEvent.doubleClick(within(row).getAllByRole('gridcell')[3]);
    const editor = screen.getByRole('spinbutton');
    fireEvent.change(editor, { target: { value: '2' } });
    fireEvent.keyDown(editor, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(
        grid.querySelector('[data-grid-error="주문수량은 0보다 커야 합니다."]'),
      ).toBeNull();
    });
    expect(
      grid.querySelector('[data-grid-error="품목코드은(는) 필수입니다."]'),
    ).not.toBeNull();
  });

  it('shows each detail validation message once even when several rows fail', async () => {
    renderSalesOrderPage();
    await selectCustomer();
    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
    }

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    const alert = await screen.findByRole('alert');
    const messages = within(alert).getAllByRole('listitem').map((item) => item.textContent);
    expect(messages).toEqual([...new Set(messages)]);
    expect(messages).toContain('주문수량은 0보다 큰 유효한 값이어야 합니다.');
  });

  it('shows required-field feedback without sending an invalid order', async () => {
    renderSalesOrderPage();
    fireEvent.change(screen.getByLabelText(/수주일자/, { selector: 'input' }), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText('수주일자를 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByLabelText(/거래처/, { selector: 'input' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getAllByText('거래처를 선택해 주세요.').length).toBeGreaterThan(0);
    expect(
      screen.getByText('품목 상세를 1건 이상 입력해 주세요.'),
    ).toBeInTheDocument();
    expect(createSalesOrderMock).not.toHaveBeenCalled();
  });

  it('saves validated header and detail fields and shows the returned order number', async () => {
    createSalesOrderMock.mockResolvedValue(createdOrder());
    const { router } = renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => {
      expect(createSalesOrderMock).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 10,
          details: [
            expect.objectContaining({
              materialId: 20,
              orderQty: 2,
              unitPrice: 100,
              vatAmt: 20,
            }),
          ],
        }),
      );
    });
    expect(
      await screen.findByText(/SO-20261027-0001/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    const confirm = vi.spyOn(window, 'confirm');
    await act(async () => {
      await router.navigate('/other');
    });
    expect(confirm).not.toHaveBeenCalled();
    expect(await screen.findByText('다른 화면')).toBeInTheDocument();
    confirm.mockRestore();
  }, 10000);

  it('수주 저장 뒤 첨부파일을 업로드하고 업로드 실패가 있어도 수주는 저장된 상태로 남는다', async () => {
    vi.mocked(uploadCommonFile).mockRejectedValue(new Error('용량 초과'));
    createSalesOrderMock.mockResolvedValue(createdOrder());
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [new File(['x'], 'receipt.pdf', { type: 'application/pdf' })] },
    });
    expect(screen.getByText('저장 대기')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(uploadCommonFile).toHaveBeenCalledWith(
      'SALES_ORDER', 300, expect.objectContaining({ name: 'receipt.pdf' }),
    ));
    expect(createSalesOrderMock.mock.invocationCallOrder[0])
      .toBeLessThan(vi.mocked(uploadCommonFile).mock.invocationCallOrder[0]);
    expect(await screen.findByText('수주는 저장되었으나 첨부파일 1건 업로드에 실패했습니다')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('SO-20261027-0001')).toBeInTheDocument();
    expect(screen.getByText('업로드 실패')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '재시도' })).toBeInTheDocument();
    expect(screen.queryByText('저장 대기')).not.toBeInTheDocument();
  }, 20000);

  it('keeps entered data and prevents duplicate submits while the save is pending', async () => {
    let resolveSave: (order: SalesOrderCreated) => void = () => undefined;
    createSalesOrderMock.mockImplementation(
      () => new Promise((resolve) => {
        resolveSave = resolve;
      }),
    );
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    const saveButton = screen.getByRole('button', { name: '저장' });
    await waitFor(() => expect(saveButton).toBeDisabled());
    fireEvent.click(saveButton);
    expect(createSalesOrderMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue(
      'C-10 · 거래처 10',
    );

    await act(async () => {
      resolveSave(createdOrder());
    });
    await screen.findByText(/SO-20261027-0001/);
  }, 10000);

  it('shows save failure and retains all entered values', async () => {
    createSalesOrderMock.mockRejectedValue(new Error('저장을 완료하지 못했습니다.'));
    renderSalesOrderPage();
    await waitFor(() => expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveValue('2000-02-03'));
    const initialOrderDate = (screen.getByLabelText(/수주일자/, { selector: 'input' }) as HTMLInputElement).value;
    await selectCustomer();
    await addAndCompleteDetail();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(
      await screen.findByText('저장을 완료하지 못했습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue(
      'C-10 · 거래처 10',
    );
    expect(screen.getByLabelText('견적번호')).toHaveValue('');
    expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveValue(initialOrderDate);
    const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
    expect(within(row).getByRole('gridcell', { name: 'M-20' })).toBeInTheDocument();
    expect(within(row).getByRole('gridcell', { name: '2' })).toBeInTheDocument();
    expect(within(row).getByRole('gridcell', { name: '100' })).toBeInTheDocument();
    expect(createSalesOrderMock).toHaveBeenCalledTimes(1);
  }, 10000);

  it('prompts before leaving a changed order and stays on the form when cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { router } = renderSalesOrderPage();
    fireEvent.change(screen.getByLabelText('견적번호'), {
      target: { value: 'QT-100' },
    });

    await act(async () => {
      await router.navigate('/other');
    });

    const dialog = await screen.findByRole('dialog', {
      name: '저장하지 않은 변경사항',
    });
    expect(dialog).toHaveTextContent('저장되지 않은 수주');
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '계속 작성' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText('견적번호')).toHaveValue('QT-100');
    expect(screen.queryByText('다른 화면')).not.toBeInTheDocument();

    await act(async () => {
      await router.navigate('/other');
    });
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: '변경사항 버리고 이동',
      }),
    );
    expect(await screen.findByText('다른 화면')).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  }, 10000);

  it('cancels internal navigation with Escape and keeps browser unload protection', async () => {
    const { router } = renderSalesOrderPage();
    fireEvent.change(screen.getByLabelText('견적번호'), {
      target: { value: 'QT-100' },
    });
    await act(async () => { await router.navigate('/other'); });
    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText('견적번호')).toHaveValue('QT-100');
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('does not warn for an untouched or reverted order', async () => {
    const { router } = renderSalesOrderPage();
    const pristineEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(pristineEvent);
    expect(pristineEvent.defaultPrevented).toBe(false);
    fireEvent.change(screen.getByLabelText('견적번호'), {
      target: { value: 'QT-100' },
    });
    fireEvent.change(screen.getByLabelText('견적번호'), {
      target: { value: '' },
    });
    const revertedEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(revertedEvent);
    expect(revertedEvent.defaultPrevented).toBe(false);
    await act(async () => { await router.navigate('/other'); });
    expect(await screen.findByText('다른 화면')).toBeInTheDocument();
  });

  it('warns before browser unload when the order has unsaved changes', () => {
    renderSalesOrderPage();
    fireEvent.change(screen.getByLabelText('견적번호'), {
      target: { value: 'QT-100' },
    });

    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  describe('tax type and VAT-included selects', () => {
    const taxRules = { SALES: {
      number: { places: 0, trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const },
      decimal: { places: 2, trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const },
      currency: { places: 2, trailingZeros: 'FIXED' as const, rounding: 'HALF_UP' as const },
    } };

    const taxSpies: { mockRestore: () => void }[] = [];
    afterEach(() => { taxSpies.splice(0).forEach((spy) => spy.mockRestore()); });

    async function renderLoadedOrderForTax(mode: 'edit' | 'view' = 'edit') {
      taxSpies.push(
        vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicyStrict').mockResolvedValue(taxRules),
        vi.spyOn(decimalPolicyService, 'fetchGridDecimalPolicy').mockResolvedValue(taxRules),
      );
      const loaded = loadedOrder();
      loaded.deliveryDt = '2026-11-30';
      loaded.details[0].supplyAmt = '200.00';
      loaded.details[0].vatAmt = '20.00';
      loaded.details[0].totalAmt = '220.00';
      loaded.details[0].orderQty = '2.00';
      loaded.details[0].unitPrice = '100.00';
      getSalesOrderMock.mockResolvedValue(loaded);
      updateSalesOrderMock.mockResolvedValue(loaded);
      const router = createMemoryRouter([{ path: '/', element: <GridDecimalModuleProvider moduleCode="SALES">
        <SalesOrderCreatePage {...salesOrderPageProps} mode={mode} salesOrderId={300}
          selectedMenuPermissions={{ read: true, update: true }} />
      </GridDecimalModuleProvider> }]);
      render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>);
      await screen.findByDisplayValue('SO-20261027-0001');
      await waitFor(() => expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled());
    }

    function chooseOption(label: string, option: string) {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
      fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
    }

    it('shows 과세 / 미포함 by default and offers the three tax types and two inclusion options', async () => {
      renderSalesOrderPage();
      const taxType = screen.getByRole('combobox', { name: '부가세구분' });
      expect(taxType).toHaveTextContent('과세');
      expect(screen.getByRole('combobox', { name: '부가세포함' })).toHaveTextContent('미포함');
      fireEvent.mouseDown(taxType);
      expect(within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent))
        .toEqual(['과세', '영세', '면세']);
    });

    it('recalculates every row when 부가세포함 is changed and marks the form dirty', async () => {
      await renderLoadedOrderForTax();
      expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
      chooseOption('부가세포함', '포함');
      const row = screen.getByRole('row', { name: /order-line-450 행 선택/ });
      await waitFor(() => expect(within(row).getByRole('gridcell', { name: '181.82' })).toBeInTheDocument());
      expect(within(row).getByRole('gridcell', { name: '18.18' })).toBeInTheDocument();
      expect(within(row).getAllByRole('gridcell', { name: '200.00' }).length).toBeGreaterThan(0);
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
        /공급가 합계s*181.82s*부가세 합계s*18.18s*총 합계s*200.00/));
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
      chooseOption('부가세포함', '미포함');
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
        /공급가 합계s*200.00s*부가세 합계s*20.00s*총 합계s*220.00/));
      expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    });

    it('forces 미포함 and disables 부가세포함 for 영세 and sends it on save', async () => {
      await renderLoadedOrderForTax();
      chooseOption('부가세포함', '포함');
      chooseOption('부가세구분', '영세');
      expect(screen.getByRole('combobox', { name: '부가세포함' })).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('combobox', { name: '부가세포함' })).toHaveTextContent('미포함');
      await waitFor(() => expect(screen.getByLabelText('수주 금액 합계')).toHaveTextContent(
        /공급가 합계s*200.00s*부가세 합계s*0.00s*총 합계s*200.00/));
      fireEvent.click(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(updateSalesOrderMock).toHaveBeenCalledWith(300, expect.objectContaining({
        taxType: 'ZERO_RATED', vatIncludedAt: 'N',
        details: [expect.objectContaining({ vatAmt: '0.00' })],
      })));
    });

    it('loads the saved tax settings and keeps both selects read-only in view mode', async () => {
      const loaded = loadedOrder();
      getSalesOrderMock.mockResolvedValue({ ...loaded, taxType: 'TAXABLE', vatIncludedAt: 'Y' });
      renderSalesOrderPage({ read: true }, { mode: 'view', salesOrderId: 300 });
      await screen.findByDisplayValue('SO-20261027-0001');
      expect(screen.getByRole('combobox', { name: '부가세구분' })).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('combobox', { name: '부가세포함' })).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('combobox', { name: '부가세포함' })).toHaveTextContent('포함');
    });
  });

  it('reloads the saved order into the header and grid and updates it with PUT', async () => {
    createSalesOrderMock.mockResolvedValue(createdOrder());
    getSalesOrderMock.mockResolvedValue({
      ...loadedOrder(),
      deliveryDt: '2026-11-30',
    });
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();

    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(getSalesOrderMock).toHaveBeenCalledWith(300));
    expect(await screen.findByLabelText('수주번호')).toHaveValue('SO-20261027-0001');
    expect(screen.getByLabelText('견적번호')).toHaveValue('Q-LOADED');
    expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue('C-10 · 거래처 10');
    const row = screen.getByRole('row', { name: /order-line-450.*행 선택/ });
    expect(within(row).getByRole('gridcell', { name: 'M-20' })).toBeInTheDocument();
    expect(within(row).getByRole('gridcell', { name: '220' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '상세 행 추가' })).toBeEnabled();

    updateSalesOrderMock.mockResolvedValue({ ...loadedOrder(), quotNo: 'Q-EDIT' });
    fireEvent.change(screen.getByLabelText('견적번호'), { target: { value: 'Q-EDIT' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => {
      expect(updateSalesOrderMock).toHaveBeenCalledWith(
        300,
        expect.objectContaining({
          quotNo: 'Q-EDIT',
          details: [expect.objectContaining({ materialId: 20, orderQty: 2 })],
        }),
      );
    });
    expect(createSalesOrderMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/수주가 수정되었습니다/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  }, 15000);

  // 현황 화면처럼 저장·삭제 성공 시 수정 창을 닫는다. 토스트는 앱 수준 NotificationProvider가 그린다.
  function renderOrderEditorDialog() {
    function Host() {
      const [mode, setMode] = useState<'edit' | null>('edit');
      return <SalesOrderEditorDialog mode={mode} salesOrderId={300} selectedModule={salesOrderPageProps.selectedModule}
        permissions={{ read: true, update: true, delete: true }}
        onClose={() => setMode(null)} onSaved={(_order, info) => { if (!info || info.failedUploads <= 0) setMode(null); }} onDeleted={() => setMode(null)} />;
    }
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <NotificationProvider><Host /></NotificationProvider> }])} />);
  }

  it('shows the order save success as a toast after the editor dialog closes', async () => {
    getSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30' });
    updateSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30', quotNo: 'Q-EDIT' });
    renderOrderEditorDialog();
    await screen.findByDisplayValue('SO-20261027-0001');
    fireEvent.change(screen.getByLabelText('견적번호'), { target: { value: 'Q-EDIT' } });
    const save = screen.getByRole('button', { name: '저장', exact: true });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => expect(updateSalesOrderMock).toHaveBeenCalledWith(300, expect.anything()));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '수주 수정' })).not.toBeInTheDocument());
    expect(await screen.findByRole('alert')).toHaveTextContent('수주가 수정되었습니다. 수주번호: SO-20261027-0001');
  }, 15000);

  it('업로드 실패 시 편집 다이얼로그가 닫히지 않고 실패 파일과 재시도가 남는다', async () => {
    vi.mocked(uploadCommonFile).mockRejectedValue(new Error('용량 초과'));
    getSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30' });
    updateSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30', quotNo: 'Q-EDIT' });
    renderOrderEditorDialog();
    await screen.findByDisplayValue('SO-20261027-0001');
    fireEvent.change(screen.getByLabelText('견적번호'), { target: { value: 'Q-EDIT' } });
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [new File(['x'], 'receipt.pdf', { type: 'application/pdf' })] },
    });
    const save = screen.getByRole('button', { name: '저장', exact: true });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => expect(uploadCommonFile).toHaveBeenCalledWith('SALES_ORDER', 300, expect.objectContaining({ name: 'receipt.pdf' })));
    expect(await screen.findByText('업로드 실패')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '재시도' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '수주 수정' })).toBeInTheDocument();
  }, 20000);

  it('첨부 업로드가 전부 성공하면 편집 다이얼로그가 기존대로 닫힌다', async () => {
    vi.mocked(uploadCommonFile).mockResolvedValue({});
    getSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30' });
    updateSalesOrderMock.mockResolvedValue({ ...loadedOrder(), deliveryDt: '2026-11-30', quotNo: 'Q-EDIT' });
    renderOrderEditorDialog();
    await screen.findByDisplayValue('SO-20261027-0001');
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [new File(['x'], 'receipt.pdf', { type: 'application/pdf' })] },
    });
    const save = screen.getByRole('button', { name: '저장', exact: true });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => expect(uploadCommonFile).toHaveBeenCalledWith('SALES_ORDER', 300, expect.objectContaining({ name: 'receipt.pdf' })));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '수주 수정' })).not.toBeInTheDocument());
  }, 20000);

  it('수주 저장 API가 실패하면 대기 파일이 유지되고 업로드를 호출하지 않는다', async () => {
    createSalesOrderMock.mockRejectedValue(new Error('저장 실패'));
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [new File(['x'], 'keep.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText('저장 실패')).toBeInTheDocument();
    expect(uploadCommonFile).not.toHaveBeenCalled();
    expect(screen.getByText('keep.pdf')).toBeInTheDocument();
    expect(screen.getByText('저장 대기')).toBeInTheDocument();
  }, 20000);

  it('shows the order delete success as a toast after the editor dialog closes', async () => {
    deleteSalesOrderMock.mockResolvedValue(undefined);
    renderOrderEditorDialog();
    await screen.findByDisplayValue('SO-20261027-0001');
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    const confirm = await screen.findByRole('dialog', { name: '수주 삭제' });
    fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(deleteSalesOrderMock).toHaveBeenCalledWith(300));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '수주 수정' })).not.toBeInTheDocument());
    expect(await screen.findByRole('alert')).toHaveTextContent('수주가 삭제되었습니다. 수주번호: SO-20261027-0001');
  }, 15000);

  it('deletes the loaded order after confirmation in the common dialog and resets to a new order', async () => {
    createSalesOrderMock.mockResolvedValue(createdOrder());
    deleteSalesOrderMock.mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, 'confirm');
    renderSalesOrderPage();
    await selectCustomer();
    await addAndCompleteDetail();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByLabelText('수주번호')).toHaveValue('SO-20261027-0001');

    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    let confirmDialog = await screen.findByRole('dialog', { name: '수주 삭제' });
    expect(confirmDialog).toHaveTextContent('SO-20261027-0001');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '수주 삭제' })).not.toBeInTheDocument(),
    );
    expect(deleteSalesOrderMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    confirmDialog = await screen.findByRole('dialog', { name: '수주 삭제' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(deleteSalesOrderMock).toHaveBeenCalledWith(300));
    expect(await screen.findByText(/수주가 삭제되었습니다/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '수주 삭제' })).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText('수주번호')).toHaveValue('저장 시 자동 채번');
    expect(screen.getByLabelText('견적번호')).toHaveValue('');
    expect(screen.queryAllByRole('row', { name: /order-line-.*행 선택/ })).toHaveLength(0);
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  }, 15000);

  it('resets the header and detail grid with the new button after confirming unsaved changes', async () => {
    renderSalesOrderPage();
    await waitFor(() => expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveValue('2000-02-03'));
    await selectCustomer();
    fireEvent.change(screen.getByLabelText(/수주일자/, { selector: 'input' }), { target: { value: '2026-01-02' } });
    fireEvent.change(screen.getByLabelText('견적번호'), { target: { value: 'QT-100' } });
    fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));

    fireEvent.click(screen.getByRole('button', { name: '신규' }));
    let confirmation = await screen.findByRole('dialog', { name: '확인' });
    expect(confirmation).toHaveTextContent('신규로 초기화');
    fireEvent.click(within(confirmation).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('견적번호')).toHaveValue('QT-100');

    fireEvent.click(screen.getByRole('button', { name: '신규' }));
    confirmation = await screen.findByRole('dialog', { name: '확인' });
    fireEvent.click(within(confirmation).getByRole('button', { name: '확인' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByLabelText('견적번호')).toHaveValue(''));
    expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue('');
    await waitFor(() => expect(screen.getByLabelText(/수주일자/, { selector: 'input' })).toHaveValue('2000-02-03'));
    expect(getSystemDateMock).toHaveBeenCalledTimes(2);
    expect(screen.queryAllByRole('row', { name: /order-line-.*행 선택/ })).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: '신규' }));
    expect(screen.queryByRole('dialog', { name: '확인' })).not.toBeInTheDocument();
  }, 15000);

  it('shows new/save only with write permission and delete only with delete permission', () => {
    renderSalesOrderPage({ read: true, create: false, update: false, delete: false });

    expect(screen.queryByRole('button', { name: '신규' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '상세 행 추가' }),
    ).not.toBeInTheDocument();
  });
});

function renderSalesOrderPage(
  permissions: MenuPermission = { read: true, create: true, update: true, delete: true },
  order?: { mode: 'edit' | 'view'; salesOrderId: number },
) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <SalesOrderCreatePage
            {...salesOrderPageProps}
            {...order}
            selectedMenuPermissions={permissions}
          />
        ),
      },
      { path: '/other', element: <div>다른 화면</div> },
    ],
    { initialEntries: ['/'] },
  );
  return {
    ...render(<NotificationProvider><RouterProvider router={router} /></NotificationProvider>),
    router,
  };
}

const salesOrderPageProps = {
  selectedModule: {
    id: 'sales',
    name: '영업관리',
    icon: null,
    tree: [],
    menus: [],
  },
  currentMenuName: '수주등록',
  breadcrumbItems: ['영업관리', '수주관리', '수주등록'],
  content: {
    title: '수주등록',
    description: '수주 정보를 입력합니다.',
    cards: [],
    items: [],
  },
};

async function selectCustomer() {
  fireEvent.click(screen.getByRole('button', { name: '거래처 선택' }));
  fireEvent.click(screen.getByRole('button', { name: '검색' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'C-10 거래처 10 선택' }),
  );
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '거래처' })).toHaveValue(
      'C-10 · 거래처 10',
    );
  });
}

async function addAndCompleteDetail(selectRequired = true) {
  if (selectRequired && (screen.getByRole('textbox', { name: '거래처' }) as HTMLInputElement).value) {
    fireEvent.click(screen.getByRole('button', { name: '납품처 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(await screen.findByRole('button', { name: 'D-90 납품처 90 선택' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '매출처 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    fireEvent.click(await screen.findByRole('button', { name: 'C-10 거래처 10 선택' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }
  const deliveryDate = screen.getByLabelText('납기일자');
  if (!deliveryDate.value) {
    fireEvent.change(deliveryDate, { target: { value: '2026-11-30' } });
  }
  for (const [name, option] of [[/^접수방법/, '이메일'], [/^수주구분/, '일반']] as const) {
    const combo = screen.getByRole('combobox', { name });
    await waitFor(() => expect(combo).not.toHaveAttribute('aria-disabled', 'true'));
    if (!combo.textContent?.replace(/​/g, '').trim()) {
      fireEvent.mouseDown(combo);
      fireEvent.click(await screen.findByRole('option', { name: option }));
    }
  }
  fireEvent.click(screen.getByRole('button', { name: '상세 행 추가' }));
  const row = screen.getByRole('row', { name: /order-line-.*행 선택/ });
  fireEvent.doubleClick(within(row).getAllByRole('gridcell')[1]);
  fireEvent.click(within(row).getByRole('button', { name: '코드 선택' }));
  fireEvent.click(screen.getByRole('button', { name: '검색' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'M-20 품목 20 선택' }),
  );
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  const editCell = (cellIndex: number, value: string) => {
    const currentRow = screen.getByRole('row', {
      name: /order-line-.*행 선택/,
    });
    const cell = within(currentRow).getAllByRole('gridcell')[cellIndex];
    fireEvent.doubleClick(cell);
    const editor = screen.getByRole('spinbutton');
    fireEvent.change(editor, { target: { value } });
    fireEvent.keyDown(editor, { key: 'Enter', code: 'Enter' });
  };
  editCell(3, '2');
  editCell(4, '100');
}

function createdOrder(): SalesOrderCreated {
  return {
    salesOrderId: 300,
    orderNo: 'SO-20261027-0001',
    orderDt: '2026-10-27',
    customerId: 10,
    totalAmt: 220,
  };
}

function loadedOrder(): SalesOrderItem {
  return {
    salesOrderId: 300,
    orderNo: 'SO-20261027-0001',
    orderDt: '2026-10-27',
    customerId: 10,
    customerCode: 'C-10',
    customerName: '거래처 10',
    salesDestinationId: 90,
    destinationCode: 'D-90',
    destinationName: '납품처 90',
    billingCustomerId: 10,
    billingCustomerCode: 'C-10',
    billingCustomerName: '거래처 10',
    quotNo: 'Q-LOADED',
    deliveryDt: null,
    deliveryPlace: null,
    deliveryMethod: null,
    receiptMethod: 'EMAIL',
    orderType: 'NORMAL',
    status: '수주등록',
    totalAmt: 220,
    remark: null,
    details: [
      {
        salesOrderDetailId: 450,
        lineNo: 1,
        materialId: 20,
        materialCode: 'M-20',
        materialName: '품목 20',
        orderQty: 2,
        unitPrice: 100,
        supplyAmt: 200,
        vatAmt: 20,
        totalAmt: 220,
        deliveryDt: null,
        shippedQty: 0,
        lineStatus: '대기',
      },
    ],
  };
}

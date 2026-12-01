import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/services/documentShareApi', () => ({
  createShare: vi.fn(), sendShareMail: vi.fn(), cancelShare: vi.fn(), listShares: vi.fn().mockResolvedValue([]),
}));

import { PurchaseOrderPrint } from '../src/pages/materials/order/print/PurchaseOrderPrint';
import { PurchaseOrderSharedView } from '../src/pages/materials/order/print/PurchaseOrderSharedView';
import '../src/pages/materials/order/print/registerPurchaseOrderShare';
import {
  PURCHASE_ORDER_SHARE_DOC_TYPE,
  toPurchaseOrderPrintData,
  type PurchaseOrderSharePayload,
} from '../src/pages/materials/order/print/data/purchaseOrderSharePayload';
import type { PurchaseOrderPrintData } from '../src/pages/materials/order/print/types/purchaseOrderPrint.types';
import { createShare } from '../src/shared/services/documentShareApi';
import { getDocumentShare } from '../src/shared/components/document-share/documentShareRegistry';

const printData: PurchaseOrderPrintData = {
  purchaseOrderId: 700,
  orderNo: 'PO-20261112-0001',
  orderDt: '2026-11-12',
  currencyCode: 'KRW',
  taxType: 'TAXABLE',
  vatIncludedAt: 'N',
  supplyAmt: 29500,
  vatAmt: 2950,
  totalAmt: 32450,
  remark: '오전 납품 요청',
  printAt: 'N',
  companyName: '(주)정안',
  companyBusinessNo: '471-86-01812',
  companyPresidentName: '김정은',
  companyPostCode: '18271',
  companyAddress: '경기도 화성시',
  companyTelephoneNo: '031-8067-7182',
  companyFacsimileNo: null,
  companyStampImage: null,
  companyLogoImage: null,
  vendorName: '(주) 제원인터내쇼날',
  vendorBusinessNo: null,
  vendorPresidentName: null,
  vendorPostCode: null,
  vendorAddress: null,
  vendorTelephoneNo: '010-7794-7915',
  vendorFacsimileNo: null,
  vendorCharge: '박담당',
  vendorEmailAddress: 'vendor@example.com',
  ordererName: '김안나',
  ordererMobileNo: '031-8067-7182',
  details: [{
    lineNo: 1, materialCode: '3-32', materialName: '라프티스노우', materialSpec: 'kg', unit: 'kg', orderQty: 5,
    unitPrice: 5900, deliveryDt: '2026-11-14', supplyAmt: 29500, vatAmt: 2950, totalAmt: 32450, remark: '내부',
  }],
};

const sharePayload: PurchaseOrderSharePayload = {
  item: {
    purchaseOrderId: 700,
    orderNo: 'PO-20261112-0001',
    orderDt: '2026-11-12',
    taxType: 'TAXABLE',
    vatIncludedAt: 'N',
    supplyAmt: '29500.000000',
    vatAmt: '2950.000000',
    totalAmt: '32450.000000',
    remark: '오전 납품 요청',
    companyName: '(주)정안',
    companyBusinessNo: '471-86-01812',
    companyPresidentName: '김정은',
    companyPostCode: '18271',
    companyAddress: '경기도 화성시',
    companyStampImage: null,
    companyLogoImage: null,
    vendorName: '(주) 제원인터내쇼날',
    vendorTelephoneNo: '010-7794-7915',
    vendorFacsimileNo: null,
    vendorCharge: '박담당',
    ordererName: '김안나',
    ordererMobileNo: '031-8067-7182',
    details: [{
      lineNo: 1, materialCode: '3-32', materialName: '라프티스노우', materialSpec: 'kg', unit: 'kg',
      orderQty: '5.000000', unitPrice: '5900.000000', deliveryDt: '2026-11-14', supplyAmt: '29500.000000', vatAmt: '2950.000000',
    }],
  },
};

beforeEach(() => {
  document.body.classList.remove('order-printing');
  window.print = vi.fn();
  vi.mocked(createShare).mockReset();
});

describe('purchase order share', () => {
  it('puts the share menu button to the left of the print button in the preview footer', () => {
    render(<PurchaseOrderPrint data={printData} onClose={vi.fn()} onPrint={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: '발주서 미리보기' });
    const share = within(dialog).getByRole('button', { name: '공유' });
    const print = within(dialog).getByRole('button', { name: '인쇄' });
    expect(share.compareDocumentPosition(print) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers the vendor name and mail address as the default recipient', async () => {
    render(<PurchaseOrderPrint data={printData} onClose={vi.fn()} onPrint={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '공유' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialogs = await screen.findAllByRole('dialog');
    const mailDialog = dialogs[dialogs.length - 1];
    expect(within(mailDialog).getByLabelText('거래처명')).toHaveValue('(주) 제원인터내쇼날');
    expect(within(mailDialog).getByLabelText('메일 주소')).toHaveValue('vendor@example.com');
  });

  it('asks the server to share by document id only, never sending the document content', async () => {
    vi.mocked(createShare).mockResolvedValue({ shareId: 1, url: 'http://x/s/t', code: 'ABCD1234', expiresAt: 0 });
    render(<PurchaseOrderPrint data={printData} onClose={vi.fn()} onPrint={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '공유' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '공유하기' }));
    await screen.findAllByRole('dialog');

    expect(createShare).toHaveBeenCalledTimes(1);
    const request = vi.mocked(createShare).mock.calls[0][0];
    expect(request).toMatchObject({ docType: PURCHASE_ORDER_SHARE_DOC_TYPE, docRefId: 700 });
    expect(JSON.stringify(request)).not.toContain('PO-20261112-0001');
    expect(JSON.stringify(request)).not.toContain('vendor@example.com');
  });

  it('keeps the existing print behavior: the inline print button still prints and reports it', () => {
    const onPrint = vi.fn();
    render(<PurchaseOrderPrint data={printData} onClose={vi.fn()} onPrint={onPrint} />);
    fireEvent.click(screen.getByRole('button', { name: '인쇄' }));
    expect(window.print).toHaveBeenCalledTimes(1);
    expect(onPrint).toHaveBeenCalledTimes(1);
  });

  it('turns the server snapshot (exact decimal strings) back into print data without the omitted fields', () => {
    const data = toPurchaseOrderPrintData(sharePayload);
    expect(data.supplyAmt).toBe(29500);
    expect(data.totalAmt).toBe(32450);
    expect(data.details[0]).toMatchObject({ orderQty: 5, unitPrice: 5900, supplyAmt: 29500, vatAmt: 2950, totalAmt: 32450 });
    expect(data.details[0].remark).toBeNull();
    expect(data.vendorEmailAddress).toBeNull();
    expect(data.vendorBusinessNo).toBeNull();
    expect(data.printAt).toBe('N');
  });

  it('treats a missing unit price as empty instead of zero', () => {
    const payload: PurchaseOrderSharePayload = {
      item: { ...sharePayload.item, details: [{ ...sharePayload.item.details[0], unitPrice: null }] },
    };
    expect(toPurchaseOrderPrintData(payload).details[0].unitPrice).toBeNull();
  });

  it('renders the shared snapshot without a login context and mounts the print host on the body', () => {
    const { container } = render(<PurchaseOrderSharedView payload={sharePayload} />);
    const cells = container.querySelectorAll('.order-print-items tbody tr:first-child td');
    expect(cells[0]).toHaveTextContent('3-32');
    expect(cells[1]).toHaveTextContent('라프티스노우 [kg]');
    expect(cells[2]).toHaveTextContent('5 kg');
    expect(screen.getAllByText('PO-20261112-0001', { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('(주) 제원인터내쇼날').length).toBeGreaterThan(0);
    expect(document.body.querySelector(':scope > .order-print-host')).not.toBeNull();
    expect(screen.queryByRole('button', { name: '공유' })).not.toBeInTheDocument();
  });

  it('registers the purchase order renderer for the public share page', async () => {
    await import('../src/pages/share/registerShareDocuments');
    const entry = getDocumentShare('PURCHASE_ORDER');
    expect(entry?.label).toBe('발주서');
    expect(entry?.printBodyClass).toBe('order-printing');
    expect(getDocumentShare('SALES_STATEMENT')?.printBodyClass).toBe('statement-printing');
  });
});

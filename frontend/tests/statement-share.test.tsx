import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/services/documentShareApi', () => ({
  createShare: vi.fn(), sendShareMail: vi.fn(), cancelShare: vi.fn(), listShares: vi.fn().mockResolvedValue([]),
}));

import { StatementPrint } from '../src/pages/sales/shipment/statement/components/StatementPrint';
import { StatementSharedView } from '../src/pages/sales/shipment/statement/components/StatementSharedView';
import '../src/pages/sales/shipment/statement/components/registerStatementShare';
import { buildStatementShareOptions, type StatementSharePayload } from '../src/pages/sales/shipment/statement/data/statementSharePayload';
import type { StatementItem } from '../src/pages/sales/shipment/statement/types/salesStatement.types';
import { getDocumentShare } from '../src/shared/components/document-share/documentShareRegistry';

const item: StatementItem = {
  salesStatementId: 3, salesDeliveryId: 1, customerId: 9, statementNo: 'TS-1', statementDt: '2026-11-09',
  deliveryNo: 'SD-1', deliveryDt: '2026-11-09', deliveryType: 'DIRECT', orderNo: null,
  supplierName: '공급자', customerName: '거래처', customerEmailAddress: 'buyer@example.com', totalAmt: 220,
  createdBy: 'u1', createdByName: '작성자', createdByProfileImage: 'data:image/png;base64,AAAA',
  details: [{
    salesStatementDetailId: 2, salesDeliveryDetailId: 1, lineNo: 1, materialCode: 'M1', materialName: '품목',
    materialSpec: '규격', unit: 'EA', deliveryQty: 2, unitPrice: 100, supplyAmt: 200, vatAmt: 20, totalAmt: 220,
  }],
};

const rules = {
  quantityRule: { places: 1, rounding: 'DOWN', trailingZeros: 'FIXED' },
  priceRule: { places: 2, rounding: 'DOWN', trailingZeros: 'FIXED' },
  supplyRule: { places: 1, rounding: 'DOWN', trailingZeros: 'FIXED' },
  vatRule: { places: 2, rounding: 'DOWN', trailingZeros: 'FIXED' },
  amountRule: { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' },
} as const;

beforeEach(() => {
  document.body.classList.remove('statement-printing');
  window.print = vi.fn();
});

describe('statement share', () => {
  it('puts the share menu button to the left of the print button in the preview footer', () => {
    render(<StatementPrint item={item} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: '거래명세표 미리보기' });
    const share = within(dialog).getByRole('button', { name: '공유' });
    const print = within(dialog).getByRole('button', { name: '인쇄' });
    expect(share.compareDocumentPosition(print) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers the customer name and mail address as the default recipient', async () => {
    render(<StatementPrint item={item} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '공유' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '메일로 보내기' }));
    const dialogs = await screen.findAllByRole('dialog');
    const mailDialog = dialogs[dialogs.length - 1];
    expect(within(mailDialog).getByLabelText('거래처명')).toHaveValue('거래처');
    expect(within(mailDialog).getByLabelText('메일 주소')).toHaveValue('buyer@example.com');
  });

  it('sends only the decimal rules as options; the document itself is built by the server', () => {
    const options = buildStatementShareOptions(rules);
    expect(options).toEqual({ rules });
    expect(JSON.parse(JSON.stringify(options))).toEqual(options);
    expect(JSON.stringify(options)).not.toContain('TS-1');
  });

  it('renders the shared snapshot without a login context and prints it like the original', () => {
    const payload: StatementSharePayload = { item, rules };
    const { container } = render(<StatementSharedView payload={payload} />);
    const cells = container.querySelectorAll('.statement-print-items tbody tr:first-child td');
    expect(cells[2]).toHaveTextContent('2.0 EA');
    expect(cells[3]).toHaveTextContent(/^100\.00$/);
    expect(cells[4]).toHaveTextContent(/^200\.0$/);
    expect(cells[5]).toHaveTextContent(/^20\.00$/);
    expect(screen.getAllByText('₩220.000').length).toBeGreaterThan(0);
    expect(document.body.querySelector(':scope > .statement-print-host')).not.toBeNull();
  });

  it('registers the statement renderer for the public share page', () => {
    const entry = getDocumentShare('SALES_STATEMENT');
    expect(entry?.label).toBe('거래명세서');
    expect(entry?.printBodyClass).toBe('statement-printing');
  });
});

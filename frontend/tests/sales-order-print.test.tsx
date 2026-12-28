import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SalesOrderPrintDialog } from '../src/pages/sales/order/status/components/SalesOrderPrintDialog';
import { buildSalesOrderPrint, type SalesOrderPrintOptions } from '../src/pages/sales/order/status/data/salesOrderPrint';
import { formatSalesOrderAmount } from '../src/pages/sales/order/create/data/salesOrderAmounts';
import type { SalesOrderItem } from '../src/pages/sales/order/create/types/salesOrder.types';
import { fetchCommonFiles } from '../src/shared/services/commonContentApi';

vi.mock('../src/shared/services/commonContentApi', () => ({ fetchCommonFiles: vi.fn(async () => []) }));

const order = {
  salesOrderId: 300, orderNo: 'SO-1', orderDt: '2026-12-28', customerName: '예시상사', quotNo: null,
  deliveryDt: '2027-01-15', deliveryPlace: '창고', deliveryMethod: 'PARCEL', status: 'REG', totalAmt: 1200.5,
  remark: '', createdBy: 'user01', createdByName: '홍길동', createdAt: '2026-12-28 09:30',
  details: [1, 2].map((lineNo) => ({
    salesOrderDetailId: lineNo, lineNo, materialCode: `M-${lineNo}`, materialName: `품목 ${lineNo}`,
    orderQty: 1000, unitPrice: 12.345, totalAmt: 600.25, deliveryDt: null, lineStatus: 'WAIT',
  })),
} as unknown as SalesOrderItem;

const rule = { places: 2, rounding: 'HALF_UP', trailingZeros: 'AUTO' } as const;
const options: SalesOrderPrintOptions = {
  orderStatusOptions: [{ value: 'REG', label: '수주등록' }],
  progressStatusOptions: [{ value: 'WAIT', label: '대기' }],
  deliveryMethodOptions: [{ value: 'PARCEL', label: '택배' }],
  rules: { quantity: rule, price: rule, amount: rule, total: rule },
  attachmentNames: ['a.pdf'],
};
const { attachmentNames: _names, ...dialogProps } = options;
const printButton = () => screen.getByRole('button', { name: '인쇄' }) as HTMLButtonElement;

afterEach(() => { cleanup(); vi.mocked(fetchCommonFiles).mockReset(); });

describe('buildSalesOrderPrint', () => {
  it('상세 화면과 같은 값으로 출력 문서를 만든다', () => {
    const doc = buildSalesOrderPrint(order, options);
    expect(doc).toMatchObject({ title: '수주서', documentNo: 'SO-1', subtitle: '예시상사', stampGroups: [], attachments: ['a.pdf'], appendixTables: [] });
    expect(doc.fields.map((field) => field.label)).toEqual(
      ['거래처', '상태', '수주일자', '납기일자', '견적번호', '배송방법', '작성자', '등록일시', '납품장소', '비고']);
    expect(doc.fields.map((field) => field.value)).toEqual(
      ['예시상사', '수주등록', '2026-12-28', '2027-01-15', '-', '택배', '홍길동', '2026-12-28 09:30', '창고', '-']);
    expect(doc.fields.filter((field) => field.wide).map((field) => field.label)).toEqual(['납품장소', '비고']);
    const [table] = doc.tables;
    expect(table.title).toBe('수주 품목 (2건)');
    expect(table.columns.filter((column) => column.wrap).map((column) => column.label)).toEqual(['진행상태']);
    expect(table.columns.map((column) => column.label)).toEqual(['No', '품목코드', '품목명', '수량', '단가', '합계', '납기', '진행상태']);
    expect(Object.values(table.rows[0])).toEqual(
      ['1', 'M-1', '품목 1', formatSalesOrderAmount(1000, rule), formatSalesOrderAmount(12.345, rule), formatSalesOrderAmount(600.25, rule), '-', '대기']);
    expect(table.footer).toEqual({ label: '총 합계', columnKey: 'total', value: formatSalesOrderAmount(1200.5, rule) });
  });

  it('품목이 없으면 안내 문구를 둔다', () => {
    const doc = buildSalesOrderPrint({ ...order, details: [] }, options);
    expect(doc.tables[0]).toMatchObject({ title: '수주 품목 (0건)', rows: [], emptyText: '등록된 수주 품목이 없습니다.' });
  });
});

describe('SalesOrderPrintDialog', () => {
  it('첨부 조회가 끝나면 파일 이름을 담고 인쇄를 연다', async () => {
    let resolve: (value: never[]) => void = () => undefined;
    vi.mocked(fetchCommonFiles).mockReturnValue(new Promise((done) => { resolve = done as never; }) as never);
    render(<SalesOrderPrintDialog order={order} onClose={() => undefined} {...dialogProps} />);
    expect(printButton().disabled).toBe(true);
    expect(screen.getByRole('dialog').textContent).toContain('첨부파일을 불러오는 중입니다.');
    resolve([{ fileId: 1, fileName: 'receipt.pdf' }] as never);
    await waitFor(() => expect(printButton().disabled).toBe(false));
    expect(screen.getByRole('dialog').textContent).toContain('receipt.pdf');
  });

  it('소수점 정책이 없으면 인쇄가 비활성이다', async () => {
    vi.mocked(fetchCommonFiles).mockResolvedValue([]);
    render(<SalesOrderPrintDialog order={order} onClose={() => undefined} {...dialogProps}
      rules={{ quantity: rule, price: undefined, amount: rule, total: rule }} />);
    await waitFor(() => expect(screen.getByRole('dialog').textContent).toContain('소수점 정책을 불러오지 못해'));
    expect(printButton().disabled).toBe(true);
  });

  it('첨부 조회에 실패하면 오류를 알리고 인쇄는 가능하다', async () => {
    vi.mocked(fetchCommonFiles).mockRejectedValue(new Error('첨부파일을 불러오지 못했습니다.'));
    render(<SalesOrderPrintDialog order={order} onClose={() => undefined} {...dialogProps} />);
    expect((await screen.findByRole('alert')).textContent).toContain('첨부파일을 불러오지 못했습니다.');
    expect(printButton().disabled).toBe(false);
  });
});

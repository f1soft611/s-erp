import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGetWithExactDecimals } from '../src/shared/services/apiClient';
import {
  fetchCommonCodeGroups,
  fetchCommonCodeItems,
} from '../src/pages/co/master/common-code/services/commonCodeManagement.service';
import { fetchSalesOrderCommonCodes } from '../src/pages/sales/order/services/salesOrderCommonCode.service';
import {
  buildSalesOrderCreatePayload,
  fetchSalesUnitPrice,
  toSalesOrderForm,
  validateSalesOrderInput,
} from '../src/pages/sales/order/create/services/salesOrder.service';
import {
  FOREIGN_UNIT_PRICE_MESSAGE,
  lookupSalesUnitPrices,
  resolveHeaderTaxDefaults,
} from '../src/pages/sales/order/create/data/salesOrderUnitPrice';
import type { SalesOrderItem } from '../src/pages/sales/order/create/types/salesOrder.types';
import type { SalesOrderDetailRow } from '../src/pages/sales/order/create/data/salesOrderDetail';

vi.mock('../src/shared/services/apiClient', () => ({
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiGetWithExactDecimals: vi.fn(),
  apiPostWithExactDecimals: vi.fn(),
  apiPutWithExactDecimals: vi.fn(),
}));
vi.mock('../src/pages/co/master/common-code/services/commonCodeManagement.service', () => ({
  fetchCommonCodeGroups: vi.fn(),
  fetchCommonCodeItems: vi.fn(),
}));

const apiGetExactMock = vi.mocked(apiGetWithExactDecimals);
const fetchGroupsMock = vi.mocked(fetchCommonCodeGroups);
const fetchItemsMock = vi.mocked(fetchCommonCodeItems);

const baseInput = {
  orderDt: '2026-12-08', deliveryDt: '2026-12-20', customerId: 10, salesDestinationId: 90, billingCustomerId: 11,
  quotNo: null, deliveryPlace: null, deliveryMethod: null, remark: null, details: [] as SalesOrderDetailRow[],
};

function group(id: string, groupCode: string) {
  return { id, groupCode, groupNm: groupCode, moduleCd: null, parentGroupId: null, groupDc: '', sortOrder: 1, useAt: 'Y' as const };
}

function item(groupId: string, itemCode: string, itemNm: string, sortOrder: number, useAt: 'Y' | 'N' = 'Y') {
  return { id: `${groupId}-${itemCode}`, groupId, itemCode, itemNm, parentItemId: null, parentItemNm: '', sortOrder, useAt, itemDc: '' };
}

describe('sales order receipt method and order type', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads active sorted options for SALES_RECEIPT_METHOD and SALES_ORDER_TYPE', async () => {
    fetchGroupsMock.mockResolvedValue([group('50', 'SALES_RECEIPT_METHOD'), group('60', 'SALES_ORDER_TYPE')]);
    fetchItemsMock.mockImplementation(async (groupId) => groupId === '50'
      ? [item('50', 'FAX', '팩스', 20), item('50', 'EMAIL', '이메일', 10), item('50', 'ETC', '기타', 30, 'N')]
      : [item('60', 'SAMPLE', '샘플', 20), item('60', 'NORMAL', '일반', 10)]);
    const codes = await fetchSalesOrderCommonCodes();
    expect(codes.receiptMethodOptions).toEqual([
      { value: 'EMAIL', label: '이메일' }, { value: 'FAX', label: '팩스' },
    ]);
    expect(codes.orderTypeOptions).toEqual([
      { value: 'NORMAL', label: '일반' }, { value: 'SAMPLE', label: '샘플' },
    ]);
  });

  it('blocks saving when either field is empty and reports a field error for each', () => {
    const errors = validateSalesOrderInput({ ...baseInput, receiptMethod: '', orderType: '  ' });
    expect(errors.receiptMethod).toBe('접수방법을 선택해 주세요.');
    expect(errors.orderType).toBe('수주구분을 선택해 주세요.');
    const ok = validateSalesOrderInput({ ...baseInput, receiptMethod: 'EMAIL', orderType: 'NORMAL' });
    expect(ok.receiptMethod).toBeUndefined();
    expect(ok.orderType).toBeUndefined();
  });

  it('sends receiptMethod and orderType in the payload', () => {
    const payload = buildSalesOrderCreatePayload({
      ...baseInput, receiptMethod: ' EMAIL ', orderType: 'SAMPLE',
    });
    expect(payload).toMatchObject({ receiptMethod: 'EMAIL', orderType: 'SAMPLE' });
  });

  it('maps a legacy order with null values to empty header values so it needs both selections to save', () => {
    const legacy = { salesOrderId: 1, orderNo: 'SO-1', orderDt: '2026-10-27', customerId: 10, status: '수주등록',
      receiptMethod: null, orderType: null, details: [] } as unknown as SalesOrderItem;
    const header = toSalesOrderForm(legacy).header;
    expect(header).toMatchObject({ receiptMethod: '', orderType: '' });
    const errors = validateSalesOrderInput({ ...baseInput, receiptMethod: header.receiptMethod, orderType: header.orderType });
    expect(errors.receiptMethod).toBeTruthy();
    expect(errors.orderType).toBeTruthy();
    expect(toSalesOrderForm({ ...legacy, receiptMethod: 'FAX', orderType: 'NORMAL' }).header)
      .toMatchObject({ receiptMethod: 'FAX', orderType: 'NORMAL' });
  });
});

describe('sales unit price lookup', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requests the sales unit price with material, customer and base date and unwraps the item', async () => {
    apiGetExactMock.mockResolvedValue({ item: { unitPrice: '1500', currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'Y' } });
    await expect(fetchSalesUnitPrice(20, 10, '2026-12-08')).resolves.toMatchObject({ unitPrice: '1500' });
    const [path, fields] = apiGetExactMock.mock.calls[0];
    expect(path).toBe('/api/v1/sales/orders/unit-price?materialId=20&customerId=10&baseDt=2026-12-08');
    expect(fields).toContain('unitPrice');
    apiGetExactMock.mockResolvedValue({ item: null });
    await expect(fetchSalesUnitPrice(20, 10, '2026-12-08')).resolves.toBeNull();
    apiGetExactMock.mockResolvedValue({});
    await expect(fetchSalesUnitPrice(20, 10, '2026-12-08')).resolves.toBeNull();
  });

  it('classifies found, none, foreign-currency and failed lookups per row without throwing', async () => {
    const fetcher = vi.fn(async (materialId: number) => {
      if (materialId === 1) return { unitPrice: 1000, currency: 'KRW' };
      if (materialId === 2) return null;
      if (materialId === 3) return { unitPrice: 5, currency: 'USD' };
      if (materialId === 5) return { unitPrice: 700 };
      throw new Error('offline');
    });
    const result = await lookupSalesUnitPrices(
      [{ rowId: 'a', materialId: 1 }, { rowId: 'b', materialId: 2 }, { rowId: 'c', materialId: 3 },
        { rowId: 'd', materialId: 4 }, { rowId: 'e', materialId: 5 }],
      10, '2026-12-08', fetcher,
    );
    expect(result.get('a')).toMatchObject({ status: 'found', price: { unitPrice: 1000 } });
    expect(result.get('b')).toEqual({ status: 'none' });
    expect(result.get('c')).toEqual({ status: 'foreign' });
    expect(result.get('d')).toEqual({ status: 'error' });
    expect(result.get('e')).toMatchObject({ status: 'found' });
    expect(FOREIGN_UNIT_PRICE_MESSAGE).toBe('외화 단가는 수주에서 사용하지 않습니다. 직접 입력해 주세요');
  });

  it('adopts the header tax defaults from the price like the purchase order page', () => {
    expect(resolveHeaderTaxDefaults({ unitPrice: 1, taxType: 'ZERO_RATED', vatIncludedAt: 'Y' }))
      .toEqual({ taxType: 'ZERO_RATED', vatIncludedAt: 'N' });
    expect(resolveHeaderTaxDefaults({ unitPrice: 1, taxType: 'TAXABLE', vatIncludedAt: 'Y' }))
      .toEqual({ taxType: 'TAXABLE', vatIncludedAt: 'Y' });
    expect(resolveHeaderTaxDefaults({ unitPrice: 1, taxType: null, vatIncludedAt: 'Y' }))
      .toEqual({ taxType: 'TAXABLE', vatIncludedAt: 'Y' });
    expect(resolveHeaderTaxDefaults({ unitPrice: 1 })).toEqual({ taxType: 'TAXABLE', vatIncludedAt: 'N' });
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import { deliveryForm, getDelivery, getDeliveryStatus, searchSourceOrders } from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import { statementDetailColumns } from '../src/pages/sales/shipment/statement/create/data/statementDetailColumns';

vi.mock('../src/shared/services/authService', () => ({
  getStoredAuth: () => ({}), isAccessTokenExpiringSoon: () => false, isTokenExpired: () => false,
  logout: vi.fn(), refreshAccessToken: vi.fn(), resolveApiBaseUrl: () => '',
}));
afterEach(() => vi.unstubAllGlobals());

it('preserves source order numeric tokens for delivery selection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
    '{"resultCode":"200","result":{"items":[{"salesOrderId":1,"remainingQty":1,"plannedQty":1234567890123.100001,"unitPrice":1234567890123.100001}]}}',
  )));
  const rows = await searchSourceOrders({ keyword: '', orderDtFrom: '', orderDtTo: '', orderNo: '',
    customerKeyword: '', materialKeyword: '', planNo: '', planDtFrom: '', planDtTo: '' });
  expect(rows[0]).toMatchObject({ salesOrderId: 1, remainingQty: '1', plannedQty: '1234567890123.100001', unitPrice: '1234567890123.100001' });
});

it('preserves the saved delivery decimal tokens through the edit form', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
    '{"resultCode":"200","result":{"item":{"salesDeliveryId":3,"details":[{"salesDeliveryDetailId":1,"deliveryQty":1,"unitPrice":1234567890123.100001,"supplyAmt":1234567890123.100001,"vatAmt":123456789012.310000,"totalAmt":1358024679135.410001}]}}}',
  )));
  const item = await getDelivery(3);
  expect(deliveryForm(item).details[0]).toMatchObject({ deliveryQty: '1', unitPrice: '1234567890123.100001',
    supplyAmt: '1234567890123.100001', vatAmt: '123456789012.310000', totalAmt: '1358024679135.410001' });
});

it('preserves exact decimal amounts in the delivery status response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
    '{"resultCode":"200","result":{"items":[{"salesDeliveryId":3,"deliveryQty":1,"unitPrice":1234567890123.100001}]}}',
  )));
  const rows = await getDeliveryStatus({ deliveryDtFrom: '2026-11-01', deliveryDtTo: '2026-11-30',
    keyword: '', deliveryType: '', customerKeyword: '', materialKeyword: '', deliveryNo: '' });
  expect(rows[0]).toMatchObject({ salesDeliveryId: 3, deliveryQty: '1', unitPrice: '1234567890123.100001' });
});

it('uses exact decimal rendering for delivery values in the statement creation grid', () => {
  expect(statementDetailColumns.find((column) => column.field === 'unitPrice')?.exactDecimal).toBe(true);
});

it('preserves exact LOT quantities and stock fields of a saved delivery', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
    '{"resultCode":"200","result":{"item":{"salesDeliveryId":3,"details":[{"salesDeliveryDetailId":1,"deliveryQty":1.100000,"unitPrice":1,"supplyAmt":1,"vatAmt":0,"totalAmt":1,'
      + '"warehouseId":2,"warehouseName":"제2창고","stockStatus":"APPLIED","lots":[{"salesDeliveryLotId":9,"lotSeq":1,"locationCode":"","lotId":11,"lotNo":"L","expireDt":null,"deliveryQty":0.100000},'
      + '{"salesDeliveryLotId":10,"lotSeq":2,"locationCode":"A","lotId":12,"lotNo":"M","expireDt":null,"deliveryQty":1.000000}]}]}}}',
  )));
  const item = await getDelivery(3);
  expect(item.details[0]).toMatchObject({ warehouseId: 2, stockStatus: 'APPLIED', lots: [expect.objectContaining({ deliveryQty: '0.100000' }), expect.objectContaining({ deliveryQty: '1.000000' })] });
  expect(deliveryForm(item).details[0].allocations).toEqual([
    { locationCode: '', lotId: 11, qty: '0.100000' }, { locationCode: 'A', lotId: 12, qty: '1.000000' },
  ]);
});

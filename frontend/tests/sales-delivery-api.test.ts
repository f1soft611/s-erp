import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost, apiPut, apiDelete } from '../src/shared/services/apiClient';
import { ApiResponseError } from '../src/shared/services/apiErrors';
import {
  buildDeliveryPayload, setDeliveryDisplayRowNumbers, validateDelivery, sourceOrderForm, createDelivery, deliveryAmounts,
  getDelivery, updateDelivery, deleteDelivery, searchSourceOrders, getDeliveryStatus,
  defaultDeliveryFilters, validDeliveryPeriod, restoreDeliveryFilters, processDeliveryStock, deliveryForm,
} from '../src/pages/sales/shipment/delivery/create/services/salesDelivery.service';
import { silentlyPendingDetails } from '../src/pages/sales/shipment/delivery/create/data/deliveryStock';
import type { DeliveryForm, SourceOrderRow } from '../src/pages/sales/shipment/delivery/create/types/salesDelivery.types';

vi.mock('../src/shared/services/apiClient', () => {
  const apiGet = vi.fn();
  const apiPost = vi.fn();
  const apiPut = vi.fn();
  return { apiGet, apiGetWithExactDecimals: (path: string) => apiGet(path),
    apiPost, apiPut, apiDelete: vi.fn(),
    apiPostWithExactDecimals: (path: string, payload: unknown) => apiPost(path, payload),
    apiPutWithExactDecimals: (path: string, payload: unknown) => apiPut(path, payload) };
});

export const source: SourceOrderRow = {
  salesOrderId: 7, salesOrderDetailId: 70, salesDeliveryPlanDetailId: 700, orderNo: 'SO-7', orderDt: '2026-11-04',
  customerId: 10, customerCode: 'C10', deliveryPlace: '창고',
  customerName: '거래처', planNo: 'DP-1', planDt: '2026-11-08',
  deliveryMethod: '택배', lineNo: 1, materialId: 20, materialCode: 'M20',
  materialName: '품목', unit: 'EA', orderQty: 10, shippedQty: 4, plannedQty: 6,
  deliveredQty: 0, remainingQty: 6, unitPrice: 100,
};

function form(): DeliveryForm {
  return sourceOrderForm([source], '2026-11-04');
}

describe('sales delivery contract', () => {
  beforeEach(() => vi.clearAllMocks());
  it('uses visible order for error row numbers and marks filtered rows as hidden', () => {
    const first = form().details[0];
    const active = [first, { ...first, rowId: 'second' }, { ...first, rowId: 'hidden' }];
    const payload = buildDeliveryPayload({ ...form(), details: active });
    setDeliveryDisplayRowNumbers(payload, active, [active[1], active[0]]);
    expect(payload.details.map((detail) => detail.displayRowNumber)).toEqual([2, 1, 0]);
  });
  it('calculates and validates delivery values under the current type rules', () => {
    const policy = {
      number: { places: 3, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
      decimal: { places: 3, rounding: 'DOWN', trailingZeros: 'FIXED' },
      currency: { places: 2, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
    } as const;
    const amounts = deliveryAmounts(1.234, 1.235, undefined, policy.currency);
    expect(amounts).toEqual({ supplyAmt: 1.52, vatAmt: 0.15, totalAmt: 1.67 });
    const delivery = { ...form(), details: [{ ...form().details[0], deliveryQty: 1.234, unitPrice: 1.235, ...amounts }] };
    expect(validateDelivery(delivery, policy)).toBe('');
    expect(buildDeliveryPayload(delivery, policy)).toHaveProperty('decimalPolicy', policy);
    expect(buildDeliveryPayload(delivery, policy)).toHaveProperty('decimalColumns.supplyAmt.type', 'currency');
    expect(validateDelivery({ ...delivery, details: [{ ...delivery.details[0], vatAmt: 0.2, totalAmt: 1.72 }] }, policy)).toBe('');
    expect(validateDelivery({ ...delivery, details: [{ ...delivery.details[0], unitPrice: 1.2345 }] }, policy)).toContain('단가');
    expect(validateDelivery({ ...delivery, details: [{ ...delivery.details[0], supplyAmt: 1.53, totalAmt: 1.67 }] }, policy)).toContain('재계산');
    expect(validateDelivery({ ...delivery, details: [{ ...delivery.details[0], vatAmt: 0.151 }] }, policy)).toContain('VAT');
  });

  it('calculates and validates delivery amounts using shared column rules', async () => {
    const contracts = await import('../src/shared/services/decimalColumnContract');
    const original = contracts.getDecimalColumnContract('sales.delivery');
    const spy = vi.spyOn(contracts, 'getDecimalColumnContract').mockReturnValue({
      ...original,
      deliveryQty: { type: 'number', places: 1 },
      supplyAmt: { type: 'currency', places: 2, rounding: 'HALF_UP' },
      vatAmt: { type: 'currency', places: 1, rounding: 'HALF_UP' },
      totalAmt: { type: 'currency', places: 3, rounding: 'DOWN' },
    });
    try {
      const rule = { places: 3, rounding: 'DOWN' as const, trailingZeros: 'FIXED' as const };
      const amounts = deliveryAmounts('1', '1.235', undefined, rule);
      expect(amounts).toEqual({ supplyAmt: '1.24', vatAmt: '0.1', totalAmt: '1.340' });
      const delivery = { ...form(), details: [{ ...form().details[0], deliveryQty: '1', unitPrice: '1.235', ...amounts }] };
      expect(validateDelivery(delivery, rule)).toBe('');
      expect(validateDelivery({ ...delivery, details: [{ ...delivery.details[0], deliveryQty: '1.01' }] }, rule)).toContain('출하수량');
    } finally { spy.mockRestore(); }
  });
  it('preserves exact source order values through calculation and delivery validation', () => {
    const policy = {
      number: { places: 0, rounding: 'DOWN', trailingZeros: 'FIXED' },
      decimal: { places: 6, rounding: 'DOWN', trailingZeros: 'FIXED' },
      currency: { places: 6, rounding: 'DOWN', trailingZeros: 'FIXED' },
    } as const;
    const result = sourceOrderForm([{ ...source, remainingQty: '1', unitPrice: '1234567890123.100001' }],
      '2026-11-04', policy.decimal);
    expect(result.details[0]).toMatchObject({
      deliveryQty: '1', unitPrice: '1234567890123.100001',
      supplyAmt: '1234567890123.100001', vatAmt: '123456789012.310000', totalAmt: '1358024679135.410001',
    });
    expect(validateDelivery(result, policy)).toBe('');
    expect(buildDeliveryPayload(result, policy).details[0].unitPrice).toBe('1234567890123.100001');
  });
  it('loads multiple source orders with per-line references and combined order numbers', () => {
    const result = sourceOrderForm([
      source,
      { ...source, salesOrderId: 8, salesOrderDetailId: 80, salesDeliveryPlanDetailId: 800, orderNo: 'SO-8' },
    ], '2026-11-04');
    expect(result.customerId).toBe(10);
    expect(result.salesOrderId).toBe(7);
    expect(result.orderNo).toBe('SO-7, SO-8');
    expect(result.details).toHaveLength(2);
    expect(result.details[0]).toMatchObject({ deliveryQty: 6, salesOrderId: 7, salesOrderDetailId: 70,
      salesDeliveryPlanDetailId: 700, vatAmt: 60 });
    expect(result.details[1]).toMatchObject({ salesOrderId: 8, salesOrderDetailId: 80,
      salesDeliveryPlanDetailId: 800 });
  });
  it('keeps exhausted plan rows selectable without initializing a negative delivery quantity', () => {
    const result = sourceOrderForm([{ ...source, remainingQty: -5, deliveredQty: 11 }], '2026-11-04');
    expect(result.details).toHaveLength(1);
    expect(result.details[0]).toMatchObject({ salesDeliveryPlanDetailId: 700, deliveryQty: 0, supplyAmt: 0 });
    expect(validateDelivery(result)).toContain('출하수량');
  });
  it.each(['create', 'update'] as const)('converts only the server confirmation conflict for %s into a warning', async (operation) => {
    const request = () => operation === 'create'
      ? createDelivery(buildDeliveryPayload(form()))
      : updateDelivery(3, buildDeliveryPayload(form()));
    const api = operation === 'create' ? vi.mocked(apiPost) : vi.mocked(apiPut);
    api.mockRejectedValue(new ApiResponseError('[OVER_DELIVERY_CONFIRM_REQUIRED] 수주 100, 저장후 105, 초과 5', 409));
    await expect(request()).rejects.toMatchObject({
      name: 'OverDeliveryConfirmationRequired', message: '수주 100, 저장후 105, 초과 5',
    });
    const ordinary = new ApiResponseError('잔량 초과', 409);
    api.mockRejectedValue(ordinary);
    await expect(request()).rejects.toBe(ordinary);
    const denied = new ApiResponseError('[OVER_DELIVERY_CONFIRM_REQUIRED] 권한 오류', 403);
    api.mockRejectedValue(denied);
    await expect(request()).rejects.toBe(denied);
  });
  it('sends direct references as null and excludes display/server amount fields', () => {
    const payload = buildDeliveryPayload({ ...form(), deliveryType: 'DIRECT' });
    expect(payload.salesOrderId).toBeNull();
    expect(payload.details).toEqual([{ materialId: 20, salesOrderId: null, salesOrderDetailId: null, salesDeliveryPlanDetailId: null,
      deliveryQty: 6, unitPrice: 100 }]);
  });
  it('rejects missing headers, source references, duplicate source lines and invalid amounts', () => {
    expect(validateDelivery({ ...form(), deliveryDt: '', customerId: null })).toContain('출하일자');
    expect(validateDelivery({ ...form(), salesOrderId: null })).toContain('수주');
    expect(validateDelivery({ ...form(), details: [form().details[0], form().details[0]] })).toContain('중복');
    expect(validateDelivery({ ...form(), details: [{ ...form().details[0], deliveryQty: 0 }] })).toContain('수량');
    expect(validateDelivery({ ...form(), details: [{ ...form().details[0], unitPrice: NaN }] })).toContain('단가');
    expect(validateDelivery({ ...form(), details: [{ ...form().details[0], vatAmt: -1 }] })).toContain('VAT');
  });
  it('uses the exact CRUD and source endpoints and fails missing envelopes', async () => {
    const item = { salesDeliveryId: 3 };
    vi.mocked(apiPost).mockResolvedValue({ item });
    vi.mocked(apiPut).mockResolvedValue({ item });
    vi.mocked(apiGet).mockResolvedValue({ item, items: [source] });
    expect(await createDelivery(buildDeliveryPayload(form()))).toEqual(item);
    await getDelivery(3);
    await updateDelivery(3, buildDeliveryPayload(form()));
    await deleteDelivery(3);
    await searchSourceOrders({
      keyword: 'SO & 7',
      orderDtFrom: '2026-11-01',
      orderDtTo: '2026-11-30',
      orderNo: 'SO/7',
      customerKeyword: 'C+1',
      materialKeyword: 'M 20',
      planNo: 'DP-7',
      planDtFrom: '2026-11-05',
      planDtTo: '2026-11-20',
    });
    expect(apiPost).toHaveBeenCalledWith('/api/v1/sales/deliveries', expect.any(Object));
    expect(apiPut).toHaveBeenCalledWith('/api/v1/sales/deliveries/3', expect.any(Object));
    expect(apiDelete).toHaveBeenCalledWith('/api/v1/sales/deliveries/3');
    expect(apiGet).toHaveBeenCalledWith(
      '/api/v1/sales/deliveries/source-orders?keyword=SO+%26+7&orderDtFrom=2026-11-01&orderDtTo=2026-11-30&orderNo=SO%2F7&customerKeyword=C%2B1&materialKeyword=M+20&planNo=DP-7&planDtFrom=2026-11-05&planDtTo=2026-11-20',
    );
    vi.mocked(apiGet).mockResolvedValue({});
    await expect(getDelivery(3)).rejects.toThrow();
    vi.mocked(apiPost).mockRejectedValue(new Error('잔량 초과'));
    await expect(createDelivery(buildDeliveryPayload(form()))).rejects.toThrow('잔량 초과');
  });
  it('requires a valid period even for restored filters and sends optional status filters', async () => {
    const defaults = defaultDeliveryFilters(new Date(2026, 10, 4));
    expect(defaults).toMatchObject({ deliveryDtFrom: '2026-11-01', deliveryDtTo: '2026-11-30' });
    expect(validDeliveryPeriod({ ...defaults, deliveryDtFrom: '' })).toBe(false);
    expect(validDeliveryPeriod({ ...defaults, deliveryDtFrom: '2026-12-01' })).toBe(false);
    expect(validDeliveryPeriod({ ...defaults, deliveryDtFrom: '2026-02-30' })).toBe(false);
    expect(restoreDeliveryFilters({ ...defaults, deliveryDtTo: '' }, defaults)).toEqual(defaults);
    await expect(getDeliveryStatus({ ...defaults, deliveryDtTo: '' })).rejects.toThrow('기간');
    expect(apiGet).not.toHaveBeenCalled();
    vi.mocked(apiGet).mockResolvedValue({ items: [] });
    await getDeliveryStatus({ ...defaults, customerKeyword: '거래처', deliveryType: 'ORDER' });
    expect(apiGet).toHaveBeenCalledWith(expect.stringContaining('deliveryDtFrom=2026-11-01'));
    expect(apiGet).toHaveBeenCalledWith(expect.stringContaining('deliveryType=ORDER'));
    expect(apiGet).not.toHaveBeenCalledWith(expect.stringContaining('stockStatus='));
    await getDeliveryStatus({ ...defaults, stockStatus: 'PENDING' });
    expect(apiGet).toHaveBeenLastCalledWith(expect.stringContaining('stockStatus=PENDING'));
    expect(restoreDeliveryFilters({ ...defaults, stockStatus: 'APPLIED' }, defaults).stockStatus).toBe('APPLIED');
    expect(restoreDeliveryFilters({ ...defaults, stockStatus: 'X' }, defaults)).toEqual(defaults);
  });
  it('sends row warehouse and LOTs only for stock-linked deliveries', () => {
    const base = form();
    const row = { ...base.details[0], deliveryQty: '6', warehouseId: '2',
      allocations: [{ locationCode: 'A-01', lotId: 11, qty: '4' }, { locationCode: '', lotId: 12, qty: '2.000' }] };
    const legacy = buildDeliveryPayload({ ...base, details: [row] });
    expect(legacy).not.toHaveProperty('allowStockPending');
    expect(legacy.details[0]).not.toHaveProperty('warehouseId');
    expect(legacy.details[0]).not.toHaveProperty('lots');
    const linked = buildDeliveryPayload({ ...base, details: [row] }, undefined, { linked: true });
    expect(linked.allowStockPending).toBe(false);
    expect(linked.details[0]).toMatchObject({ warehouseId: 2, lots: [
      { locationCode: 'A-01', lotId: 11, qty: '4' }, { locationCode: '', lotId: 12, qty: '2' },
    ] });
    // 배정이 출하수량에 못 미치는 행은 LOT 없이(재고 미처리) 보내고, 동의는 사용자가 확인했을 때만 보낸다.
    const short = { ...row, allocations: [{ locationCode: 'A-01', lotId: 11, qty: '4' }] };
    expect(buildDeliveryPayload({ ...base, details: [short] }, undefined, { linked: true }).details[0]).toMatchObject({ warehouseId: 2, lots: [] });
    expect(buildDeliveryPayload({ ...base, details: [short] }, undefined, { linked: true, allowPending: true }).allowStockPending).toBe(true);
    // 저장된 미처리 행은 일반 저장에서도 미처리로 남긴다.
    const pending = buildDeliveryPayload({ ...base, details: [{ ...row, stockStatus: 'PENDING' }] }, undefined, { linked: true });
    expect(pending.allowStockPending).toBe(true);
    expect(pending.details[0]).toMatchObject({ warehouseId: 2, lots: [] });
    expect(buildDeliveryPayload({ ...base, details: [{ ...row, warehouseId: '' , allocations: [] }] }, undefined, { linked: true })
      .details[0]).toMatchObject({ warehouseId: null, lots: [] });
  });
  it('sends the saved detail id only for saved rows so the server can update them in place', () => {
    const base = form();
    const saved = { ...base.details[0], salesDeliveryDetailId: 601 };
    const added = { ...base.details[0], rowId: 'new-1', salesDeliveryPlanDetailId: 701 };
    for (const stock of [undefined, { linked: true }]) {
      const payload = buildDeliveryPayload({ ...base, details: [saved, added] }, undefined, stock);
      expect(payload.details[0]).toHaveProperty('salesDeliveryDetailId', 601);
      expect(payload.details[1]).not.toHaveProperty('salesDeliveryDetailId');
    }
    expect(buildDeliveryPayload(base).details[0]).not.toHaveProperty('salesDeliveryDetailId');
  });
  it('maps saved LOTs into row allocations as manual assignments', () => {
    const loaded = deliveryForm({ salesDeliveryId: 3, deliveryNo: 'SD-3', deliveryDt: '2026-12-09', deliveryType: 'DIRECT', customerId: 10,
      customerCode: 'C10', customerName: '거래처', salesOrderId: null, orderNo: null, deliveryPlace: null, deliveryMethod: null, remark: null,
      totalAmt: '0', details: [{ salesDeliveryDetailId: 5, lineNo: 1, materialId: 20, materialCode: 'M20', materialName: '품목', unit: 'EA',
        salesOrderId: null, salesOrderDetailId: null, salesDeliveryPlanDetailId: null, deliveryQty: '5', unitPrice: '1', supplyAmt: '5',
        vatAmt: '0.5', totalAmt: '5.5', warehouseId: 2, warehouseName: '제2창고', stockStatus: 'APPLIED',
        lots: [{ salesDeliveryLotId: 1, lotSeq: 1, locationCode: 'A-01', lotId: 11, lotNo: 'L-11', expireDt: '2027-01-01', deliveryQty: '5.000000' }] }] });
    expect(loaded.details[0]).toMatchObject({ salesDeliveryDetailId: 5, warehouseId: '2', warehouseManual: true, stockStatus: 'APPLIED',
      manualLot: true, allocations: [{ locationCode: 'A-01', lotId: 11, qty: '5.000000' }] });
    expect(loaded.details[0].savedLots?.[0]).toMatchObject({ lotNo: 'L-11', expireDt: '2027-01-01' });
  });
  it('posts stock processing to its own endpoint and converts the stock shortage conflict', async () => {
    const item = { salesDeliveryId: 3 };
    vi.mocked(apiPost).mockResolvedValue({ item });
    const payload = { details: [{ salesDeliveryDetailId: 5, warehouseId: 2, lots: [{ locationCode: 'A-01', lotId: 11, qty: '5' }] }] };
    expect(await processDeliveryStock(3, payload)).toEqual(item);
    expect(apiPost).toHaveBeenCalledWith('/api/v1/sales/deliveries/3/stock-process', payload);
    vi.mocked(apiPost).mockRejectedValue(new ApiResponseError('[STOCK_PENDING_CONFIRM_REQUIRED]1행 품목의 재고가 부족합니다.', 409));
    await expect(createDelivery(buildDeliveryPayload(form()))).rejects.toMatchObject({
      name: 'StockShortageConflict', message: '1행 품목의 재고가 부족합니다.',
    });
    await expect(processDeliveryStock(3, payload)).rejects.toMatchObject({ name: 'StockShortageConflict' });
    vi.mocked(apiPut).mockRejectedValue(new ApiResponseError('[STOCK_PENDING_CONFIRM_REQUIRED] 재고 부족', 409));
    await expect(updateDelivery(3, buildDeliveryPayload(form()))).rejects.toMatchObject({ name: 'StockShortageConflict' });
  });
  it('finds only rows sent with LOTs that the server saved as PENDING', () => {
    const lot = { locationCode: 'A', lotId: 1, qty: '1' };
    const sent = { ...buildDeliveryPayload(form()), allowStockPending: true, details: [
      { ...buildDeliveryPayload(form()).details[0], lots: [lot] },
      { ...buildDeliveryPayload(form()).details[0], lots: [] },
      { ...buildDeliveryPayload(form()).details[0], lots: [lot] },
    ] };
    const saved = { details: [
      { lineNo: 1, stockStatus: 'PENDING' }, { lineNo: 2, stockStatus: 'PENDING' }, { lineNo: 3, stockStatus: 'APPLIED' },
    ] } as unknown as Parameters<typeof silentlyPendingDetails>[1];
    expect(silentlyPendingDetails(sent, saved).map((row) => row.lineNo)).toEqual([1]);
    // 돌아온 순서가 달라도 lineNo(보낸 순서 + 1)로 맞춘다.
    const shuffled = { details: [saved.details[2], saved.details[1], saved.details[0]] };
    expect(silentlyPendingDetails(sent, shuffled).map((row) => row.lineNo)).toEqual([1]);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import {
  buildOutboundPayload,
  cancelPurchaseOutbound,
  candidateToRow,
  createPurchaseOutbound,
  detailToRow,
  detailsToRows,
  fetchOutboundLotSuggestion,
  fetchOutboundStockLots,
  getPurchaseOutbound,
  searchOutboundCandidates,
  suggestionToRows,
  updatePurchaseOutbound,
  validateOutboundInput,
} from '../src/pages/materials/outbound/create/services/purchaseOutbound.service';
import type { PurchaseOutboundRow } from '../src/pages/materials/outbound/create/data/purchaseOutboundColumns';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundItem,
  PurchaseOutboundLotSuggestion,
} from '../src/pages/materials/outbound/create/types/purchaseOutbound.types';

vi.mock('../src/shared/services/apiClient', () => ({
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
}));

const apiGetMock = vi.mocked(apiGet);
const apiPostMock = vi.mocked(apiPost);
const apiPutMock = vi.mocked(apiPut);
const apiDeleteMock = vi.mocked(apiDelete);

function candidate(overrides: Partial<PurchaseOutboundCandidate> = {}): PurchaseOutboundCandidate {
  return {
    purchaseOutboundRequestDetailId: 400,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    lineNo: 1,
    materialId: 101,
    materialCode: 'M-101',
    materialName: '품목 101',
    materialSpec: '10mm',
    unit: 'EA',
    requestQty: 10,
    outboundQty: 4,
    remainQty: 6,
    outRequestDt: '2026-11-25',
    warehouseId: 5,
    warehouseName: '원재료창고',
    useTypeName: '생산',
    requestRemark: null,
    ...overrides,
  };
}

function row(overrides: Partial<PurchaseOutboundRow> = {}): PurchaseOutboundRow {
  // 기본 행은 FEFO 제안으로 LOT가 채워진 상태다.
  return {
    ...candidateToRow(candidate()),
    lotId: 900, lotNo: 'P2026C40001', locationCode: 'A-01', locationName: '', stockQty: 12,
    ...overrides,
  };
}

function item(): PurchaseOutboundItem {
  return {
    purchaseOutboundId: 200,
    outboundNo: 'MO-20261125-0001',
    outboundDt: '2026-11-25',
    outbounderName: '홍길동',
    useAt: 'Y',
    remark: null,
    createdByName: '홍길동',
    createdAt: '2026-11-25 08:38',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundDetailId: 500,
      lineNo: 1,
      purchaseOutboundRequestDetailId: 400,
      requestNo: 'MQ-20261124-0001',
      requestLineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: '10mm',
      unit: 'EA',
      requestQty: 10,
      otherOutboundQty: 4,
      remainQty: 6,
      outboundQty: 6,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useTypeName: '생산',
      closeAt: 'N',
      remark: null,
      locationCode: 'A-01',
      lotId: 900,
      lotNo: 'P2026C40001',
    }],
  };
}

function suggestion(overrides: Partial<PurchaseOutboundLotSuggestion> = {}): PurchaseOutboundLotSuggestion {
  return {
    purchaseOutboundRequestDetailId: 400,
    materialId: 101,
    warehouseId: 5,
    requestedQty: 6,
    suggestedQty: 6,
    shortageQty: 0,
    rows: [
      { lotId: 900, lotNo: 'L-A', locationCode: 'A-01', outboundQty: 4, stockQty: 4, manufactureDt: null, expireDt: '2027-01-01' },
      { lotId: 901, lotNo: 'L-B', locationCode: '', outboundQty: 2, stockQty: 9, manufactureDt: null, expireDt: null },
    ],
    ...overrides,
  };
}

describe('purchase outbound service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defaults the outbound quantity to the remainder and the warehouse to the request warehouse', () => {
    const loaded = candidateToRow(candidate());
    expect(loaded).toMatchObject({
      purchaseOutboundDetailId: null,
      purchaseOutboundRequestDetailId: 400,
      otherOutboundQty: 4,
      remainQty: 6,
      outboundQty: 6,
      warehouseId: '5',
    });
    expect(candidateToRow(candidate({ warehouseId: null })).warehouseId).toBe('');
  });

  it('validates quantity against the remainder, the warehouse and the requested date', () => {
    expect(validateOutboundInput({ outboundDt: '' }, [])).toEqual([
      '출고일을 입력해 주세요.',
      '출고할 의뢰 품목을 불러와 주세요.',
    ]);
    expect(validateOutboundInput({ outboundDt: '2026-11-25' }, [row()])).toEqual([]);
    expect(validateOutboundInput({ outboundDt: '2026-11-25' }, [row({ outboundQty: 6 })])).toEqual([]);
    expect(validateOutboundInput({ outboundDt: '2026-11-25' }, [row({ outboundQty: 6.01 })])).toEqual([
      '출고수량은 잔량을 넘을 수 없습니다.',
    ]);
    expect(validateOutboundInput({ outboundDt: '2026-11-25' }, [row({ outboundQty: 0, warehouseId: '' })])).toEqual([
      '출고수량은 0보다 커야 합니다.',
      '출고창고를 선택해 주세요.',
    ]);
    expect(validateOutboundInput({ outboundDt: '2026-11-24' }, [row()])).toEqual([
      '출고일은 불출요청일보다 이를 수 없습니다.',
    ]);
  });

  it('builds a payload that keeps stored detail ids and trims remarks', () => {
    const payload = buildOutboundPayload(
      { outboundDt: '2026-11-25', remark: '  메모 ' },
      [detailToRow(item().details[0]), row({ remark: ' 행 ' })],
    );
    expect(payload.remark).toBe('메모');
    expect(payload.details[0]).toEqual({
      purchaseOutboundDetailId: 500,
      purchaseOutboundRequestDetailId: 400,
      outboundQty: 6,
      warehouseId: 5,
      locationCode: 'A-01',
      lotId: 900,
      remark: null,
    });
    expect(payload.details[1]).toMatchObject({ purchaseOutboundDetailId: null, remark: '행' });
  });

  it('requires a LOT unless a stored row from before the stock link is left untouched', () => {
    const input = { outboundDt: '2026-11-25' };
    expect(validateOutboundInput(input, [row({ lotId: null, lotNo: '' })])).toEqual(['LOT번호를 선택해 주세요.']);
    const legacy = detailToRow({ ...item().details[0], lotId: null, lotNo: null, locationCode: null });
    expect(legacy).toMatchObject({ lotId: null, manualLot: false, legacy: { outboundQty: 6, warehouseId: '5' } });
    expect(validateOutboundInput(input, [legacy])).toEqual([]);
    expect(validateOutboundInput(input, [{ ...legacy, outboundQty: 5 }])).toEqual(['LOT번호를 선택해 주세요.']);
    expect(validateOutboundInput(input, [{ ...legacy, warehouseId: '6' }])).toEqual(['LOT번호를 선택해 주세요.']);
    // 수정하지 않은 재고 연결 이전 행은 LOT·Location을 보내지 않아 서버가 기존 값을 유지한다.
    expect(buildOutboundPayload({ outboundDt: '2026-11-25', remark: '' }, [legacy]).details[0])
      .toMatchObject({ purchaseOutboundDetailId: 500, locationCode: null, lotId: null });
  });

  it('checks the split rows of one request item together', () => {
    const input = { outboundDt: '2026-11-25' };
    const [first, second] = suggestionToRows(row(), suggestion(), 6);
    expect(validateOutboundInput(input, [first, second])).toEqual([]);
    expect(validateOutboundInput(input, [first, { ...second, outboundQty: 3 }])).toEqual([
      '의뢰 품목별 출고수량 합계는 잔량을 넘을 수 없습니다.',
    ]);
    expect(validateOutboundInput(input, [first, { ...second, lotId: first.lotId, locationCode: first.locationCode }])).toEqual([
      '같은 의뢰 품목·창고·Location·LOT의 행이 중복되었습니다.',
    ]);
  });

  it('splits one request item into a row per suggested LOT that keeps the same request detail', () => {
    const rows = suggestionToRows(row(), suggestion(), 6, [500, null]);
    expect(rows).toHaveLength(2);
    expect(rows.map((item) => item.rowId)).toEqual([...new Set(rows.map((item) => item.rowId))]);
    expect(rows).toMatchObject([
      { purchaseOutboundDetailId: 500, purchaseOutboundRequestDetailId: 400, outboundQty: 4, lotId: 900, lotNo: 'L-A', locationCode: 'A-01', stockQty: 4, splitIndex: 0, manualLot: false },
      { purchaseOutboundDetailId: null, purchaseOutboundRequestDetailId: 400, outboundQty: 2, lotId: 901, lotNo: 'L-B', locationCode: '', stockQty: 9, splitIndex: 1, manualLot: false },
    ]);
    const empty = suggestionToRows(row(), suggestion({ rows: [], suggestedQty: 0, shortageQty: 6 }), 6);
    expect(empty).toMatchObject([{ outboundQty: 6, lotId: null, lotNo: '', splitIndex: 0 }]);
  });

  it('marks stored LOT rows as chosen and numbers the stored split rows', () => {
    const detail = item().details[0];
    const rows = detailsToRows([detail, { ...detail, purchaseOutboundDetailId: 501, lotId: 901, lotNo: 'L-B' }]);
    expect(rows).toMatchObject([
      { lotId: 900, manualLot: true, splitIndex: 0, legacy: null },
      { lotId: 901, manualLot: true, splitIndex: 1, legacy: null },
    ]);
  });

  it('calls the stock lot and lot suggestion endpoints', async () => {
    apiGetMock.mockResolvedValue({ resultList: [{ lotId: 900 }] });
    const controller = new AbortController();
    expect(await fetchOutboundStockLots({ materialId: 101, warehouseId: 5, locationCode: 'A-01', excludeOutboundId: 200 }, controller.signal))
      .toHaveLength(1);
    expect(apiGetMock).toHaveBeenCalledWith(
      '/api/v1/materials/outbound-stock-lots?materialId=101&warehouseId=5&locationCode=A-01&excludeOutboundId=200',
      controller.signal,
    );
    await fetchOutboundStockLots({ materialId: 101, warehouseId: 5 });
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/outbound-stock-lots?materialId=101&warehouseId=5', undefined);

    apiGetMock.mockResolvedValue({ item: suggestion() });
    expect((await fetchOutboundLotSuggestion({ requestDetailId: 400, warehouseId: 5 })).rows).toHaveLength(2);
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/outbound-lot-suggestions?requestDetailId=400&warehouseId=5');
    await fetchOutboundLotSuggestion({ requestDetailId: 400, warehouseId: 5, qty: 3, excludeOutboundId: 200 });
    expect(apiGetMock).toHaveBeenLastCalledWith(
      '/api/v1/materials/outbound-lot-suggestions?requestDetailId=400&warehouseId=5&qty=3&excludeOutboundId=200',
    );
    apiGetMock.mockResolvedValue({});
    await expect(fetchOutboundLotSuggestion({ requestDetailId: 400, warehouseId: 5 })).rejects.toThrow('제안 정보가 없습니다');
  });

  it('calls the candidate and outbound endpoints', async () => {
    apiGetMock.mockResolvedValue({ resultList: [candidate()] });
    expect(await searchOutboundCandidates({ fromDt: '2026-11-01', toDt: '2026-11-30', keyword: ' 품목 ' }))
      .toHaveLength(1);
    expect(apiGetMock).toHaveBeenCalledWith(
      '/api/v1/materials/outbound-candidates?fromDt=2026-11-01&toDt=2026-11-30&keyword=%ED%92%88%EB%AA%A9',
    );

    apiPostMock.mockResolvedValue({ item: item() });
    apiPutMock.mockResolvedValue({ item: item() });
    apiGetMock.mockResolvedValue({ item: item() });
    apiDeleteMock.mockResolvedValue({});
    const payload = buildOutboundPayload({ outboundDt: '2026-11-25', remark: '' }, [row()]);
    expect((await createPurchaseOutbound(payload)).outboundNo).toBe('MO-20261125-0001');
    expect(apiPostMock).toHaveBeenCalledWith('/api/v1/materials/outbounds', payload);
    await getPurchaseOutbound(200);
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/outbounds/200');
    await updatePurchaseOutbound(200, payload);
    expect(apiPutMock).toHaveBeenCalledWith('/api/v1/materials/outbounds/200', payload);
    await cancelPurchaseOutbound(200);
    expect(apiDeleteMock).toHaveBeenCalledWith('/api/v1/materials/outbounds/200');
  });

  it('fails when the response has no item', async () => {
    apiGetMock.mockResolvedValue({});
    await expect(getPurchaseOutbound(200)).rejects.toThrow('응답에 출고 정보가 없습니다');
  });
});

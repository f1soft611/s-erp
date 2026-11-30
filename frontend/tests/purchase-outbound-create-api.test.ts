import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import {
  buildOutboundPayload,
  cancelPurchaseOutbound,
  candidateToRow,
  createPurchaseOutbound,
  detailToRow,
  getPurchaseOutbound,
  searchOutboundCandidates,
  updatePurchaseOutbound,
  validateOutboundInput,
} from '../src/pages/materials/outbound/create/services/purchaseOutbound.service';
import type { PurchaseOutboundRow } from '../src/pages/materials/outbound/create/data/purchaseOutboundColumns';
import type {
  PurchaseOutboundCandidate,
  PurchaseOutboundItem,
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
  return { ...candidateToRow(candidate()), ...overrides };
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
    }],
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
      remark: null,
    });
    expect(payload.details[1]).toMatchObject({ purchaseOutboundDetailId: null, remark: '행' });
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

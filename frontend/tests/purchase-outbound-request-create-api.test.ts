import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import {
  buildPurchaseOutboundRequestPayload,
  createPurchaseOutboundRequest,
  deletePurchaseOutboundRequest,
  getPurchaseOutboundRequest,
  toPurchaseOutboundRequestRows,
  updatePurchaseOutboundRequest,
  validatePurchaseOutboundRequestInput,
} from '../src/pages/materials/outbound/request/services/purchaseOutboundRequest.service';
import {
  isOutboundRequestRowLocked,
  type PurchaseOutboundRequestDetailRow,
} from '../src/pages/materials/outbound/request/data/purchaseOutboundRequestDetail';
import type { PurchaseOutboundRequestItem } from '../src/pages/materials/outbound/request/types/purchaseOutboundRequest.types';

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

function row(overrides: Partial<PurchaseOutboundRequestDetailRow> = {}): PurchaseOutboundRequestDetailRow {
  return {
    rowId: 'r1',
    purchaseOutboundRequestDetailId: null,
    materialId: 101,
    materialCode: 'M-101',
    materialName: '품목 101',
    materialSpec: '',
    unit: 'EA',
    requestQty: 10,
    outRequestDt: '2026-11-25',
    warehouseId: '5',
    useType: 'PRODUCTION',
    requestRemark: '',
    outboundQty: 0,
    closeAt: 'N',
    ...overrides,
  };
}

function item(): PurchaseOutboundRequestItem {
  return {
    purchaseOutboundRequestId: 300,
    requestNo: 'MQ-20261124-0001',
    requestDt: '2026-11-24',
    requesterName: '홍길동',
    requestDeptName: '생산지원팀',
    remark: null,
    createdByName: '홍길동',
    createdAt: '2026-11-24 08:38',
    updatedByName: null,
    updatedAt: null,
    details: [{
      purchaseOutboundRequestDetailId: 400,
      lineNo: 1,
      materialId: 101,
      materialCode: 'M-101',
      materialName: '품목 101',
      materialSpec: '10mm',
      unit: 'EA',
      requestQty: 10,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      warehouseName: '원재료창고',
      useType: 'PRODUCTION',
      useTypeName: '생산',
      requestRemark: null,
      closeAt: 'N',
      outboundQty: 4,
    }],
  };
}

describe('purchase outbound request service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates header and every detail row', () => {
    expect(validatePurchaseOutboundRequestInput({ requestDt: '', details: [] }).messages).toEqual([
      '의뢰일을 입력해 주세요.',
      '품목 상세를 1건 이상 입력해 주세요.',
    ]);
    const messages = validatePurchaseOutboundRequestInput({
      requestDt: '2026-11-24',
      details: [row({ materialId: null, requestQty: 0, outRequestDt: '', useType: '' })],
    }).messages;
    expect(messages).toEqual([
      '품목을 선택해 주세요.',
      '요청수량은 0보다 커야 합니다.',
      '불출요청일을 입력해 주세요.',
      '사용용도를 선택해 주세요.',
    ]);
    expect(validatePurchaseOutboundRequestInput({ requestDt: '2026-11-24', details: [row()] }).messages).toEqual([]);
  });

  it('builds a payload with numeric warehouse ids, null for an unselected warehouse and trimmed remarks', () => {
    const payload = buildPurchaseOutboundRequestPayload({
      requestDt: '2026-11-24',
      remark: '  메모  ',
      details: [
        row({ purchaseOutboundRequestDetailId: 400, requestRemark: ' 행 ' }),
        row({ rowId: 'r2', warehouseId: '' }),
      ],
    });
    expect(payload.remark).toBe('메모');
    expect(payload.details[0]).toEqual({
      purchaseOutboundRequestDetailId: 400,
      materialId: 101,
      requestQty: 10,
      outRequestDt: '2026-11-25',
      warehouseId: 5,
      useType: 'PRODUCTION',
      requestRemark: '행',
    });
    expect(payload.details[1].warehouseId).toBeNull();
    expect(payload.details[1].requestRemark).toBeNull();
  });

  it('converts a loaded request to grid rows and marks rows with outbound history as locked', () => {
    const [loadedRow] = toPurchaseOutboundRequestRows(item());
    expect(loadedRow).toMatchObject({
      purchaseOutboundRequestDetailId: 400,
      warehouseId: '5',
      outboundQty: 4,
      requestRemark: '',
    });
    expect(isOutboundRequestRowLocked(loadedRow)).toBe(true);
    expect(isOutboundRequestRowLocked(row())).toBe(false);
    expect(isOutboundRequestRowLocked(row({ closeAt: 'Y' }))).toBe(true);
  });

  it('calls the outbound-requests endpoints and unwraps the item', async () => {
    apiPostMock.mockResolvedValue({ item: item() });
    apiGetMock.mockResolvedValue({ item: item() });
    apiPutMock.mockResolvedValue({ item: item() });
    apiDeleteMock.mockResolvedValue({});
    const payload = buildPurchaseOutboundRequestPayload({ requestDt: '2026-11-24', details: [row()] });

    expect((await createPurchaseOutboundRequest(payload)).requestNo).toBe('MQ-20261124-0001');
    expect(apiPostMock).toHaveBeenCalledWith('/api/v1/materials/outbound-requests', payload);
    await getPurchaseOutboundRequest(300);
    expect(apiGetMock).toHaveBeenCalledWith('/api/v1/materials/outbound-requests/300');
    await updatePurchaseOutboundRequest(300, payload);
    expect(apiPutMock).toHaveBeenCalledWith('/api/v1/materials/outbound-requests/300', payload);
    await deletePurchaseOutboundRequest(300);
    expect(apiDeleteMock).toHaveBeenCalledWith('/api/v1/materials/outbound-requests/300');
  });

  it('fails when the response has no item', async () => {
    apiGetMock.mockResolvedValue({});
    await expect(getPurchaseOutboundRequest(300)).rejects.toThrow('응답에 의뢰 정보가 없습니다');
  });
});

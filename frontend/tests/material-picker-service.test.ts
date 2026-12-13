import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildPickerQuery,
  fetchPickerMaterialOptions,
  fetchPickerMaterials,
  normalizePickerMaterial,
} from '../src/shared/components/material-picker/materialPicker.service';
import type { MaterialPickerFilters } from '../src/shared/components/material-picker/materialPicker.types';

const api = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => ({ apiGet: api.apiGet }));

const base: MaterialPickerFilters = {
  keyword: '', materialTypeCodes: [], customerId: null, tradeType: null, includeAll: false,
};

describe('품목 선택 조회 조건 직렬화', () => {
  it('빈 조건은 쿼리를 만들지 않는다', () => {
    expect(buildPickerQuery(base)).toBe('');
  });

  it('검색어를 다듬고 계정 코드는 공백·빈 값을 지워 쉼표로 잇는다', () => {
    expect(buildPickerQuery({ ...base, keyword: '  김치 ', materialTypeCodes: [' RAW ', '', 'SUB'] }))
      .toBe('?keyword=%EA%B9%80%EC%B9%98&materialTypeCodes=RAW%2CSUB');
  });

  it('품목계정 필터와 함께 부모 문맥 포함 옵션을 보낸다', () => {
    const filters = {
      ...base,
      materialTypeCodes: ['PRODUCT'],
      includeParentContext: true,
    } as MaterialPickerFilters;
    expect(buildPickerQuery(filters)).toBe('?materialTypeCodes=PRODUCT&includeParentContext=true');
  });

  it('거래처를 주면 거래처 ID·거래구분·전체조회·기준일을 함께 보낸다', () => {
    const query = new URLSearchParams(buildPickerQuery({
      ...base, customerId: 7, tradeType: '매입', includeAll: true, baseDate: '2026-12-02',
    }));
    expect(query.get('customerId')).toBe('7');
    expect(query.get('tradeType')).toBe('매입');
    expect(query.get('includeAll')).toBe('true');
    expect(query.get('baseDate')).toBe('2026-12-02');
  });

  it('전체조회가 꺼져 있으면 includeAll을 보내지 않고 거래구분이 없으면 tradeType도 보내지 않는다', () => {
    const query = new URLSearchParams(buildPickerQuery({ ...base, customerId: 7 }));
    expect(query.has('includeAll')).toBe(false);
    expect(query.has('tradeType')).toBe(false);
  });

  it('거래처가 없으면 거래구분과 전체조회는 보내지 않는다', () => {
    const query = new URLSearchParams(buildPickerQuery({ ...base, tradeType: '매출', includeAll: true }));
    expect(query.has('customerId')).toBe(false);
    expect(query.has('tradeType')).toBe(false);
    expect(query.has('includeAll')).toBe(false);
  });
});

describe('품목 선택 응답 변환', () => {
  it('부모 문맥 전용 마커를 relatedOnly와 별도로 유지한다', () => {
    expect(normalizePickerMaterial({
      materialId: 7, materialTypeCode: 'PRODUCT', relatedOnly: 'Y', parentContextOnly: true,
    })).toMatchObject({ relatedOnly: 'Y', parentContextOnly: true });
    expect(normalizePickerMaterial({
      materialId: 8, materialTypeCode: 'PRODUCT', relatedOnly: 'Y',
    })).toMatchObject({ relatedOnly: 'Y', parentContextOnly: false });
  });

  it('서버 항목을 행으로 바꾸고 없는 값은 빈 값·null·0·N으로 채운다', () => {
    expect(normalizePickerMaterial({ materialId: '5', materialCode: '000005', materialName: '밀가루' })).toEqual({
      materialId: 5, materialCode: '000005', materialName: '밀가루', materialSpec: '', materialSpec2: '', unit: '',
      materialTypeCode: '', materialKind: '', materialDivisionCode: '', storeMethod: '', expiryedStatus: '', expiryedCount: null,
      itemClsId: null, itemClsPath: '', parentAt: 'N', parentMaterialId: null, parentMaterialCode: '',
      parentMaterialName: '', warehouseCode: '', customerCode: '', customerName: '', safeInvoice: null,
      materialWeight: null, pkgWeight: null, pkgQty: null, itemBarcode: '', materialNo: '', etc: '',
      imageCount: 0, mapped: 'N', relatedOnly: 'N', parentContextOnly: false, workStandardRegistered: '', unitPrice: null, currency: '', foreignUnitPrice: null,
      taxType: '', vatIncludedAt: '',
    });
  });

  it('품군·연결·단가 값을 그대로 옮긴다', () => {
    const row = normalizePickerMaterial({
      materialId: 7, materialName: '반제품', parentAt: 'Y', parentMaterialId: 3, parentMaterialName: '품군A',
      mapped: 'Y', relatedOnly: 'Y', unitPrice: '1200.5', currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'Y',
      expiryedCount: 6, expiryedStatus: 'MONTH', imageCount: 2,
    });
    expect(row).toMatchObject({
      parentAt: 'Y', parentMaterialId: 3, parentMaterialName: '품군A', mapped: 'Y', relatedOnly: 'Y',
      unitPrice: 1200.5, currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'Y', expiryedCount: 6, imageCount: 2,
    });
  });

  it('품목 ID가 없으면 오류를 던진다', () => {
    expect(() => normalizePickerMaterial({ materialCode: '1' })).toThrow('품목 ID');
    expect(() => normalizePickerMaterial({ materialId: 0 })).toThrow('품목 ID');
  });
});

describe('품목 선택 조회 호출', () => {
  beforeEach(() => vi.clearAllMocks());

  it('목록을 picker 경로로 조회하고 신호를 넘긴다', async () => {
    api.apiGet.mockResolvedValue({ resultList: [{ materialId: 1, materialName: 'A' }] });
    const controller = new AbortController();
    const rows = await fetchPickerMaterials({ ...base, keyword: 'A' }, controller.signal);
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/materials/picker?keyword=A', controller.signal);
    expect(rows[0].materialId).toBe(1);
  });

  it('응답이 배열이 아니면 오류를 던진다', async () => {
    api.apiGet.mockResolvedValue({});
    await expect(fetchPickerMaterials(base)).rejects.toThrow('품목 목록 응답');
  });

  it('공통코드 항목을 읽고 형식이 틀리면 오류를 던진다', async () => {
    api.apiGet.mockResolvedValueOnce({ resultList: [{ groupCode: 'ITEM_TYPE', itemCode: 'RAW', itemName: '원재료' }] });
    await expect(fetchPickerMaterialOptions()).resolves.toEqual([{ groupCode: 'ITEM_TYPE', itemCode: 'RAW', itemName: '원재료' }]);
    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/materials/options', undefined);
    api.apiGet.mockResolvedValueOnce({ resultList: [{ groupCode: 'ITEM_TYPE' }] });
    await expect(fetchPickerMaterialOptions()).rejects.toThrow('공통코드 항목');
    api.apiGet.mockResolvedValueOnce({});
    await expect(fetchPickerMaterialOptions()).rejects.toThrow('공통코드 응답');
  });
});

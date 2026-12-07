import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDelete, apiGet, apiPost, apiPut } from '../src/shared/services/apiClient';
import { createStockOpeningRow } from '../src/pages/materials/stock/opening/create/data/stockOpeningColumns';
import {
  buildOpeningPayload,
  cancelStockOpening,
  createStockOpening,
  detailToRow,
  getStockOpening,
  importRowToRow,
  normalizeImportValidationRow,
  openingRowKey,
  updateStockOpening,
  validateOpeningInput,
  validateStockOpeningImport,
} from '../src/pages/materials/stock/opening/create/services/stockOpening.service';
import type { StockOpeningDetailItem } from '../src/pages/materials/stock/opening/create/types/stockOpening.types';
import {
  normalizeStatusRow,
  searchStockOpeningStatus,
  toStockOpeningStatusFilters,
} from '../src/pages/materials/stock/opening/status/services/stockOpeningStatus.service';

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn() };
});

const apiGetMock = vi.mocked(apiGet);
const apiPostMock = vi.mocked(apiPost);
const apiPutMock = vi.mocked(apiPut);
const apiDeleteMock = vi.mocked(apiDelete);

function detail(overrides: Partial<StockOpeningDetailItem> = {}): StockOpeningDetailItem {
  return {
    stockOpeningDetailId: 11, lineNo: 1, materialId: 101, materialCode: 'M-101', materialName: '품목 101',
    materialSpec: '규격', unit: 'KG', warehouseId: 5, warehouseName: '자재창고', locationCode: 'A-01',
    locationName: '선반 A-01', openingQty: '120', manufactureDt: '2026-10-01', expireDt: '2027-10-01',
    lotNo: 'L-001', remark: null, ...overrides,
  };
}

const input = { openingDt: '2026-12-05', remark: '', today: '2026-12-05' };

describe('기초재고 행·저장 요청', () => {
  beforeEach(() => vi.clearAllMocks());

  it('저장된 상세를 그리드 행으로 바꾼다(LOT·소비기한 표시, 미지정 Location)', () => {
    expect(detailToRow(detail())).toMatchObject({
      rowId: 'stock-opening-11', stockOpeningDetailId: 11, materialId: 101, warehouseId: '5', locationCode: 'A-01',
      locationName: '선반 A-01', openingQty: 120, manufactureDt: '2026-10-01', expireDt: '2027-10-01', lotNo: 'L-001',
    });
    expect(detailToRow(detail({ locationCode: '', locationName: null }))).toMatchObject({ locationCode: '', locationName: '미지정' });
  });

  it('저장 요청은 8.1 형식이며 빈 제조일·비고는 null, 신규 행 ID는 null이다', () => {
    const saved = { ...detailToRow(detail()), remark: ' 메모 ' };
    const added = { ...createStockOpeningRow(), materialId: 7, warehouseId: '5', openingQty: 3 };
    expect(buildOpeningPayload({ openingDt: '2026-12-05', remark: ' 실사 ', wmsEnabled: true }, [saved, added])).toEqual({
      openingDt: '2026-12-05',
      remark: '실사',
      details: [
        { stockOpeningDetailId: 11, materialId: 101, warehouseId: 5, locationCode: 'A-01', openingQty: 120, manufactureDt: '2026-10-01', remark: '메모' },
        { stockOpeningDetailId: null, materialId: 7, warehouseId: 5, locationCode: '', openingQty: 3, manufactureDt: null, remark: null },
      ],
    });
    expect(buildOpeningPayload({ openingDt: '2026-12-05', remark: '' }, [saved]).remark).toBeNull();
  });

  it('WMS 미사용이 확인되면 Location은 항상 빈 문자열로 보낸다', () => {
    const row = detailToRow(detail());
    expect(buildOpeningPayload({ openingDt: '2026-12-05', remark: '', wmsEnabled: false }, [row]).details[0].locationCode).toBe('');
    expect(buildOpeningPayload({ openingDt: '2026-12-05', remark: '' }, [row]).details[0].locationCode).toBe('A-01');
  });

  it('입력 검증: 기준일(필수·오늘 이후 불가), 행 필수값, 비고', () => {
    const row = detailToRow(detail());
    expect(validateOpeningInput(input, [row])).toEqual([]);
    expect(validateOpeningInput({ ...input, openingDt: '' }, [row])).toContain('기준일을 입력해 주세요.');
    expect(validateOpeningInput({ ...input, openingDt: '2026-12-06' }, [row])).toContain('기준일은 오늘 이후로 입력할 수 없습니다.');
    // 서버 기준일을 모르면 미래 판정은 서버에 맡긴다.
    expect(validateOpeningInput({ ...input, openingDt: '2026-12-06', today: '' }, [row])).toEqual([]);
    expect(validateOpeningInput(input, [{ ...row, materialId: null }])).toContain('품목을 선택해 주세요.');
    expect(validateOpeningInput(input, [{ ...row, warehouseId: '' }])).toContain('창고를 선택해 주세요.');
    expect(validateOpeningInput(input, [{ ...row, openingQty: 0 }])).toContain('수량은 0보다 커야 합니다.');
    expect(validateOpeningInput(input, [{ ...row, openingQty: null }])).toContain('수량은 0보다 커야 합니다.');
    expect(validateOpeningInput({ ...input, remark: 'x'.repeat(501) }, [row])).toContain('비고는 500자 이내로 입력해 주세요.');
    expect(validateOpeningInput(input, [{ ...row, manufactureDt: '2026-12-06' }])).toContain('제조일은 기준일보다 늦을 수 없습니다.');
  });

  it('행이 없으면 신규는 1건 이상 입력, 수정은 취소를 쓰도록 안내하고 1,000행을 넘길 수 없다', () => {
    expect(validateOpeningInput(input, [], true)).toContain('기초재고 행을 1건 이상 입력해 주세요.');
    expect(validateOpeningInput(input, [], false)).toContain('모든 행을 뺄 수 없습니다. 기초재고 취소를 사용해 주세요.');
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      ...detailToRow(detail()), rowId: `r${index}`, materialId: index + 1,
    }));
    expect(validateOpeningInput(input, rows)).toContain('기초재고는 최대 1,000행까지 입력할 수 있습니다.');
  });

  it('같은 문서의 (창고·Location·품목·제조일) 중복 행은 막고 제조일이 다르면 허용한다', () => {
    const row = detailToRow(detail());
    const duplicate = { ...row, rowId: 'dup', stockOpeningDetailId: null };
    expect(openingRowKey(row)).toBe('5|A-01|101|2026-10-01');
    expect(validateOpeningInput(input, [row, duplicate])).toContain('같은 창고·Location·품목·제조일의 행이 중복되었습니다.');
    expect(validateOpeningInput(input, [row, { ...duplicate, manufactureDt: '2026-09-01' }])).toEqual([]);
    expect(validateOpeningInput(input, [row, { ...duplicate, locationCode: 'A-02' }])).toEqual([]);
  });
});

describe('기초재고 API 호출', () => {
  beforeEach(() => vi.clearAllMocks());

  it('조회·등록·수정·취소 경로', async () => {
    apiGetMock.mockResolvedValue({ item: { stockOpeningId: 900 } });
    await getStockOpening(900);
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/materials/stock-openings/900');
    const payload = { openingDt: '2026-12-05', remark: null, details: [] };
    apiPostMock.mockResolvedValue({ item: { stockOpeningId: 900 } });
    await createStockOpening(payload);
    expect(apiPostMock).toHaveBeenLastCalledWith('/api/v1/materials/stock-openings', payload);
    apiPutMock.mockResolvedValue({ item: { stockOpeningId: 900 } });
    await updateStockOpening(900, payload);
    expect(apiPutMock).toHaveBeenLastCalledWith('/api/v1/materials/stock-openings/900', payload);
    apiDeleteMock.mockResolvedValue({});
    await cancelStockOpening(900);
    expect(apiDeleteMock).toHaveBeenLastCalledWith('/api/v1/materials/stock-openings/900');
    apiPostMock.mockResolvedValue({ item: null });
    await expect(createStockOpening(payload)).rejects.toThrow('기초재고 등록 응답에 기초재고 정보가 없습니다.');
  });

  it('엑셀 검증은 행 배열을 보내고 같은 순서의 resultList를 정규화한다', async () => {
    const rows = [
      { sourceRowNumber: 2, warehouseCode: 'W01', locationCode: '', materialCode: 'M-1', openingQty: '5', manufactureDt: '', remark: '' },
      { sourceRowNumber: 3, warehouseCode: 'W99', locationCode: '', materialCode: 'M-2', openingQty: '1', manufactureDt: '', remark: '' },
    ];
    apiPostMock.mockResolvedValue({
      resultList: [
        { sourceRowNumber: 2, materialId: 1, materialCode: 'M-1', materialName: '품목1', materialSpec: null, unit: 'EA', lotManagementAt: 'Y', warehouseId: 5, warehouseCode: 'W01', warehouseName: '자재창고', locationCode: 'A-01', errors: [] },
        { sourceRowNumber: 3, materialId: null, errors: ['창고를 찾을 수 없습니다.'] },
      ],
    });
    const result = await validateStockOpeningImport(rows);
    expect(apiPostMock).toHaveBeenLastCalledWith('/api/v1/materials/stock-openings/validate-import', rows);
    expect(result[0]).toMatchObject({ materialId: 1, warehouseId: 5, locationCode: 'A-01', lotManagementAt: 'Y', errors: [] });
    expect(result[1]).toMatchObject({ materialId: null, warehouseId: null, errors: ['창고를 찾을 수 없습니다.'] });
    apiPostMock.mockResolvedValue({ resultList: [] });
    await expect(validateStockOpeningImport(rows)).rejects.toThrow('검증 응답을 확인할 수 없습니다');
    await expect(validateStockOpeningImport([])).rejects.toThrow('1~1,000개');
  });

  it('서버 검증을 통과한 엑셀 행은 정책이 적용된 Location으로 신규 행이 된다', () => {
    const verified = normalizeImportValidationRow({
      sourceRowNumber: 2, materialId: 1, materialCode: 'M-1', materialName: '품목1', warehouseId: 5, locationCode: '', errors: [],
    }, 2);
    const row = importRowToRow(
      { sourceRowNumber: 2, warehouseCode: 'W01', locationCode: 'A-01', materialCode: 'M-1', openingQty: '5', manufactureDt: '2026-10-01', remark: ' 메모 ' },
      verified,
    );
    expect(row).toMatchObject({
      stockOpeningDetailId: null, materialId: 1, warehouseId: '5', locationCode: '', locationName: '미지정',
      openingQty: 5, manufactureDt: '2026-10-01', remark: '메모',
    });
  });
});

describe('기초재고현황 조회', () => {
  beforeEach(() => vi.clearAllMocks());

  it('조건: 기준일 기간·통합검색·상태(기본 정상)를 쿼리로 보낸다', async () => {
    const filters = toStockOpeningStatusFilters(' 맥주 ', {
      openingDt: { from: '2026-11-05', to: '2026-12-05' },
      status: '',
    });
    expect(filters).toEqual({ keyword: '맥주', openingDtFrom: '2026-11-05', openingDtTo: '2026-12-05', status: 'ACTIVE' });
    apiGetMock.mockResolvedValue({ resultList: [] });
    await searchStockOpeningStatus(filters);
    expect(apiGetMock).toHaveBeenLastCalledWith(
      `/api/v1/materials/stock-openings?keyword=${encodeURIComponent('맥주')}&openingDtFrom=2026-11-05&openingDtTo=2026-12-05&status=ACTIVE`,
    );
  });

  it('행은 useAt에서 상태를 만들고 미지정 Location을 표시용으로 바꾼다', () => {
    const base = {
      stockOpeningId: 1, stockOpeningDetailId: 2, openingNo: 'SB-20261205-0001', openingDt: '2026-12-05', lineNo: 1,
      warehouseName: '자재창고', materialCode: 'M', materialName: '품목', materialSpec: null, unit: 'EA', lotNo: 'L',
      manufactureDt: null, expireDt: null, openingQty: '1.5', remark: null, createdByName: '홍길동', createdAt: '2026-12-05 09:00',
    };
    expect(normalizeStatusRow({ ...base, useAt: 'Y', locationCode: '', locationName: null })).toMatchObject({
      status: 'ACTIVE', locationLabel: '미지정', openingQty: 1.5,
    });
    expect(normalizeStatusRow({ ...base, useAt: 'N', locationCode: 'A-01', locationName: '선반' })).toMatchObject({
      status: 'CANCELED', locationLabel: 'A-01 선반',
    });
  });
});

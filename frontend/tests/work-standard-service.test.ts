import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createEmptyWorkStandardHeader } from '../src/pages/co/work-standard/data/workStandard.data';
import {
  deleteWorkStandard,
  getWorkStandard,
  getWorkStandardGroupSource,
  saveWorkStandard,
  searchWorkStandards,
} from '../src/pages/co/work-standard/services/workStandard.service';
import {
  deleteWorkStandard as deleteWorkStandardApi,
  getWorkStandard as getWorkStandardApi,
  listProcessOptions,
} from '../src/pages/co/work-standard/services/workStandardApi';
import type { WorkStandardSavePayload } from '../src/pages/co/work-standard/types/workStandard.types';

const api = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));
vi.mock('../src/shared/services/apiClient', () => api);

const responseHeader = {
  workStandardId: 71,
  materialId: 12,
  revision: 3,
  itemKind: 'single',
  groupMaterialId: null,
  groupRevision: null,
  materialTypeCode: 'TYPE-A',
  changeTypeCode: 'CHANGE-A',
  managementNo: 'WS-071',
  applyStartDt: '2026-01-02',
  applyEndDt: '2026-12-31',
  establishedDt: '2025-12-01',
  revisedDt: '2026-01-02',
  productionManagerId: 101,
  researcherId: 102,
  salesManagerId: 103,
  expectedUpdatedAt: '2026-01-03T08:30:00',
  createdAt: '2026-01-03T08:00:00',
  createdBy: 201,
  updatedAt: '2026-01-03T08:30:00',
  updatedBy: 202,
  materialCode: 'MAT-12',
  materialName: '품목 12',
  materialSpec: '규격',
  unit: 'EA',
  materialTypeName: '완제품',
  changeTypeName: '배합 변경',
  groupMaterialCode: null,
  groupMaterialName: null,
  productionManagerName: '생산 담당',
  researcherName: '연구 담당',
  salesManagerName: '영업 담당',
};

const responseAggregate = {
  header: responseHeader,
  processRows: [{
    processDetailId: 401,
    processMapId: 31,
    processId: 51,
    processName: '혼합',
    groupId: 21,
    groupName: '혼합 작업장',
    inputMaterials: '원료',
    description: '혼합한다.',
    important: true,
    place: '실내',
    equipment: '믹서',
    container: '탱크',
    method: '가열',
    tempFrom: 50,
    tempTo: 60,
    tempTol: 5,
    durationFrom: 10,
    durationTo: 20,
    durationTol: 5,
    rpmFrom: 100,
    rpmTo: 200,
    rpmTol: 50,
    filterTool: '망',
    filterValue: 1,
    filterUnit: 'mm',
    itemName: '반제품',
    box: 'BOX',
    qty: 2,
    area: 3,
    workMinutes: 4,
    remark: '비고',
  }],
  formulaRows: [],
  subMaterialRows: [],
  setProductRows: [],
  groupSource: null,
};

beforeEach(() => vi.resetAllMocks());

describe('work standard API-backed service', () => {
  it('uses the documented list filters and maps returned labels into status rows', async () => {
    api.apiGet.mockResolvedValue({ resultList: [responseHeader] });

    const rows = await searchWorkStandards({
      keyword: 'MAT-12',
      changeType: 'CHANGE-A',
      itemKind: 'single',
      periodFrom: '2026-01-01',
      periodTo: '2026-12-31',
      latestOnly: true,
    });

    expect(api.apiGet).toHaveBeenCalledWith(
      '/api/v1/co/master/work-standard?keyword=MAT-12&changeType=CHANGE-A&itemKind=single&periodFrom=2026-01-01&periodTo=2026-12-31&latestOnly=true',
    );
    expect(rows).toEqual([expect.objectContaining({
      workStandardId: 71,
      materialCode: 'MAT-12',
      materialName: '품목 12',
      changeType: '배합 변경',
      productionManager: '생산 담당',
    })]);
  });

  it('checks the unfiltered latest group revision when an itemKind filter returns only child items', async () => {
    api.apiGet
      .mockResolvedValueOnce({
        resultList: [{
          ...responseHeader,
          workStandardId: 81,
          materialId: 22,
          itemKind: 'child',
          groupMaterialId: 12,
          groupRevision: 2,
        }],
      })
      .mockResolvedValueOnce({
        resultList: [
          responseHeader,
          { ...responseHeader, workStandardId: 72, revision: 4 },
        ],
      });

    const rows = await searchWorkStandards({
      keyword: '',
      itemKind: 'child',
      latestOnly: true,
    });

    expect(api.apiGet).toHaveBeenNthCalledWith(
      1,
      '/api/v1/co/master/work-standard?itemKind=child&latestOnly=true',
    );
    expect(api.apiGet).toHaveBeenNthCalledWith(
      2,
      '/api/v1/co/master/work-standard?latestOnly=false',
    );
    expect(rows[0].groupNewer).toBe(true);
  });

  it('loads process options, aggregate details, and deletes through their documented endpoints', async () => {
    api.apiGet
      .mockResolvedValueOnce({ resultList: [{
        processMapId: 31, groupId: 21, groupName: '혼합 작업장', processId: 51, processName: '혼합',
        description: null, productionOutsource: false, purchaseOutsource: false,
        inspection: true, packing: false, stockManagement: false, previousStockOut: false,
        finalProcess: false, plannedEquipment: false, actualEquipmentRequired: false, inactive: false,
      }] })
      .mockResolvedValueOnce({ item: responseAggregate })
      .mockResolvedValueOnce({ item: responseAggregate });
    api.apiDelete.mockResolvedValue({ item: { workStandardId: 71 } });

    await expect(listProcessOptions()).resolves.toEqual([
      {
        processMapId: 31, groupId: 21, groupName: '혼합 작업장', processId: 51, processName: '혼합',
        description: null, productionOutsource: false, purchaseOutsource: false,
        inspection: true, packing: false, stockManagement: false, previousStockOut: false,
        finalProcess: false, plannedEquipment: false, actualEquipmentRequired: false, inactive: false,
      },
    ]);
    await expect(getWorkStandardApi(71)).resolves.toEqual(responseAggregate);
    await deleteWorkStandardApi(71);

    expect(api.apiGet).toHaveBeenNthCalledWith(1, '/api/v1/co/master/work-standard/process-options');
    expect(api.apiGet).toHaveBeenNthCalledWith(2, '/api/v1/co/master/work-standard/71');
    expect(api.apiDelete).toHaveBeenCalledWith('/api/v1/co/master/work-standard/71');

    const item = await getWorkStandard(71);
    expect(item).toEqual(expect.objectContaining({
      workStandardId: 71,
      materialId: 12,
      productionManagerId: 101,
      productionManager: '생산 담당',
      processRows: [expect.objectContaining({
        processMapId: 31,
        processGroup: '혼합 작업장',
        processName: '혼합',
      })],
    }));
  });

  it('resolves a requested group revision from its documented aggregate detail', async () => {
    api.apiGet
      .mockResolvedValueOnce({
        resultList: [
          { ...responseHeader, workStandardId: 25, materialId: 1, revision: 2 },
          { ...responseHeader, workStandardId: 26, materialId: 1, revision: 3 },
        ],
      })
      .mockResolvedValueOnce({
        item: {
          ...responseAggregate,
          header: { ...responseHeader, workStandardId: 25, materialId: 1, revision: 2 },
          groupSource: null,
        },
      });

    await expect(getWorkStandardGroupSource(1, 2)).resolves.toEqual({
      workStandardId: 25,
      materialId: 1,
      materialName: '품목 12',
      revision: 2,
      latestRevision: 3,
      processRows: [expect.objectContaining({ processMapId: 31, processName: '혼합' })],
      formulaRows: [],
    });
    expect(api.apiGet).toHaveBeenNthCalledWith(
      1,
      '/api/v1/co/master/work-standard?latestOnly=false',
    );
    expect(api.apiGet).toHaveBeenNthCalledWith(2, '/api/v1/co/master/work-standard/25');
  });

  it('creates one aggregate with numeric IDs, ISO dates, and every detail array including empty arrays', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const process = {
      ...createEmptyProcessRow(),
      processMapId: 31,
      processName: '혼합',
      description: '혼합한다.',
    };
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      materialCode: 'MAT-12',
      materialName: '품목 12',
      materialTypeCode: 'TYPE-A',
      changeTypeCode: 'CHANGE-A',
      managementNo: 'WS-071',
      applyStartDt: '2026-01-02',
      applyEndDt: '2026-12-31',
      establishedDt: '2025-12-01',
      revisedDt: '2026-01-02',
      productionManagerId: 101,
      researcherId: 102,
      salesManagerId: 103,
    });
    const payload = {
      mode: 'create',
      workStandardId: null,
      header,
      processRows: [process],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload;

    await saveWorkStandard(payload);

    expect(api.apiPost).toHaveBeenCalledTimes(1);
    expect(api.apiPut).not.toHaveBeenCalled();
    expect(api.apiPost).toHaveBeenCalledWith('/api/v1/co/master/work-standard', {
      materialId: 12,
      materialTypeCode: 'TYPE-A',
      changeType: 'CHANGE-A',
      applyStartDt: '2026-01-02',
      applyEndDt: '2026-12-31',
      establishedDt: '2025-12-01',
      revisedDt: '2026-01-02',
      productionManagerId: 101,
      researcherId: 102,
      salesManagerId: 103,
      processRows: [{
        processMapId: 31,
        inputMaterials: '',
        description: '혼합한다.',
        important: false,
        place: '',
        equipment: '',
        container: '',
        method: '',
        tempFrom: 0,
        tempTo: 0,
        tempTol: 0,
        durationFrom: 0,
        durationTo: 0,
        durationTol: 0,
        rpmFrom: 0,
        rpmTo: 0,
        rpmTol: 0,
        filterTool: '',
        filterValue: 0,
        filterUnit: '',
        itemName: '',
        box: '',
        qty: 0,
        area: 0,
        workMinutes: 0,
        remark: '',
      }],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    });
  });

  it('sends legacy formula fields and leaves generated management numbers to the server', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      materialTypeCode: 'TYPE-A',
      changeTypeCode: 'CHANGE-A',
      managementNo: 'CLIENT-SUPPLIED',
      applyStartDt: '2026-01-02',
    });
    const formulaRows = [{
      rowId: 'formula-1',
      formulaDetailId: 402,
      inputOrder: '가',
      materialId: 22,
      materialCode: 'MAT-22',
      materialName: '원료 22',
      spec: '규격',
      unit: 'kg',
      contentPercent: 35.5,
      consumeProcess: '혼합',
      bomType: '주원료',
      materialDissolving: true,
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
    }];
    const payload = {
      mode: 'create',
      workStandardId: null,
      header,
      processRows: [],
      formulaRows,
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload;

    await saveWorkStandard(payload);

    expect(api.apiPost).toHaveBeenCalledWith('/api/v1/co/master/work-standard', expect.objectContaining({
      materialId: 12,
      changeType: 'CHANGE-A',
      applyStartDt: '2026-01-02',
      formulaRows: [{
        inputOrder: '가',
        materialId: 22,
        contentPercent: 35.5,
        consumeProcess: '혼합',
        bomType: '주원료',
        materialDissolving: true,
        validFrom: '2026-01-01',
        validTo: '2026-12-31',
      }],
    }));
    const request = api.apiPost.mock.calls[0][1] as Record<string, unknown>;
    expect(request).not.toHaveProperty('managementNo');
    expect(request).not.toHaveProperty('formulaRows.0.rowId');
    expect(request).not.toHaveProperty('formulaRows.0.formulaDetailId');
  });

  it('updates once with the complete aggregate and expectedUpdatedAt', async () => {
    api.apiPut.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      materialTypeCode: 'TYPE-A',
      changeTypeCode: 'CHANGE-A',
      managementNo: 'WS-071',
      applyStartDt: '2026-01-02',
      productionManagerId: 101,
      researcherId: 102,
      salesManagerId: 103,
    });
    const payload = {
      mode: 'edit',
      workStandardId: 71,
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header,
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload;

    await saveWorkStandard(payload);

    expect(api.apiPut).toHaveBeenCalledTimes(1);
    expect(api.apiPost).not.toHaveBeenCalled();
    expect(api.apiPut).toHaveBeenCalledWith('/api/v1/co/master/work-standard/71', {
      materialId: 12,
      materialTypeCode: 'TYPE-A',
      changeType: 'CHANGE-A',
      applyStartDt: '2026-01-02',
      applyEndDt: '9999-12-31',
      establishedDt: null,
      revisedDt: null,
      productionManagerId: 101,
      researcherId: 102,
      salesManagerId: 103,
      expectedUpdatedAt: '2026-01-03T08:30:00',
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    });
  });

  it('carries persisted detail IDs in update requests but never sends UI row IDs', async () => {
    api.apiPut.mockResolvedValue({ item: responseAggregate });
    api.apiGet.mockResolvedValue({ item: {
      ...responseAggregate,
      formulaRows: [{
        formulaDetailId: 402,
        inputOrder: '가',
        materialId: 22,
        materialCode: 'MAT-22',
        materialName: '원료 22',
        materialSpec: '',
        unit: 'kg',
        contentPercent: 100,
        consumeProcess: '',
        bomType: '',
        materialDissolving: false,
        validFrom: null,
        validTo: null,
      }],
      subMaterialRows: [{
        subMaterialDetailId: 403,
        materialId: 23,
        materialCode: 'MAT-23',
        materialName: '부재료 23',
        unit: 'kg',
        requiredQty: 1,
        consumeProcess: '',
        bomType: '',
        validFrom: null,
        validTo: null,
      }],
      setProductRows: [{
        setProductDetailId: 404,
        materialId: 24,
        materialCode: 'MAT-24',
        materialName: '셋트제품 24',
        qty: 1,
        unit: 'EA',
        remark: '',
      }],
    } });
    const loaded = await getWorkStandard(71);
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      applyStartDt: '2026-01-02',
    });
    const payload = {
      mode: 'edit',
      workStandardId: 71,
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header,
      processRows: loaded.processRows,
      formulaRows: loaded.formulaRows,
      subMaterialRows: loaded.subMaterialRows,
      setProductRows: loaded.setProductRows,
    } as unknown as WorkStandardSavePayload;

    await saveWorkStandard(payload);

    const request = api.apiPut.mock.calls[0][1] as Record<string, unknown>;
    expect(request.processRows).toMatchObject([{ processDetailId: 401 }]);
    expect(request.formulaRows).toMatchObject([{ formulaDetailId: 402 }]);
    expect(request.subMaterialRows).toMatchObject([{ subMaterialDetailId: 403 }]);
    expect(request.setProductRows).toMatchObject([{ setProductDetailId: 404 }]);
    for (const key of ['processRows', 'formulaRows', 'subMaterialRows', 'setProductRows']) {
      expect((request[key] as Array<Record<string, unknown>>)[0]).not.toHaveProperty('rowId');
    }
  });

  it('propagates server errors without mock-success fallback', async () => {
    const error = new Error('server rejected aggregate');
    api.apiGet.mockRejectedValueOnce(error);
    await expect(searchWorkStandards({ keyword: '', latestOnly: true })).rejects.toBe(error);
    api.apiPost.mockRejectedValueOnce(error);
    await expect(saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'CHANGE-A',
      }),
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    })).rejects.toBe(error);
    api.apiDelete.mockRejectedValueOnce(error);
    await expect(deleteWorkStandard(71)).rejects.toBe(error);
  });
});

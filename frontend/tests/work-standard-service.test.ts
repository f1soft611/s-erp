import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createEmptyWorkStandardHeader } from '../src/pages/co/work-standard/data/workStandard.data';
import {
  deleteWorkStandard,
  fetchSemiFormula,
  getWorkStandard,
  getWorkStandardGroupSource,
  reviseWorkStandard,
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
  changeTypeCode: 'CHANGE-A',
  workStandardNo: 'WS-20260103-0071',
  managementNo: 'MGT-071',
  changeReason: '배합 조정',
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
    inputMaterials: '가',
    inputFormulaDetailIds: [501, 502],
    description: '혼합한다.',
    important: true,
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
      workStandardNo: 'WS-20260103-0071',
      managementNo: 'MGT-071',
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
      workStandardNo: 'WS-20260103-0071',
      managementNo: 'MGT-071',
      changeReason: '배합 조정',
      materialId: 12,
      productionManagerId: 101,
      productionManager: '생산 담당',
      processRows: [expect.objectContaining({
        processMapId: 31,
        processGroup: '혼합 작업장',
        processName: '혼합',
      })],
    }));
    expect(item).not.toHaveProperty('materialTypeCode');
    expect(item).not.toHaveProperty('productCategory');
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
      changeTypeCode: 'CHANGE-A',
      managementNo: '  MGT-071  ',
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
      managementNo: 'MGT-071',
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
        inputFormulaKeys: [],
        description: '혼합한다.',
        important: false,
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
        remark: '',
      }],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    });
  });

  it('sends legacy formula fields and the user 관리번호 but leaves the 작업표준서 번호 to the server', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      workStandardNo: 'CLIENT-ISSUED',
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
      contentWeight: 35.5,
      contentPercent: 35.5,
      bomType: 'SEMI',
      materialDissolving: true,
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
        clientKey: 'formula-1',
        inputOrder: '가',
        materialId: 22,
        contentWeight: 35.5,
        contentPercent: 35.5,
        bomType: 'SEMI',
        materialDissolving: true,
      }],
    }));
    const request = api.apiPost.mock.calls[0][1] as Record<string, unknown>;
    expect(request).toHaveProperty('managementNo', 'CLIENT-SUPPLIED');
    expect(request).not.toHaveProperty('workStandardNo');
    expect(request).not.toHaveProperty('materialTypeCode');
    expect(request).not.toHaveProperty('changeReason');
    expect(request).not.toHaveProperty('formulaRows.0.rowId');
    expect(request).not.toHaveProperty('formulaRows.0.formulaDetailId');
  });

  it('sends clientKey per formula row and inputFormulaKeys per process row, never inputMaterials or removed fields', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      managementNo: 'MGT-071',
      applyStartDt: '2026-01-02',
    });
    const formulaRow = (rowId: string, inputOrder: string) => ({
      rowId,
      inputOrder,
      materialId: 22,
      materialCode: 'MAT-22',
      materialName: '원료 22',
      spec: '',
      unit: 'kg',
      contentWeight: 10,
      contentPercent: 10,
      bomType: '',
      materialDissolving: false,
    });
    const process = {
      ...createEmptyProcessRow(),
      processMapId: 31,
      processName: '혼합',
      description: '혼합한다.',
      inputMaterials: '가 > 나',
      // 'formula-gone' was deleted from the formula tab: it must never be sent as a stale key.
      inputFormulaRowIds: ['formula-2', 'formula-gone', 'formula-1'],
    };
    await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header,
      processRows: [process],
      formulaRows: [formulaRow('formula-1', ' 가  나 '), formulaRow('formula-2', '다')],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload);

    const request = api.apiPost.mock.calls[0][1] as {
      processRows: Record<string, unknown>[];
      formulaRows: Record<string, unknown>[];
    };
    expect(request.formulaRows.map((row) => row.clientKey)).toEqual(['formula-1', 'formula-2']);
    expect(request.formulaRows[0].inputOrder).toBe('가 나');
    expect(request.processRows[0].inputFormulaKeys).toEqual(['formula-2', 'formula-1']);
    for (const field of ['inputMaterials', 'itemName', 'box', 'qty', 'area', 'workMinutes', 'method', 'place', 'equipment', 'container']) {
      expect(request.processRows[0], field).not.toHaveProperty(field);
    }
  });

  it('sends no formulaRows and no input links for a child (품규) item, whose formula belongs to the group', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      managementNo: 'MGT-072',
      applyStartDt: '2026-01-02',
    });
    await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      itemKind: 'child',
      header,
      processRows: [{
        ...createEmptyProcessRow(),
        processMapId: 31,
        processName: '혼합',
        description: '혼합한다.',
        inputFormulaRowIds: ['group-formula-1'],
      }],
      formulaRows: [{
        rowId: 'group-formula-1',
        inputOrder: '가',
        materialId: 22,
        materialCode: 'MAT-22',
        materialName: '원료 22',
        spec: '',
        unit: 'kg',
        contentPercent: 10,
        bomType: '',
        materialDissolving: false,
      }],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload);

    const request = api.apiPost.mock.calls[0][1] as {
      processRows: Record<string, unknown>[];
      formulaRows: unknown[];
    };
    expect(request.formulaRows).toEqual([]);
    expect(request.processRows[0].inputFormulaKeys).toEqual([]);
  });

  it('maps inputFormulaDetailIds to formula row IDs and keeps the server-derived display label', async () => {
    api.apiGet.mockResolvedValue({ item: responseAggregate });

    const item = await getWorkStandard(71);

    expect(item.processRows[0].inputFormulaRowIds).toEqual(['501', '502']);
    expect(item.processRows[0].inputMaterials).toBe('가');
    expect(item.processRows[0]).not.toHaveProperty('place');
    expect(item.processRows[0]).not.toHaveProperty('qty');
  });

  it('updates once with the complete aggregate and expectedUpdatedAt', async () => {
    api.apiPut.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      managementNo: 'MGT-071',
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
      managementNo: 'MGT-071',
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

  it('omits the category list from ordinary updates so existing revision categories are preserved', async () => {
    api.apiPut.mockResolvedValue({
      item: { ...responseAggregate, changeTypeCodes: ['FORMULA_CHANGE', 'PROCESS_CHANGE'] },
    });

    await saveWorkStandard({
      mode: 'edit',
      workStandardId: 71,
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'FORMULA_CHANGE',
        changeTypeCodes: ['FORMULA_CHANGE', 'PROCESS_CHANGE'],
        managementNo: 'MGT-071',
        applyStartDt: '2026-01-02',
      }),
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    });

    expect(api.apiPut.mock.calls[0][1]).not.toHaveProperty('changeTypeCodes');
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
        contentWeight: 100,
        contentPercent: 100,
        bomType: '',
        materialDissolving: false,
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
      managementNo: 'MGT-071',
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

  it('omits read-only child rows and the removed formula fields, and sends PURCHASE for a blank BOM type', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      managementNo: 'MGT-071',
      applyStartDt: '2026-01-02',
    });
    const base = (rowId: string) => ({
      rowId,
      inputOrder: '가',
      materialId: 22,
      materialCode: 'MAT-22',
      materialName: '원료 22',
      spec: '',
      unit: 'kg',
      contentWeight: 50,
      contentPercent: 50,
      materialDissolving: false,
    });
    await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header,
      processRows: [],
      formulaRows: [
        { ...base('f1'), bomType: 'SEMI' },
        { ...base('f1::601'), bomType: 'PURCHASE', readOnly: true, parentRowId: 'f1' },
        { ...base('f2'), bomType: '' },
      ],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload);

    const request = api.apiPost.mock.calls[0][1] as { formulaRows: Array<Record<string, unknown>> };
    expect(request.formulaRows.map((row) => row.clientKey)).toEqual(['f1', 'f2']);
    expect(request.formulaRows.map((row) => row.bomType)).toEqual(['SEMI', 'PURCHASE']);
    for (const row of request.formulaRows) {
      for (const key of ['consumeProcess', 'validFrom', 'validTo', 'readOnly', 'parentRowId']) {
        expect(row).not.toHaveProperty(key);
      }
    }
  });

  it('shows a blank stored BOM type as PURCHASE and drops the removed formula fields when loading', async () => {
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
        bomType: '',
        materialDissolving: false,
      }],
    } });

    const item = await getWorkStandard(71);

    expect(item.formulaRows[0]).toMatchObject({ rowId: '402', bomType: 'PURCHASE' });
    for (const key of ['consumeProcess', 'validFrom', 'validTo']) {
      expect(item.formulaRows[0]).not.toHaveProperty(key);
    }
  });

  it('loads the latest-revision formula of a semi-finished material as read-only rows', async () => {
    api.apiGet.mockResolvedValue({ resultList: [{
      formulaDetailId: 601,
      inputOrder: '가',
      materialId: 31,
      materialCode: 'MAT-31',
      materialName: '원료 31',
      materialSpec: '1kg',
      unit: 'kg',
      contentPercent: 60,
      bomType: 'SEMI',
      materialDissolving: false,
    }] });

    const rows = await fetchSemiFormula(21);

    expect(api.apiGet).toHaveBeenCalledWith('/api/v1/co/master/work-standard/semi-formula?materialId=21');
    expect(rows).toEqual([expect.objectContaining({
      rowId: '601',
      formulaDetailId: 601,
      readOnly: true,
      bomType: 'SEMI',
      materialName: '원료 31',
      spec: '1kg',
      contentPercent: 60,
    })]);
  });

  it('does not call the server for an invalid semi-finished material id', async () => {
    await expect(fetchSemiFormula(0)).rejects.toThrow();
    expect(api.apiGet).not.toHaveBeenCalled();
  });

  it('rejects a blank 관리번호 before calling the server', async () => {
    await expect(saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'NEW',
        managementNo: '   ',
        applyStartDt: '2026-01-02',
      }),
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    })).rejects.toThrow('관리번호를 입력해 주세요.');
    expect(api.apiPost).not.toHaveBeenCalled();
  });

  it('creates a new revision through the revisions endpoint with the change type and reason', async () => {
    api.apiPost.mockResolvedValue({
      item: {
        ...responseAggregate,
        header: {
          ...responseHeader,
          workStandardId: 72,
          revision: 4,
          workStandardNo: 'WS-20261204-0001',
          managementNo: 'MGT-072',
          changeTypeCode: 'FORMULA_CHANGE',
          changeReason: '배합 조정',
        },
      },
    });
    const process = {
      ...createEmptyProcessRow(),
      processDetailId: 401,
      processMapId: 31,
      processName: '혼합',
      description: '혼합한다.',
    };

    const revised = await reviseWorkStandard(71, {
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'CHANGE-A',
        managementNo: ' MGT-072 ',
        applyStartDt: '2026-02-01',
      }),
      processRows: [process],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
      changeTypeCodes: ['FORMULA_CHANGE'],
      changeReason: ' 배합 조정 ',
    });

    expect(api.apiPut).not.toHaveBeenCalled();
    expect(api.apiPost).toHaveBeenCalledTimes(1);
    const [path, request] = api.apiPost.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe('/api/v1/co/master/work-standard/71/revisions');
    expect(request).toEqual(expect.objectContaining({
      materialId: 12,
      managementNo: 'MGT-072',
      changeType: 'FORMULA_CHANGE',
      changeReason: '배합 조정',
      applyStartDt: '2026-02-01',
      expectedUpdatedAt: '2026-01-03T08:30:00',
    }));
    expect(request.processRows).toMatchObject([{ processDetailId: 401, processMapId: 31 }]);
    expect(request).not.toHaveProperty('materialTypeCode');
    expect(revised).toEqual(expect.objectContaining({
      workStandardId: 72,
      revision: 4,
      workStandardNo: 'WS-20261204-0001',
      managementNo: 'MGT-072',
      changeTypeCode: 'FORMULA_CHANGE',
    }));
  });

  it('sends and restores all selected change categories for a revision', async () => {
    const changeTypeCodes = ['FORMULA_CHANGE', 'PROCESS_CHANGE'];
    const aggregate = {
      ...responseAggregate,
      changeTypeCodes,
      header: { ...responseHeader, changeTypeCode: 'FORMULA_CHANGE' },
    };
    api.apiPost.mockResolvedValue({ item: aggregate });

    const payload = Object.assign({
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'CHANGE-A',
        managementNo: 'MGT-072',
        applyStartDt: '2026-02-01',
      }),
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
      changeTypeCodes: ['FORMULA_CHANGE'],
      changeReason: '배합 조정',
    }, { changeTypeCodes });

    const revised = await reviseWorkStandard(71, payload);
    const [, request] = api.apiPost.mock.calls[0] as [string, Record<string, unknown>];

    expect(request).toEqual(expect.objectContaining({
      changeType: 'FORMULA_CHANGE',
      changeTypeCodes,
      changeReason: '배합 조정',
    }));
    expect(revised).toHaveProperty('changeTypeCodes', changeTypeCodes);
  });

  it('always sends inputFormulaKeys as an array (empty when unlinked) for every self process row on edit', async () => {
    api.apiPut.mockResolvedValue({ item: responseAggregate });
    const header = Object.assign(createEmptyWorkStandardHeader(), {
      materialId: 12,
      changeTypeCode: 'CHANGE-A',
      managementNo: 'MGT-071',
      applyStartDt: '2026-01-02',
    });
    const process = {
      ...createEmptyProcessRow(),
      processDetailId: 401,
      processMapId: 31,
      processName: '혼합',
      description: '혼합한다.',
      inputFormulaRowIds: [],
    };
    await saveWorkStandard({
      mode: 'edit',
      workStandardId: 71,
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header,
      processRows: [process],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
    } as unknown as WorkStandardSavePayload);

    const request = api.apiPut.mock.calls[0][1] as { processRows: Record<string, unknown>[] };
    expect(request.processRows[0].inputFormulaKeys).toEqual([]);
  });

  it('sends clientKey and inputFormulaKeys in the revise request', async () => {
    api.apiPost.mockResolvedValue({ item: responseAggregate });
    const formulaRow = (rowId: string, inputOrder: string) => ({
      rowId,
      inputOrder,
      materialId: 22,
      materialCode: 'MAT-22',
      materialName: '원료 22',
      spec: '',
      unit: 'kg',
      contentWeight: 10,
      contentPercent: 10,
      consumeProcess: '',
      bomType: '',
      materialDissolving: false,
      validFrom: '',
      validTo: '',
    });
    await reviseWorkStandard(71, {
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        changeTypeCode: 'CHANGE-A',
        managementNo: 'MGT-072',
        applyStartDt: '2026-02-01',
      }),
      processRows: [{
        ...createEmptyProcessRow(),
        processMapId: 31,
        processName: '혼합',
        description: '혼합한다.',
        inputFormulaRowIds: ['formula-b', 'formula-a'],
      }],
      formulaRows: [formulaRow('formula-a', '가'), formulaRow('formula-b', '나')],
      subMaterialRows: [],
      setProductRows: [],
      changeTypeCodes: ['FORMULA_CHANGE'],
      changeReason: '배합 조정',
    });
    const [, request] = api.apiPost.mock.calls[0] as [string, {
      processRows: Record<string, unknown>[];
      formulaRows: Record<string, unknown>[];
    }];
    expect(request.formulaRows.map((row) => row.clientKey)).toEqual(['formula-a', 'formula-b']);
    expect(request.processRows[0].inputFormulaKeys).toEqual(['formula-b', 'formula-a']);
  });

  it('rejects 신규등록, a missing change type and an over-long reason for 버전 갱신', async () => {
    const base = {
      expectedUpdatedAt: '2026-01-03T08:30:00',
      header: Object.assign(createEmptyWorkStandardHeader(), {
        materialId: 12,
        managementNo: 'MGT-072',
        applyStartDt: '2026-02-01',
      }),
      processRows: [],
      formulaRows: [],
      subMaterialRows: [],
      setProductRows: [],
      changeTypeCodes: [],
      changeReason: '',
    };
    await expect(reviseWorkStandard(71, { ...base, changeTypeCodes: ['NEW'] }))
      .rejects.toThrow('버전 갱신의 변경구분을 선택해 주세요.');
    await expect(reviseWorkStandard(71, { ...base, changeTypeCodes: [] }))
      .rejects.toThrow('버전 갱신의 변경구분을 선택해 주세요.');
    await expect(reviseWorkStandard(71, {
      ...base,
      changeTypeCodes: ['FORMULA_CHANGE'],
      changeReason: 'x'.repeat(501),
    }))
      .rejects.toThrow('변경사유는 500자 이하로 입력해 주세요.');
    expect(api.apiPost).not.toHaveBeenCalled();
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
        managementNo: 'MGT-071',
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

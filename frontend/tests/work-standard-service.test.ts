import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyWorkStandardHeader } from '../src/pages/co/work-standard/data/workStandard.data';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import {
  findLatestWorkStandardByMaterial,
  getWorkStandard,
  getWorkStandardGroupSource,
  resetWorkStandardMock,
  saveWorkStandard,
  searchWorkStandards,
} from '../src/pages/co/work-standard/services/workStandard.service';
import type { WorkStandardHeader } from '../src/pages/co/work-standard/types/workStandard.types';

vi.mock('../src/pages/co/master/materials/services/materialManagement.service', () => ({
  fetchMaterials: vi.fn(async () => []),
}));

function header(materialId: number, patch: Partial<WorkStandardHeader> = {}): WorkStandardHeader {
  return {
    ...createEmptyWorkStandardHeader(),
    materialId,
    materialCode: String(materialId),
    materialName: `품목${materialId}`,
    changeType: '배합변경',
    managementNo: 'T-001',
    applyStartDt: '2026-12-01',
    ...patch,
  };
}

const emptyContent = { formulaRows: [], subMaterialRows: [], setProductRows: [] };

beforeEach(() => {
  resetWorkStandardMock();
});

describe('work standard mock service', () => {
  it('lists only the latest revision of each item by default', async () => {
    const latest = await searchWorkStandards({ keyword: '100245', latestOnly: true });
    expect(latest.map((row) => row.revision)).toEqual([3]);
    const all = await searchWorkStandards({ keyword: '100245', latestOnly: false });
    expect(all.map((row) => row.revision).sort()).toEqual([2, 3]);
  });

  it('filters by item kind and apply period', async () => {
    const children = await searchWorkStandards({ keyword: '', latestOnly: true, itemKind: 'child' });
    expect(children.map((row) => row.materialCode)).toEqual(['200245']);
    const ranged = await searchWorkStandards({
      keyword: '',
      latestOnly: false,
      periodFrom: '2026-01-01',
      periodTo: '2026-06-30',
    });
    expect(ranged.map((row) => row.workStandardId)).toEqual([101]);
  });

  it('revises an existing item: next revision, previous revision closed the day before', async () => {
    const saved = await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: header(2),
      processRows: [],
      ...emptyContent,
    });
    expect(saved.revision).toBe(3);
    const previous = await getWorkStandard(2);
    expect(previous.applyEndDt).toBe('2026-11-30');
    const latest = await findLatestWorkStandardByMaterial(2);
    expect(latest?.workStandardId).toBe(saved.workStandardId);
  });

  it('registers a new item as revision 1 and keeps the established date', async () => {
    const saved = await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: header(12, { establishedDt: '2026-12-01' }),
      processRows: [],
      ...emptyContent,
    });
    expect(saved.revision).toBe(1);
    expect(saved.itemKind).toBe('single');
    expect(saved.establishedDt).toBe('2026-12-01');
  });

  it('stores a child with only its own processes, no formula and the group revision it was saved against', async () => {
    const group = await getWorkStandardGroupSource(1, null);
    expect(group?.revision).toBe(3);
    const saved = await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: header(11),
      processRows: [
        { ...createEmptyProcessRow('group'), processName: '품군 공정', description: '품군' },
        { ...createEmptyProcessRow('self'), processName: '포장', description: '자체' },
      ],
      formulaRows: [{
        rowId: 'f', processName: '', materialId: null, materialCode: 'X', materialName: 'X',
        spec: '', unit: '', inputQty: 1, ratio: 0, lotInput: true, substitute: '', remark: '',
      }],
      subMaterialRows: [],
      setProductRows: [],
    });
    expect(saved.itemKind).toBe('child');
    expect(saved.groupMaterialId).toBe(1);
    expect(saved.groupRevision).toBe(3);
    expect(saved.formulaRows).toEqual([]);
    expect(saved.processRows.map((row) => row.processName)).toEqual(['포장']);
  });

  it('keeps the revision and item when editing a saved work standard', async () => {
    const before = await getWorkStandard(2);
    const saved = await saveWorkStandard({
      mode: 'edit',
      workStandardId: 2,
      header: { ...header(5), changeType: '공정변경', managementNo: 'EDIT-1', applyStartDt: before.applyStartDt },
      processRows: before.processRows,
      formulaRows: before.formulaRows,
      subMaterialRows: before.subMaterialRows,
      setProductRows: before.setProductRows,
    });
    expect(saved.revision).toBe(before.revision);
    expect(saved.materialId).toBe(before.materialId);
    expect(saved.managementNo).toBe('EDIT-1');
  });

  it('flags a child when its group has a newer revision', async () => {
    await saveWorkStandard({
      mode: 'create',
      workStandardId: null,
      header: header(1, { applyStartDt: '2026-12-02' }),
      processRows: [],
      ...emptyContent,
    });
    const [child] = await searchWorkStandards({ keyword: '200245', latestOnly: true });
    expect(child.groupNewer).toBe(true);
  });
});
